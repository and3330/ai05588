import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import {
  createDigitalLocalGateway, digitalLocalReference, verifyDigitalLocalNotification, type LocalConfig, type LocalCrypto,
} from "./digitalProductLocalPayments";
import { financeSaleRow, digitalReferralAmounts, liveGatewayBlockedInDev } from "./digitalProductPolicy";

// Synthetic credentials only. Tests never load environment secrets or send provider requests.
const cfg: LocalConfig = { configured: true, merchantId: "fixture-merchant", hashKey: "0123456789abcdef0123456789abcdef", hashIv: "0123456789abcdef", apiUrl: "https://payment.ecpay.com.tw/Cashier/AioCheckOut/V5" };
const sha = (text: string) => crypto.createHash("sha256").update(text).digest("hex").toUpperCase();
const tools: LocalCrypto = {
  ecpayMac(fields, key, iv) {
    const sorted = Object.keys(fields).sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
    const raw = `HashKey=${key}&${sorted.map(k => `${k}=${fields[k]}`).join("&")}&HashIV=${iv}`;
    return sha(encodeURIComponent(raw).replace(/'/g, "%27").replace(/~/g, "%7e").replace(/%20/g, "+").toLowerCase());
  },
  encrypt(text, key, iv) {
    const cipher = crypto.createCipheriv("aes-256-cbc", Buffer.from(key), Buffer.from(iv));
    return Buffer.concat([cipher.update(text), cipher.final()]).toString("hex");
  },
  tradeSha: (info, key, iv) => sha(`HashKey=${key}&${info}&HashIV=${iv}`),
  taiwanDate: () => "2026/11/30 12:00:00",
};
const reference = digitalLocalReference("DGP-00112233445566778899AABB");
const input = {
  amountUsdCents: 2900, amountTwd: 890, orderNo: "DGP-00112233445566778899AABB",
  productName: "Test pack", metadata: {}, successUrl: "https://merchant.example/digital/pack/success",
  failUrl: "https://merchant.example/digital/pack/checkout", customerEmail: "buyer@example.invalid", customerName: "Test",
};
function ecpayBody(extra: Record<string, string> = {}) {
  const fields = { MerchantID: cfg.merchantId, MerchantTradeNo: reference, TradeNo: "fixture-trade", TradeAmt: "890", RtnCode: "1", SimulatePaid: "0", ...extra };
  return { ...fields, CheckMacValue: tools.ecpayMac(fields, cfg.hashKey, cfg.hashIv) };
}
function newebpayBody(extra: Record<string, unknown> = {}) {
  const info = tools.encrypt(JSON.stringify({ Status: "SUCCESS", Result: {
    MerchantID: cfg.merchantId, MerchantOrderNo: reference, TradeNo: "fixture-trade", Amt: 890, PayTime: "2026-11-30 12:00:00", ...extra,
  } }), cfg.hashKey, cfg.hashIv);
  return { MerchantID: cfg.merchantId, TradeInfo: info, TradeSha: tools.tradeSha(info, cfg.hashKey, cfg.hashIv) };
}

test("local references fit both providers and are stable per order", () => {
  assert.match(reference, /^DG[A-F0-9]{18}$/);
  assert.equal(reference, digitalLocalReference(input.orderNo));
  assert.notEqual(reference, digitalLocalReference("other-order"));
});

test("ECPay form uses TWD, card-only and no installment or invoice flags", async () => {
  const gateway = createDigitalLocalGateway("ecpay", async () => cfg, async () => tools);
  const payment = await gateway.createPayment(input);
  assert.equal(payment.id, reference); assert.equal(payment.fields?.TotalAmount, "890");
  assert.equal(payment.fields?.ChoosePayment, "Credit"); assert.equal(payment.fields?.InvoiceMark, "N");
  assert.equal(payment.fields?.CreditInstallment, undefined);
  assert.match(payment.fields!.ReturnURL, /digital-products\/payments\/ecpay\/notify$/);
  const { CheckMacValue, ...fields } = payment.fields!;
  assert.equal(CheckMacValue, tools.ecpayMac(fields, cfg.hashKey, cfg.hashIv));
});

test("NewebPay form enables only one-time card payment, no wallets or offline methods", async () => {
  const payment = await createDigitalLocalGateway("newebpay", async () => cfg, async () => tools).createPayment(input);
  const decipher = crypto.createDecipheriv("aes-256-cbc", Buffer.from(cfg.hashKey), Buffer.from(cfg.hashIv));
  const decoded = Buffer.concat([decipher.update(Buffer.from(payment.fields!.TradeInfo, "hex")), decipher.final()]).toString();
  const fields = new URLSearchParams(decoded);
  assert.equal(fields.get("Amt"), "890"); assert.equal(fields.get("CREDIT"), "1"); assert.equal(fields.get("InstFlag"), "0");
  for (const method of ["VACC", "CVS", "WEBATM", "BARCODE", "LINEPAY", "APPLEPAY", "GOOGLEPAY", "TAIWANPAY"]) assert.equal(fields.get(method), "0");
  assert.equal(payment.fields!.TradeSha, tools.tradeSha(payment.fields!.TradeInfo, cfg.hashKey, cfg.hashIv));
});

test("ECPay callbacks reject forged signatures, wrong merchants, simulation and invalid amounts", () => {
  assert.equal(verifyDigitalLocalNotification("ecpay", ecpayBody(), cfg, tools)?.paid, true);
  assert.equal(verifyDigitalLocalNotification("ecpay", { ...ecpayBody(), TradeAmt: "1" }, cfg, tools), null);
  assert.equal(verifyDigitalLocalNotification("ecpay", ecpayBody({ MerchantID: "other" }), cfg, tools), null);
  assert.equal(verifyDigitalLocalNotification("ecpay", ecpayBody({ SimulatePaid: "1" }), cfg, tools)?.paid, false);
  assert.equal(verifyDigitalLocalNotification("ecpay", ecpayBody({ TradeAmt: "0" }), cfg, tools), null);
  assert.equal(verifyDigitalLocalNotification("ecpay", ecpayBody({ RtnCode: "0" }), cfg, tools)?.paid, false);
});

test("NewebPay callbacks verify SHA, decrypt and require merchant, reference and payment time", () => {
  assert.equal(verifyDigitalLocalNotification("newebpay", newebpayBody(), cfg, tools)?.paid, true);
  assert.equal(verifyDigitalLocalNotification("newebpay", { ...newebpayBody(), TradeSha: "0".repeat(64) }, cfg, tools), null);
  assert.equal(verifyDigitalLocalNotification("newebpay", newebpayBody({ MerchantID: "other" }), cfg, tools), null);
  assert.equal(verifyDigitalLocalNotification("newebpay", newebpayBody({ MerchantOrderNo: "course-reference" }), cfg, tools), null);
  assert.equal(verifyDigitalLocalNotification("newebpay", newebpayBody({ PayTime: "" }), cfg, tools)?.paid, false);
  assert.equal(verifyDigitalLocalNotification("newebpay", newebpayBody({ Amt: -890 }), cfg, tools), null);
});

test("TWD finance and referral record the actual charged price, not the USD conversion", () => {
  const sale = financeSaleRow({
    userId: 1, orderNo: input.orderNo, productName: "Test", productSlug: "test", lang: "zh",
    priceUsdCents: 2900, priceTwd: 890, currency: "TWD", gateway: "ecpay", gatewayPaymentId: reference,
    gatewayTradeNo: "actual-provider-trade", paidAt: new Date(),
  });
  assert.equal(sale.amount, 89000); assert.equal(sale.currency, "twd");
  assert.equal(sale.gatewayTradeNo, "actual-provider-trade"); assert.equal(sale.invoiceRequired, false);
  assert.deepEqual(digitalReferralAmounts(2900, 890), { orderAmountTwd: 890, commissionTwd: 89 });
  assert.deepEqual(digitalReferralAmounts(6900, 1980), { orderAmountTwd: 1980, commissionTwd: 198 });
});

test("both live local gateways are blocked in development", () => {
  for (const gateway of ["ecpay", "newebpay"] as const) {
    assert.equal(liveGatewayBlockedInDev(gateway, { NODE_ENV: "development" }), true);
    assert.equal(liveGatewayBlockedInDev(gateway, { NODE_ENV: "production" }), false);
  }
});
