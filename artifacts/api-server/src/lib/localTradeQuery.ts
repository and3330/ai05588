import crypto from "node:crypto";

export type Trade = { reference: string; amountTwd: number; gateway: string; createdAt: Date; expiresAt: Date };
export type Verdict = { state: "unknown" | "paid" | "closed" } | { state: "atm"; bank: string; account: string; deadline: string };
const unknown: Verdict = { state: "unknown" };
const sha = (text: string) => crypto.createHash("sha256").update(text).digest("hex").toUpperCase();
const matches = (a: unknown, b: string) => typeof a === "string" && /^[a-f0-9]{64}$/i.test(a) &&
  crypto.timingSafeEqual(Buffer.from(a.toUpperCase()), Buffer.from(b));

type Config = { merchantId: string; hashKey: string; hashIv: string };
// NewebPay NPA-B02 v1.3. Only interpret a direct HTTPS query response, never browser data.
export function readNewebpay(t: Trade, cfg: Config, body: any): Verdict {
  const r = body?.Result;
  if (body?.Status !== "SUCCESS" || !r || r.MerchantID !== cfg.merchantId || r.MerchantOrderNo !== t.reference ||
    String(r.Amt) !== String(t.amountTwd) || !/^\d{1,30}$/.test(String(r.TradeNo))) return unknown;
  const signed = `HashIV=${cfg.hashIv}&Amt=${t.amountTwd}&MerchantID=${cfg.merchantId}&MerchantOrderNo=${t.reference}&TradeNo=${r.TradeNo}&HashKey=${cfg.hashKey}`;
  if (!matches(r.CheckCode, sha(signed))) return unknown;
  const status = String(r.TradeStatus);
  if (r.OrderStatus != null && String(r.OrderStatus) !== status) return unknown;
  if (status === "1") return { state: "paid" };
  if (r.PayTime && r.PayTime !== "-") return unknown;
  if (status === "2" || status === "3") return { state: "closed" };
  if (status !== "0" || r.PaymentType !== "VACC") return unknown;
  const info = /^\((\d{3})\)\s*(\d{8,20})$/.exec(String(r.PayInfo));
  const deadline = String(r.ExpireDate).replaceAll("/", "-");
  if (!info || !/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(deadline)) return unknown;
  const expires = Date.parse(deadline.replace(" ", "T") + "+08:00");
  if (!(expires > Date.now() && t.expiresAt.getTime() >= expires)) return unknown;
  return { state: "atm", bank: info[1], account: info[2], deadline };
}

export function readEcpay(t: Trade, merchant: string, raw: string, sign: (p: Record<string,string>) => string): Verdict {
  const fields = new URLSearchParams(raw);
  if (new Set(fields.keys()).size !== fields.size) return unknown;
  const { CheckMacValue, ...data } = Object.fromEntries(fields);
  if (!matches(CheckMacValue, sign(data)) || data.MerchantID !== merchant || data.MerchantTradeNo !== t.reference ||
    data.TradeAmt !== String(t.amountTwd) || data.SimulatePaid === "1") return unknown;
  if (data.TradeStatus === "1") return { state: "paid" };
  // 0 includes bank authorizations still in flight. Never equate it to failure.
  if (data.TradeStatus === "10200095" && !data.PaymentDate) return { state: "closed" };
  return unknown;
}

async function post(url: string, fields: Record<string,string>) {
  const response = await fetch(url, { method: "POST", body: new URLSearchParams(fields), redirect: "error", signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error("Trade query unavailable");
  return response.text();
}

// Best-effort throttling only. A cache miss never authorizes another payment.
const nextQuery = new Map<string, number>();
export async function queryLocalTrade(t: Trade): Promise<Verdict> {
  const now = Date.now();
  for (const [ref,until] of nextQuery) if (until <= now) nextQuery.delete(ref);
  if (nextQuery.has(t.reference) || nextQuery.size >= 5000) return unknown;
  nextQuery.set(t.reference,now+10_000);
  if (!Number.isSafeInteger(t.amountTwd) || t.amountTwd <= 0 || !/^COH[a-zA-Z0-9]+$/.test(t.reference)) return unknown;
  try {
    const TimeStamp = String(Math.floor(Date.now()/1000));
    if (t.gateway === "ecpay") {
      // ECPay recommends waiting ten minutes for card authorization notifications.
      if (Date.now() - t.createdAt.getTime() < 600_000) return unknown;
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
