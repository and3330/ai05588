import { and, asc, eq, sql } from "drizzle-orm";
import type { db } from "@workspace/db";
import { digitalPurchasesTable as purchases, referralCommissionsTable as commissions, referralTrackingTable as tracking, usersTable } from "@workspace/db/schema";
import type { DigitalManualBindLedger, DigitalRefundLedger, DigitalReferralTx } from "./digitalProductCore";
import { DIGITAL_REFERRAL_ORDER_TYPE } from "./digitalProductPolicy";

/**
 * Database side of the referral commission of digital products: the only place digital
 * products read or write the referral ledger (`referral_commissions`, `users.referred_by`).
 *
 * Every function takes the executor it runs on, so the caller decides the transaction:
 * booking runs inside the settlement transaction, cancelling inside the refund transaction,
 * and the catch-up after an admin binds a referrer by hand inside a transaction of its own.
 * The decisions (who gets it, how much, when not) are in digitalProductCore.ts.
 *
 * It only ever touches ledger lines of type `digital_product`. The course commission code
 * in routes/referral.ts is not called from here and is not changed by this module; the
 * hourly job there that confirms pending lines after 7 days treats these lines like any other.
 */
type Executor = Pick<typeof db, "select" | "insert" | "update">;

const digitalOrder = (purchaseId: number) =>
  and(eq(commissions.orderType, DIGITAL_REFERRAL_ORDER_TYPE), eq(commissions.orderId, purchaseId));

export function digitalReferralTx(executor: Executor): DigitalReferralTx {
  return {
    async getReferredBy(userId) {
      const [row] = await executor.select({ referredBy: usersTable.referredBy }).from(usersTable).where(eq(usersTable.id, userId)).limit(1);
      return row?.referredBy ?? null;
    },
    async findReferrerIdByCode(code) {
      const [row] = await executor.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.referralCode, code)).limit(1);
      return row?.id ?? null;
    },
    async bindReferrer(userId, referrerId) {
      await executor.update(usersTable).set({ referredBy: referrerId })
        .where(and(eq(usersTable.id, userId), sql`${usersTable.referredBy} IS NULL`));
    },
    async hasReferralCommission(purchaseId) {
      const [row] = await executor.select({ id: commissions.id }).from(commissions).where(digitalOrder(purchaseId)).limit(1);
      return Boolean(row);
    },
    async insertReferralCommission(commission) {
      await executor.insert(commissions).values({
        referrerId: commission.referrerId, refereeId: commission.refereeId,
        orderType: DIGITAL_REFERRAL_ORDER_TYPE, orderId: commission.purchaseId,
        orderAmount: commission.orderAmountTwd, commissionAmount: commission.commissionTwd,
        description: commission.description, status: "pending",
      });
    },
  };
}

/**
 * For the admin's "bind a referrer by hand": the member's paid digital orders, plus the two
 * ledger operations booking uses at payment time (same duplicate check, same insert).
 */
export function digitalManualBindLedger(executor: Executor): DigitalManualBindLedger {
  const { hasReferralCommission, insertReferralCommission } = digitalReferralTx(executor);
  return {
    hasReferralCommission, insertReferralCommission,
    listPaidPurchases: userId => executor.select({
      id: purchases.id, orderNo: purchases.orderNo, productName: purchases.productName,
      priceUsdCents: purchases.priceUsdCents, priceTwd: purchases.priceTwd, buyerName: purchases.buyerName,
    }).from(purchases).where(and(eq(purchases.userId, userId), eq(purchases.status, "paid"))).orderBy(asc(purchases.id)),
  };
}

export function digitalRefundLedger(executor: Executor): DigitalRefundLedger {
  const line = { id: commissions.id, referrerId: commissions.referrerId, commissionAmount: commissions.commissionAmount };
  return {
    // One statement: a line the hourly job confirms at the same moment is either cancelled
    // here or confirmed there, never both.
    cancelPendingCommissions: purchaseId => executor.update(commissions).set({ status: "cancelled" })
      .where(and(digitalOrder(purchaseId), eq(commissions.status, "pending"))).returning(line),
    listConfirmedCommissions: purchaseId => executor.select(line).from(commissions)
      .where(and(digitalOrder(purchaseId), eq(commissions.status, "confirmed"))),
  };
}

/** Referral code remembered for an email by `/api/referral/track`. Emails are stored lower-case there. */
export async function lookupTrackedReferralCode(executor: Executor, email: string): Promise<string | null> {
  const [row] = await executor.select({ referralCode: tracking.referralCode }).from(tracking)
    .where(eq(tracking.email, email.trim().toLowerCase())).limit(1);
  return row?.referralCode ?? null;
}
