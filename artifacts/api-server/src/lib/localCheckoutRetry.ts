import { and, eq, inArray, sql } from "drizzle-orm";
import { db, ordersTable, courseBundlesTable as bundles, cohortRegistrationsTable as registrations } from "@workspace/db";
import { CohortCheckoutError, finalizeCohortPayment, lockCohortBuyer } from "./cohortCommerce";
import { queryLocalTrade, type Trade, type Verdict } from "./localTradeQuery";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Basket = { items: { planCode: string; cohortId?: number | null; planTitle?: string }[]; bundleOfferCode?: string };
type Attempt = Trade & { orderId: number | null; paymentStatus: string; status: string; needsReview: boolean; checkoutData: Record<string,unknown> };
export const localForm = (gateway: string) => gateway === "newebpay" || gateway === "ecpay";
const wait = "暫時查不到您上一筆訂單的付款結果，請先不要重複付款。請過一分鐘再按一次，若仍無法付款請聯絡客服。";
const paid = "此訂單已付款，請勿再次付款。請到學員後台查看課程，若尚未開通請聯絡客服。";
const processing = "原訂單正在建立，請等待付款頁開啟，勿重複送出。";

// Exclude automatically added gifts; changing the gateway, coupon or pricing version
// must not create a second payable reference for the same purchase.
export function basketKey(b: Basket, stored = false) {
  return JSON.stringify([b.bundleOfferCode || null, b.items
    .filter(i => i.planCode !== "ai-staff-monthly-live-year" && !(stored && i.planTitle?.startsWith("說明會贈送｜")))
    .map(i => JSON.stringify([i.planCode, i.cohortId ?? null])).sort()]);
}
class PendingTrade extends Error {
  constructor(readonly attempts: Attempt[]) { super("Check existing transaction"); }
}

// Called after session/password verification, under the same transaction as reservation.
export async function guardLocalCheckout(tx: Tx, userId: number, target: Basket | number) {
  await lockCohortBuyer(tx, userId);
  const rows: Attempt[] = typeof target === "number"
    ? (await tx.select().from(registrations).where(and(eq(registrations.userId,userId),
        eq(registrations.cohortId,target), inArray(registrations.gateway,["ecpay","newebpay"]),
        inArray(registrations.paymentStatus,["pending","paid"])))).filter(r => !r.checkoutData.bundleId)
    : (await tx.select().from(bundles).where(and(eq(bundles.userId,userId),inArray(bundles.gateway,["ecpay","newebpay"]),
        sql`(${bundles.paymentStatus} = 'pending' OR (${bundles.paymentStatus} = 'paid' AND ${bundles.paidAt} > now() - interval '24 hours'))`)))
      .filter(r => basketKey({items:r.items,bundleOfferCode:String(r.checkoutData.bundleOfferCode || "")}, true) === basketKey(target));
  if (rows.some(r => r.paymentStatus === "paid")) throw new CohortCheckoutError(paid,409);
  const ids = rows.flatMap(r => r.orderId == null ? [] : [r.orderId]);
  if (rows.length) {
    const parents = ids.length ? await tx.select({id:ordersTable.id, status:ordersTable.status, userId:ordersTable.userId, amount:ordersTable.amount})
      .from(ordersTable).where(inArray(ordersTable.id,ids)) : [];
    if (rows.some(r => !parents.some(p => p.id === r.orderId && p.userId === userId && p.status === "pending" && p.amount === r.amountTwd))) {
      throw new CohortCheckoutError("訂單與課程的付款紀錄不一致，請勿再次刷卡或轉帳，請聯絡客服核對。",409);
    }
  }
  if (rows.some(r => r.needsReview)) throw new CohortCheckoutError(wait,409);
  if (rows.some(r => !r.checkoutData.checkout && Date.now()-r.createdAt.getTime() < 30000)) throw new CohortCheckoutError(processing,409);
  if (rows.length) throw new PendingTrade(rows);
}

export function retryNotice(t: Attempt, result: Verdict) {
  if (result.state === "paid") return "金流顯示已付款，正在等待入帳確認。請勿再次付款，若尚未開通請聯絡客服。";
  if (result.state === "closed") return "這筆訂單沒有付款成功的紀錄，請回到原結帳頁重新送出。若您剛剛才付款，請等幾分鐘再查一次。";
  if (result.state === "wait") {
    const minutes = Math.max(1, Math.ceil((result.until - Date.now()) / 60_000));
    return `正在確認您上一筆訂單有沒有付款成功，請約 ${minutes} 分鐘後再按一次。確認沒有付款，就能重新付款。`;
  }
  if (result.state === "atm" && t.status === "held" && !t.needsReview && t.expiresAt.getTime() > Date.now()) {
    return `藍新已取號。原訂單 NT$${t.amountTwd.toLocaleString("zh-TW")}，銀行代碼 ${result.bank}，虛擬帳號 ${result.account}，期限 ${result.deadline}（台北時間）。若已轉帳或刷卡，請勿再次付款。`;
  }
  return wait;
}

// No gateway I/O while holding a database transaction. Re-authenticate, re-lock
// and re-read after terminal failures; a racing success always takes precedence.
export async function withLocalRetry<T>(reserve: () => Promise<T>, query = queryLocalTrade, settle = finalizeCohortPayment): Promise<T> {
  for (let round = 0; ; round++) {
    try { return await reserve(); }
    catch (error) {
      if (!(error instanceof PendingTrade)) throw error;
      if (round || error.attempts.length > 5) throw new CohortCheckoutError(wait,409);
      const results = await Promise.all(error.attempts.map(async t => ({ t, result: await query(t) })));
      const success = results.find(r => r.result.state === "paid");
      if (success) throw new CohortCheckoutError(retryNotice(success.t,success.result),409);
      for (const {t,result} of results) {
        if (result.state !== "closed") continue;
        if (!await settle({gateway:t.gateway,reference:t.reference,amountTwd:t.amountTwd,currency:"TWD",state:"failed"})) {
          throw new CohortCheckoutError(wait,409);
        }
      }
      const open = results.filter(r => r.result.state !== "closed");
      if (open.length > 1) throw new CohortCheckoutError("有多筆原交易尚未確認，請勿再次付款或轉帳，請聯絡客服核對。",409);
      if (open.length) throw new CohortCheckoutError(retryNotice(open[0].t,open[0].result),409);
    }
  }
}

// Status-page checks are read-only: neither a redirect nor a query can grant access.
export async function paymentNotice(row: Attempt & {userId: number} & (Basket | {cohortId: number})) {
  if (!localForm(row.gateway) || row.paymentStatus !== "pending" || row.checkoutData.bundleId) return undefined;
  const target = "items" in row ? {
    items: row.items.filter(i => !i.planTitle?.startsWith("說明會贈送｜")),
    bundleOfferCode: String(row.checkoutData.bundleOfferCode || ""),
  } : row.cohortId;
  try {
    await db.transaction(tx => guardLocalCheckout(tx,row.userId,target));
    return wait;
  } catch (e) {
    if (e instanceof CohortCheckoutError) return e.message;
    if (!(e instanceof PendingTrade)) throw e;
    if (e.attempts.length !== 1 || e.attempts[0].reference !== row.reference) {
      return "有多筆交易待確認，請勿再次付款或轉帳，請聯絡客服核對。";
    }
    return retryNotice(e.attempts[0], await queryLocalTrade(e.attempts[0]));
  }
}
