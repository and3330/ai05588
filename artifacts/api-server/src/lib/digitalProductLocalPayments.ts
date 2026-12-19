import crypto from "node:crypto";
import type { DigitalGateway, GatewayPayment } from "./digitalProductCore";

export type LocalGateway = "ecpay" | "newebpay";
export type LocalConfig = { merchantId: string; hashKey: string; hashIv: string; configured: boolean; apiUrl?: string; isStage?: boolean };
export type LocalCrypto = {
  ecpayMac: (fields: Record<string, string>, key: string, iv: string) => string;
  encrypt: (text: string, key: string, iv: string) => string;
  tradeSha: (text: string, key: string, iv: string) => string;
  taiwanDate: (date: Date) => string;
};

/** Provider references must be <=20 alphanumeric characters (ECPay). */
export const digitalLocalReference = (orderNo: string) =>
  `DG${crypto.createHash("sha256").update(orderNo).digest("hex").slice(0, 18).toUpperCase()}`;

export function createDigitalLocalGateway(gateway: LocalGateway, config: () => Promise<LocalConfig>, helpers: () => Promise<LocalCrypto>): DigitalGateway {
  return {
    isConfigured: () => false, // Replaced by production wiring with a synchronous presence check.
    async createPayment(input) {
      const cfg = await config();
      if (!cfg.configured) throw new Error("Local payment gateway is unavailable");
      if (!Number.isSafeInteger(input.amountTwd) || input.amountTwd! <= 0) throw new Error("Invalid TWD payment amount");
      const tools = await helpers();
      const reference = digitalLocalReference(input.orderNo);
      const base = new URL(input.successUrl).origin;
      const callback = `${base}/api/digital-products/payments/${gateway}`;
      if (gateway === "ecpay") {
        const fields: Record<string, string> = {
          MerchantID: cfg.merchantId, MerchantTradeNo: reference, MerchantTradeDate: tools.taiwanDate(new Date()),
          PaymentType: "aio", TotalAmount: String(input.amountTwd), TradeDesc: "AI University digital product",
          ItemName: input.productName.replace(/[#|]/g, " ").slice(0, 100),
          ReturnURL: `${callback}/notify`, OrderResultURL: `${callback}/return`, ClientBackURL: input.failUrl,
          ChoosePayment: "Credit", EncryptType: "1", InvoiceMark: "N", Redeem: "N", UnionPay: "0",
          CustomField1: "digital_product",
        };
        fields.CheckMacValue = tools.ecpayMac(fields, cfg.hashKey, cfg.hashIv);
        return { id: reference, url: cfg.apiUrl!, fields };
      }
      const payload: Record<string, string> = {
        MerchantID: cfg.merchantId, RespondType: "JSON", TimeStamp: String(Math.floor(Date.now() / 1000)),
        Version: "2.0", MerchantOrderNo: reference, Amt: String(input.amountTwd),
        ItemDesc: input.productName.slice(0, 50), Email: input.customerEmail.slice(0, 50), LoginType: "0",
        NotifyURL: `${callback}/notify`, ReturnURL: `${callback}/return`, ClientBackURL: input.failUrl,
        CREDIT: "1", InstFlag: "0", VACC: "0", CVS: "0", WEBATM: "0", BARCODE: "0",
        LINEPAY: "0", APPLEPAY: "0", GOOGLEPAY: "0", TAIWANPAY: "0", CreditRed: "0",
      };
      const tradeInfo = tools.encrypt(new URLSearchParams(payload).toString(), cfg.hashKey, cfg.hashIv);
      return {
        id: reference, url: "https://core.newebpay.com/MPG/mpg_gateway",
        fields: { MerchantID: cfg.merchantId, TradeInfo: tradeInfo, TradeSha: tools.tradeSha(tradeInfo, cfg.hashKey, cfg.hashIv), Version: "2.0" },
      };
    },
    async retrievePayment() { throw new Error("Local digital payments settle only through a verified gateway notification"); },
  };
}

function secureEqual(actual: unknown, expected: string): boolean {
  return typeof actual === "string" && /^[A-Fa-f0-9]{64}$/.test(actual)
    && crypto.timingSafeEqual(Buffer.from(actual.toUpperCase()), Buffer.from(expected.toUpperCase()));
}

export type VerifiedLocalResult = { reference: string; paid: boolean; amountTwd: number; tradeNo: string };

/** Returns data only after signature, merchant and reference checks. No request body is trusted otherwise. */
export function verifyDigitalLocalNotification(gateway: LocalGateway, raw: unknown, cfg: LocalConfig, helpers: LocalCrypto): VerifiedLocalResult | null {
  if (!cfg.configured || !raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const body = raw as Record<string, unknown>;
  try {
    if (gateway === "ecpay") {
      if (Object.values(body).some(value => typeof value !== "string") || body.MerchantID !== cfg.merchantId) return null;
      const { CheckMacValue, ...fields } = body as Record<string, string>;
      if (!secureEqual(CheckMacValue, helpers.ecpayMac(fields, cfg.hashKey, cfg.hashIv))) return null;
      if (!/^DG[A-F0-9]{18}$/.test(fields.MerchantTradeNo) || !/^[1-9]\d*$/.test(fields.TradeAmt)) return null;
      const amountTwd = Number(fields.TradeAmt);
      if (!Number.isSafeInteger(amountTwd)) return null;
      return {
        reference: fields.MerchantTradeNo, amountTwd, tradeNo: fields.TradeNo || "",
        paid: fields.RtnCode === "1" && fields.SimulatePaid !== "1" && Boolean(fields.TradeNo),
      };
    }
    if (body.MerchantID !== cfg.merchantId || typeof body.TradeInfo !== "string"
      || body.TradeInfo.length > 64_000 || !/^(?:[a-fA-F0-9]{32})+$/.test(body.TradeInfo)
      || !secureEqual(body.TradeSha, helpers.tradeSha(body.TradeInfo, cfg.hashKey, cfg.hashIv))) return null;
    const decipher = crypto.createDecipheriv("aes-256-cbc", Buffer.from(cfg.hashKey), Buffer.from(cfg.hashIv));
    const decoded = Buffer.concat([decipher.update(Buffer.from(body.TradeInfo, "hex")), decipher.final()]).toString("utf8");
    const payload = JSON.parse(decoded) as { Status?: string; Result?: Record<string, unknown> | string };
    const result = typeof payload.Result === "string" ? JSON.parse(payload.Result) : payload.Result;
    if (!result || typeof result !== "object" || result.MerchantID !== cfg.merchantId
      || typeof result.MerchantOrderNo !== "string" || !/^DG[A-F0-9]{18}$/.test(result.MerchantOrderNo)
      || !/^[1-9]\d*$/.test(String(result.Amt))) return null;
    const amountTwd = Number(result.Amt);
    if (!Number.isSafeInteger(amountTwd)) return null;
    return {
      reference: result.MerchantOrderNo, amountTwd, tradeNo: String(result.TradeNo || ""),
      paid: payload.Status === "SUCCESS" && Boolean(result.PayTime) && Boolean(result.TradeNo)
        && String(result.SimulatePaid ?? "0") !== "1",
    };
  } catch { return null; }
}

export const localGatewayPayment = (verified: VerifiedLocalResult, orderNo: string): GatewayPayment => ({
  id: verified.reference, paid: verified.paid, amountCents: verified.amountTwd * 100,
  currency: "TWD", orderNo, tradeNo: verified.tradeNo,
});
