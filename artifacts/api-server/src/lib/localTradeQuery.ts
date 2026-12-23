import crypto from "node:crypto";

export type Trade = { reference: string; amountTwd: number; gateway: string; createdAt: Date; expiresAt: Date };
// "closed" = the gateway says nothing was paid, so the buyer may pay again. "missing" = the gateway has
// no such trade yet; "wait" = too early to tell, ask again at `until`. "unknown" = no usable answer.
export type Verdict = { state: "unknown" | "paid" | "closed" | "missing" } | { state: "wait"; until: number } | { state: "atm"; bank: string; account: string; deadline: string };
const unknown: Verdict = { state: "unknown" };
// Our NewebPay page stops taking payments after TradeLimit (900 seconds at most, see cohortGateways).
export const NEWEBPAY_PAGE_MS = 16 * 60_000;
// ECPay asks for ten minutes: until then "unpaid" may be a bank that has not answered.
export const ECPAY_WAIT_MS = 10 * 60_000;
// A transfer made just before the deadline can be reported a little later.
const OFFLINE_GRACE_MS = 30 * 60_000;
// Paid at once or not at all. Any other type may have issued a number that can still be paid.
const INSTANT = new Set(["", "-", "CREDIT", "WEBATM", "LINEPAY", "APPLEPAY", "GOOGLEPAY", "ANDROIDPAY", "SAMSUNGPAY", "TAIWANPAY"]);
const noTime = (v: unknown) => v == null || v === "" || v === "-" || /^0000[-/]00[-/]00/.test(String(v));
const sha = (text: string) => crypto.createHash("sha256").update(text).digest("hex").toUpperCase();
const matches = (a: unknown, b: string) => typeof a === "string" && /^[a-f0-9]{64}$/i.test(a) &&
  crypto.timingSafeEqual(Buffer.from(a.toUpperCase()), Buffer.from(b));

type Config = { merchantId: string; hashKey: string; hashIv: string };
// NewebPay NPA-B02 v1.3. Only interpret a direct HTTPS query response, never browser data.
export function readNewebpay(t: Trade, cfg: Config, body: any): Verdict {
  if (body?.Status === "TRA10021") return { state: "missing" };
  const r = body?.Result;
  if (body?.Status !== "SUCCESS" || !r || r.MerchantID !== cfg.merchantId || r.MerchantOrderNo !== t.reference ||
    String(r.Amt) !== String(t.amountTwd) || !/^\d{1,30}$/.test(String(r.TradeNo))) return unknown;
  const signed = `HashIV=${cfg.hashIv}&Amt=${t.amountTwd}&MerchantID=${cfg.merchantId}&MerchantOrderNo=${t.reference}&TradeNo=${r.TradeNo}&HashKey=${cfg.hashKey}`;
  if (!matches(r.CheckCode, sha(signed))) return unknown;
  const status = String(r.TradeStatus);
  if (r.OrderStatus != null && String(r.OrderStatus) !== status) return unknown;
  if (status === "1") return { state: "paid" };
  if (!noTime(r.PayTime)) return unknown;
  if (status === "2" || status === "3") return { state: "closed" };
  if (status !== "0") return unknown;
  if (INSTANT.has(String(r.PaymentType ?? "").toUpperCase())) return { state: "closed" };
  // ATM or store code: payable until its deadline, which is never later than the reservation's.
  const over = (time: number) => time + OFFLINE_GRACE_MS < Date.now();
  if (over(t.expiresAt.getTime())) return { state: "closed" };
  const deadline = String(r.ExpireDate).replaceAll("/", "-");
  const expires = /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(deadline) ? Date.parse(deadline.replace(" ", "T") + "+08:00") : NaN;
  if (over(expires)) return { state: "closed" };
  const info = r.PaymentType === "VACC" ? /^\((\d{3})\)\s*(\d{8,20})$/.exec(String(r.PayInfo)) : null;
  if (!info || !(expires > Date.now() && t.expiresAt.getTime() >= expires)) return unknown;
  return { state: "atm", bank: info[1], account: info[2], deadline };
}

