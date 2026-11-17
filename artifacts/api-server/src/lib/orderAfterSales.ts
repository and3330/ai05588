import { db } from "@workspace/db";
import { ordersTable, courseBundlesTable, cohortRegistrationsTable, invoicesTable, courseSeatEntitlementsTable, coursesTable } from "@workspace/db/schema";
import { and, eq, sql, or, inArray } from "drizzle-orm";

export const orderInvoiceKey = (id: number) => `order-invoice:${id}`;

/** Only verified paid course commerce; never reinterpret a credit top-up as a course. */
export async function loadPaidCourseOrder(id: number, reader: Pick<typeof db, "select"> = db,
  options: { allowNeedsReview?: boolean; allowZeroAmount?: boolean } = {}) {
  const { allowNeedsReview = false, allowZeroAmount = false } = options;
  const [order] = await reader.select().from(ordersTable).where(eq(ordersTable.id, id));
  if (!order) throw new Error("找不到訂單");
  const [bundle] = await reader.select().from(courseBundlesTable).where(eq(courseBundlesTable.orderId, id));
  const seats = bundle ? await reader.select().from(courseSeatEntitlementsTable).where(eq(courseSeatEntitlementsTable.bundleId, bundle.id)) : [];
  const registrationIds = seats.flatMap(s => s.registrationId ? [s.registrationId] : []);
  const registrations = await reader.select().from(cohortRegistrationsTable).where(or(eq(cohortRegistrationsTable.orderId, id),
    ...(registrationIds.length ? [inArray(cohortRegistrationsTable.id, registrationIds)] : [])));
  if (!bundle && !registrations.length) throw new Error("此訂單不是課程套裝或梯次訂單");
  if (order.status !== "paid" || (bundle
    ? !(allowNeedsReview ? ["confirmed", "needs_review"].includes(bundle.status) : bundle.status === "confirmed") ||
      bundle.paymentStatus !== "paid" || (!allowNeedsReview && bundle.needsReview)
    : registrations.some(r => !(allowNeedsReview ? ["confirmed", "needs_review"].includes(r.status) : r.status === "confirmed") || r.paymentStatus !== "paid"))) {
    throw new Error("訂單尚未付款確認，或需要人工核對");
  }
  const amount = bundle?.amountTwd ?? registrations.reduce((sum, r) => sum + r.amountTwd, 0);
  if (!Number.isSafeInteger(amount) || amount < 0 || (amount === 0 && !allowZeroAmount)) throw new Error("訂單金額必須大於 0");
  const slug = bundle?.items[0]?.courseSlug ?? registrations[0]?.snapshot.courseSlug;
  const [course] = slug ? await reader.select({ coverImageUrl: coursesTable.coverImageUrl }).from(coursesTable).where(eq(coursesTable.slug, slug)) : [];
  return { order, bundle, registrations, amount, coverImageUrl: course?.coverImageUrl ?? null };
}

/** Serialize issuance across processes without altering existing schema. An uncertain
 * provider response retains the claim until staff reconcile it; never auto-reissue. */
export async function claimOrderInvoice(id: number, token: string, amount: number) {
  return db.transaction(async tx => {
    await tx.execute(sql`select pg_advisory_xact_lock(73191, ${id})`);
    const [existing] = await tx.select().from(invoicesTable).where(eq(invoicesTable.note, orderInvoiceKey(id)));
    if (existing) return false;
    await tx.insert(invoicesTable).values({ invoiceNo: token, itemName: "課程費用", amount,
      currency: "TWD", source: "ecpay", note: orderInvoiceKey(id) });
    return true;
  });
}

export async function releaseOrderInvoice(id: number, token: string) {
  await db.delete(invoicesTable).where(and(eq(invoicesTable.note, orderInvoiceKey(id)), eq(invoicesTable.invoiceNo, token)));
}
