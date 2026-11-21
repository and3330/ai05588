import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@workspace/db";
import {
  courseBundlesTable, cohortRegistrationsTable, courseEnrollmentEventsTable, courseSeatEntitlementsTable as seats,
  creditTransactionsTable, notificationEmailsTable,
} from "@workspace/db/schema";
import { voucherStatus } from "./courseVouchers";
import { orderBonusDescription, welcomeEventKey } from "./entrepreneurFulfillment";

export type VoucherView = {
  id: string; courseTitle: string; deliveryMode: string; status: "available" | "redeemed" | "expired" | "revoked";
  expiresAt: Date | null; redeemedAt: Date | null; cohortName: string | null; issuedAt: Date | null;
};
export type VoucherCounts = { issued: number; redeemed: number; available: number; expired: number; revoked: number };
export type OrderFulfillment = {
  coursesOpened: boolean;
  bonusCredits: boolean;
  welcomeEmail: string | null; // notification status: pending / sent / failed …; null = not queued
  vouchers: VoucherCounts;
};

const emptyCounts = (): VoucherCounts => ({ issued: 0, redeemed: 0, available: 0, expired: 0, revoked: 0 });

export function countVouchers(list: { status: VoucherView["status"] }[]): VoucherCounts {
  const counts = emptyCounts();
  for (const v of list) { counts.issued++; counts[v.status]++; }
  return counts;
}

async function toViews(rows: (typeof seats.$inferSelect)[]): Promise<VoucherView[]> {
  const regIds = rows.flatMap(r => r.registrationId ? [r.registrationId] : []);
  const regs = regIds.length ? await db.select({ id: cohortRegistrationsTable.id, snapshot: cohortRegistrationsTable.snapshot })
    .from(cohortRegistrationsTable).where(inArray(cohortRegistrationsTable.id, regIds)) : [];
  const now = new Date();
  return rows.map(r => ({
    id: r.id, courseTitle: r.courseTitle, deliveryMode: r.deliveryMode, status: voucherStatus(r, now),
    expiresAt: r.expiresAt, redeemedAt: r.redeemedAt, issuedAt: r.createdAt ?? null,
    cohortName: regs.find(g => g.id === r.registrationId)?.snapshot.cohortName ?? null,
  }));
}

/** Per course order (orders table): were the course, the 500 credits, the welcome letter and vouchers delivered? */
export async function orderFulfillmentFor(orders: { id: number; orderNumber: string; userId: number | null }[]) {
  const result = new Map<number, OrderFulfillment>();
  if (!orders.length) return result;
  const ids = orders.map(o => o.id);
  const [bundles, registrations] = await Promise.all([
    db.select({ id: courseBundlesTable.id, orderId: courseBundlesTable.orderId, gateway: courseBundlesTable.gateway, reference: courseBundlesTable.reference })
      .from(courseBundlesTable).where(inArray(courseBundlesTable.orderId, ids)),
    db.select({ orderId: cohortRegistrationsTable.orderId, gateway: cohortRegistrationsTable.gateway, reference: cohortRegistrationsTable.reference })
      .from(cohortRegistrationsTable).where(inArray(cohortRegistrationsTable.orderId, ids)),
  ]);
  const bundleIds = bundles.map(b => b.id);
  const userIds = Array.from(new Set(orders.flatMap(o => o.userId ? [o.userId] : [])));
  const [seatRows, credits, mails, events] = await Promise.all([
    bundleIds.length ? db.select().from(seats).where(inArray(seats.bundleId, bundleIds)) : Promise.resolve([] as (typeof seats.$inferSelect)[]),
    userIds.length ? db.select({ userId: creditTransactionsTable.userId, description: creditTransactionsTable.description })
      .from(creditTransactionsTable).where(and(inArray(creditTransactionsTable.userId, userIds),
        inArray(creditTransactionsTable.description, orders.map(o => orderBonusDescription(o.orderNumber))))) : Promise.resolve([] as { userId: number; description: string }[]),
    db.select({ eventKey: notificationEmailsTable.eventKey, status: notificationEmailsTable.status })
      .from(notificationEmailsTable).where(inArray(notificationEmailsTable.eventKey, ids.map(id => welcomeEventKey("order", id)))),
    userIds.length ? db.select({ userId: courseEnrollmentEventsTable.userId, grantReason: courseEnrollmentEventsTable.grantReason })
      .from(courseEnrollmentEventsTable).where(and(inArray(courseEnrollmentEventsTable.userId, userIds),
        eq(courseEnrollmentEventsTable.eventType, "grant"))) : Promise.resolve([] as { userId: number; grantReason: string | null }[]),
  ]);
  const now = new Date();
  for (const o of orders) {
    const myBundles = bundles.filter(b => b.orderId === o.id);
    const refs = [...myBundles.map(b => `${b.gateway}:bundle:${b.reference}`), ...registrations.filter(r => r.orderId === o.id).map(r => `${r.gateway}:cohort:${r.reference}`)];
    const mySeats = seatRows.filter(s => myBundles.some(b => b.id === s.bundleId) && s.userId === o.userId);
    result.set(o.id, {
      coursesOpened: events.some(e => e.userId === o.userId && !!e.grantReason && refs.some(ref => e.grantReason!.includes(ref))),
      bonusCredits: credits.some(c => c.userId === o.userId && c.description === orderBonusDescription(o.orderNumber)),
      welcomeEmail: mails.find(m => m.eventKey === welcomeEventKey("order", o.id))?.status ?? null,
      vouchers: countVouchers(mySeats.map(s => ({ status: voucherStatus(s, now) }))),
    });
  }
  return result;
}

/** Welcome letters queued for single purchases (existing members). */
export async function purchaseWelcomeStatus(purchaseIds: number[]) {
  if (!purchaseIds.length) return new Map<number, string>();
  const mails = await db.select({ eventKey: notificationEmailsTable.eventKey, status: notificationEmailsTable.status })
    .from(notificationEmailsTable).where(inArray(notificationEmailsTable.eventKey, purchaseIds.map(id => welcomeEventKey("purchase", id))));
  return new Map(purchaseIds.flatMap(id => {
    const m = mails.find(x => x.eventKey === welcomeEventKey("purchase", id));
    return m ? [[id, m.status] as const] : [];
  }));
}

/** Every voucher a student holds (from orders, admin issue or upsell), newest first. */
export async function vouchersForUser(userId: number) {
  const rows = await db.select().from(seats).where(eq(seats.userId, userId)).orderBy(sql`${seats.createdAt} DESC NULLS LAST`);
  const list = await toViews(rows);
  return { vouchers: list, counts: countVouchers(list) };
}