export function readEcpay(t: Trade, merchant: string, raw: string, sign: (p: Record<string,string>) => string): Verdict {
  const fields = new URLSearchParams(raw);
  if (new Set(fields.keys()).size !== fields.size) return unknown;
  const { CheckMacValue, ...data } = Object.fromEntries(fields);
  if (!matches(CheckMacValue, sign(data))) return unknown;
  if (data.TradeStatus === "10200047" && (!data.MerchantTradeNo || data.MerchantTradeNo === t.reference)) return { state: "missing" };
  if (data.MerchantID !== merchant || data.MerchantTradeNo !== t.reference ||
    data.TradeAmt !== String(t.amountTwd) || data.SimulatePaid === "1") return unknown;
  if (data.TradeStatus === "1") return { state: "paid" };
  // 0 is unpaid. It also covers a bank that has not answered, so callers must not ask before ECPAY_WAIT_MS.
  if (["0","10200095"].includes(data.TradeStatus) && noTime(data.PaymentDate)) return { state: "closed" };
  return unknown;
}

async function post(url: string, fields: Record<string,string>) {
  const response = await fetch(url, { method: "POST", body: new URLSearchParams(fields), redirect: "error", signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error("Trade query unavailable");
  return response.text();
}

// "missing" is final only once the payment page can no longer be used.
export function settleMissing(t: Trade, verdict: Verdict, now = Date.now()): Verdict {
  if (verdict.state !== "missing") return verdict;
  const until = t.createdAt.getTime() + (t.gateway === "ecpay" ? ECPAY_WAIT_MS : NEWEBPAY_PAGE_MS);
  return now < until ? { state: "wait", until } : { state: "closed" };
}

// Best-effort throttling only. A remembered answer never authorizes another payment.
const nextQuery = new Map<string, { until: number; verdict: Verdict }>();
export async function queryLocalTrade(t: Trade): Promise<Verdict> {
  const now = Date.now();
  for (const [ref,seen] of nextQuery) if (seen.until <= now) nextQuery.delete(ref);
  const seen = nextQuery.get(t.reference);
  if (seen) return seen.verdict;
  if (nextQuery.size >= 5000) return unknown;
  nextQuery.set(t.reference,{ until: now+10_000, verdict: unknown });
  const verdict = settleMissing(t, await askGateway(t));
  // NewebPay locks a store's queries for hours after too many unknown references: do not ask again early.
  if (verdict.state === "wait") nextQuery.set(t.reference,{ until: verdict.until, verdict });
  else if (verdict.state === "atm" || verdict.state === "paid") nextQuery.set(t.reference,{ until: now+10_000, verdict });
  return verdict;
}
async function askGateway(t: Trade): Promise<Verdict> {
  if (!Number.isSafeInteger(t.amountTwd) || t.amountTwd <= 0 || !/^COH[a-zA-Z0-9]+$/.test(t.reference)) return unknown;
  try {
    const TimeStamp = String(Math.floor(Date.now()/1000));
    if (t.gateway === "ecpay") {
      const until = t.createdAt.getTime() + ECPAY_WAIT_MS;
      if (Date.now() < until) return { state: "wait", until };
      const { getEcpayPaymentConfig, buildCheckMacValue } = await import("../routes/ecpay");
      const cfg = getEcpayPaymentConfig();
      if (!cfg.configured || cfg.isStage) return unknown;
      const sign = (fields: Record<string,string>) => buildCheckMacValue(fields, cfg.hashKey, cfg.hashIv);
      const fields = { MerchantID: cfg.merchantId, MerchantTradeNo: t.reference, TimeStamp };
      return readEcpay(t, cfg.merchantId, await post("https://payment.ecpay.com.tw/Cashier/QueryTradeInfo/V5", {
        ...fields, CheckMacValue: sign(fields),
      }), sign);
    }
    if (t.gateway !== "newebpay") return unknown;
    const { getNewebpayConfig } = await import("../routes/newebpay");
    const cfg = getNewebpayConfig();
    if (!cfg.configured) return unknown;
    const CheckValue = sha(`IV=${cfg.hashIv}&Amt=${t.amountTwd}&MerchantID=${cfg.merchantId}&MerchantOrderNo=${t.reference}&Key=${cfg.hashKey}`);
    const raw = await post("https://core.newebpay.com/API/QueryTradeInfo", {
      MerchantID: cfg.merchantId, MerchantOrderNo: t.reference, Amt: String(t.amountTwd),
      Version: "1.3", RespondType: "JSON", TimeStamp, CheckValue,
      ...(cfg.merchantId.startsWith("MS5") ? { Gateway: "Composite" } : {}),
    });
    return readNewebpay(t, cfg, JSON.parse(raw));
  } catch { return unknown; }
}
