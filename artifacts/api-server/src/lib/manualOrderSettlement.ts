import { db } from "@workspace/db";
import { ordersTable, courseBundlesTable as bundles, cohortRegistrationsTable as registrations } from "@workspace/db/schema";
import { and, eq, inArray, ne, sql } from "drizzle-orm";
import { finalizeCohortPaymentInTransaction, CohortCheckoutError } from "./cohortCommerce";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export class ManualSettlementError extends Error {
  constructor(message: string, readonly status = 409) { super(message); this.name = "ManualSettlementError"; }
}

export type ManualSettlement = {
  /** What the order is made of: a course order (bundle or single class) or something else (e.g. a credit top-up). */
  kind: "course" | "other";
  /** True when this call opened the courses; false when they were already open. */
  newlySettled: boolean;
  /** Paid and opened, but a held class seat had lapsed and needs staff to confirm it. */
  needsReview: boolean;
};

/**
 * Staff confirm that a course order was paid outside the gateway callback (a transfer, a
 * callback that never arrived). This runs the same fulfilment a gateway payment runs: every
 * course in the order, gifted courses, class vouchers, add-on services, the bonus credits, the
 * welcome letter and the companions of a party plan. It is safe to repeat: a second call finds
 * the order paid and changes nothing.
 *
 * It never issues an invoice: how the money arrived is not known here, so that stays a
 * deliberate step for staff.
 */
export async function settleOrderManuallyInTransaction(tx: Tx, actorId: number | null, orderId: number, settledOrderIds?: Set<number>): Promise<ManualSettlement> {
  await tx.execute(sql`SELECT id FROM orders WHERE id = ${orderId} FOR UPDATE`);
  const [order] = await tx.select().from(ordersTable).where(eq(ordersTable.id, orderId));
  if (!order) throw new ManualSettlementError("找不到此訂單", 404);
  const [bundle] = await tx.select().from(bundles).where(eq(bundles.orderId, orderId));
  // A class booked on its own (not part of a bundle) carries the payment itself.
  const singles = bundle ? [] : (await tx.select().from(registrations).where(eq(registrations.orderId, orderId)))
    .filter(r => !r.checkoutData.bundleId);
  if (!bundle && !singles.length) return { kind: "other", newlySettled: false, needsReview: false };
  if (order.status === "refunded") throw new ManualSettlementError("這筆訂單已退款，不能改回已付款");
  if (!order.userId) throw new ManualSettlementError("這筆訂單沒有對應的學員帳號，無法開通");

  const targets = bundle ? [{ table: "bundle" as const, row: bundle }] : singles.map(row => ({ table: "single" as const, row }));
  let newlySettled = false;
  const stamp = { actorId, at: new Date().toISOString() };
  for (const { table, row } of targets) {
    if (row.paymentStatus === "paid") continue;
    // The gateway's own transaction number when there is one, so a late callback for the same
    // payment is recognised; otherwise a placeholder that is cleared again below.
    const known = row.providerPaymentId ?? row.providerId;
    try {
      await finalizeCohortPaymentInTransaction(tx, {
        gateway: row.gateway, reference: row.reference, amountTwd: row.amountTwd, currency: "TWD",
        state: "paid", providerPaymentId: known ?? `manual:${orderId}`,
      }, settledOrderIds);
    } catch (err) {
      if (err instanceof CohortCheckoutError) throw new ManualSettlementError(`無法開通：${err.message}`);
      throw err;
    }
    const manual = { checkoutData: { ...row.checkoutData, manualSettlement: stamp },
      ...(known ? {} : { providerPaymentId: null, providerId: null }) };
    if (table === "bundle") {
      // Finalising may have written the companions of a party plan into checkoutData: keep them.
      const [fresh] = await tx.select({ checkoutData: bundles.checkoutData }).from(bundles).where(eq(bundles.id, row.id));
      await tx.update(bundles).set({ ...manual, checkoutData: { ...fresh.checkoutData, manualSettlement: stamp } }).where(eq(bundles.id, row.id));
    } else {
      await tx.update(registrations).set(manual).where(eq(registrations.id, row.id));
    }
    newlySettled = true;
  }
  const [after] = bundle
    ? await tx.select({ needsReview: bundles.needsReview }).from(bundles).where(eq(bundles.id, bundle.id))
    : await tx.select({ needsReview: registrations.needsReview }).from(registrations)
        .where(and(eq(registrations.orderId, orderId), eq(registrations.needsReview, true))).limit(1);
  return { kind: "course", newlySettled, needsReview: !!after?.needsReview };
}

/** The same, in a transaction of its own, followed by the sale notice a gateway payment sends. */
export async function settleOrderManually(actorId: number | null, orderId: number): Promise<ManualSettlement> {
  const settled = new Set<number>();
  const result = await db.transaction(tx => settleOrderManuallyInTransaction(tx, actorId, orderId, settled));
  await notifySettled(settled);
  return result;
}

export async function notifySettled(orderIds: Set<number>) {
  for (const id of orderIds) {
    try { await (await import("./coursePurchaseSlack")).notifyPaidCourseOrder(id); }
    catch (err) { console.error("Manual settlement notice failed:", err); }
  }
}

/** Course orders marked paid whose courses were never opened: what "補開通" is offered for. */
export async function unsettledPaidOrderIds(orderIds: number[], reader: Pick<typeof db, "select"> = db): Promise<Set<number>> {
  const result = new Set<number>();
  if (!orderIds.length) return result;
  const [bundleRows, singleRows] = await Promise.all([
    reader.select({ orderId: bundles.orderId }).from(bundles).innerJoin(ordersTable, eq(ordersTable.id, bundles.orderId))
      .where(and(inArray(bundles.orderId, orderIds), eq(ordersTable.status, "paid"), ne(bundles.paymentStatus, "paid"))),
    reader.select({ orderId: registrations.orderId, checkoutData: registrations.checkoutData }).from(registrations)
      .innerJoin(ordersTable, eq(ordersTable.id, registrations.orderId))
      .where(and(inArray(registrations.orderId, orderIds), eq(ordersTable.status, "paid"), ne(registrations.paymentStatus, "paid"))),
  ]);
  for (const row of bundleRows) result.add(row.orderId);
  for (const row of singleRows) if (row.orderId && !row.checkoutData.bundleId) result.add(row.orderId);
  return result;
}
