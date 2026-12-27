import crypto from "node:crypto";
import { getStripeClient } from "../stripeClient";
import { airwallexRequest, buildHostedCheckoutUrl } from "../airwallexClient";
import { getBaseUrl } from "./base-url";

export interface CohortGatewayCheckoutInput {
  registrationId: string | number;
  reference: string;
  gateway: "stripe" | "ecpay" | "newebpay" | "airwallex" | "pay4u";
  amountTwd: number;
  title: string;
  name: string;
  email: string;
  phone: string;
  paymentMethod?: string;
  installment?: number;
  expiresAt: Date | string;
  returnUrl: string;
}
export type CohortGatewayCheckout =
  | { type: "redirect"; url: string; providerId?: string }
  | { type: "form"; action: string; fields: Record<string, string>; providerId?: string };

/** Called only after the merchant reference and price snapshot have been committed. */
export async function createCohortGatewayCheckout(input: CohortGatewayCheckoutInput): Promise<CohortGatewayCheckout> {
  const { reference, gateway, amountTwd, title, email, name, returnUrl } = input;
  const expiresAt = new Date(input.expiresAt);
  if (!Number.isSafeInteger(amountTwd) || amountTwd <= 0) throw new Error("Invalid cohort payment amount");
  if (!/^[A-Za-z0-9]{1,20}$/.test(reference)) throw new Error("Merchant reference must be alphanumeric, at most 20 characters");
  if (!Number.isFinite(expiresAt.getTime()) || expiresAt.getTime() <= Date.now()) throw new Error("Reservation expired");
  const { getCohortIntentByReference } = await import("./cohortCommerce");
  const persisted = await getCohortIntentByReference(gateway, reference);
  if (!persisted) throw new Error("Cohort intent must be persisted before checkout");
  // The durable intent is the registration row (text UUID id), not a separate
  // payment-intent wrapper. Accept Date/string timestamps from DB serializers.
  if (String(persisted.id) !== String(input.registrationId) || persisted.amountTwd !== amountTwd
    || persisted.currency.toUpperCase() !== "TWD" || persisted.gateway !== gateway || persisted.reference !== reference) {
    throw new Error("Checkout does not match persisted cohort intent");
  }
  if (persisted.status !== "held" || persisted.paymentStatus !== "pending"
    || expiresAt.getTime() > new Date(persisted.expiresAt).getTime()) {
    throw new Error("Cohort reservation is not payable or checkout exceeds reservation");
  }
  const base = getBaseUrl();
  const metadata = { type: "physical_cohort", cohortReference: reference, registrationId: String(input.registrationId), reservationExpiresAt: expiresAt.toISOString() };
  if (gateway === "stripe") {
    if (expiresAt.getTime() < Date.now() + 31 * 60_000 || expiresAt.getTime() > Date.now() + 24 * 60 * 60_000) throw new Error("Stripe reservation must have 31 minutes to 24 hours remaining");
    const session = await getStripeClient().checkout.sessions.create({
      mode: "payment", client_reference_id: reference, customer_email: email,
      metadata, payment_intent_data: { metadata },
      expires_at: Math.floor(expiresAt.getTime() / 1000),
      success_url: returnUrl, cancel_url: returnUrl,
      line_items: [{ quantity: 1, price_data: { currency: "twd", unit_amount: amountTwd * 100, product_data: { name: title } } }],
    }, { idempotencyKey: `cohort:${reference}` });
    if (!session.url) throw new Error("Stripe returned no checkout URL");
    return { type: "redirect", url: session.url, providerId: session.id };
  }
  if (gateway === "ecpay") {
    const { getEcpayPaymentConfig, buildCheckMacValue, formatTaiwanDateTime } = await import("../routes/ecpay");
    const cfg = getEcpayPaymentConfig();
    if (!cfg.configured) throw new Error("ECPay is not configured");
    if (input.installment && ![3, 6, 12].includes(input.installment)) throw new Error("ECPay supports 3, 6 or 12 installments");
    // 12 is for AI 大學全修班 only (checked at the order); no plan under this amount may reach it.
    if (input.installment === 12 && amountTwd < 30000) throw new Error("ECPay 12 installments need at least NT$30,000");
    if (input.installment && amountTwd < 5000) throw new Error("ECPay installment minimum is NT$5,000");
    const fields: Record<string, string> = {
      MerchantID: cfg.merchantId, MerchantTradeNo: reference, MerchantTradeDate: formatTaiwanDateTime(new Date()),
      PaymentType: "aio", TotalAmount: String(amountTwd), TradeDesc: title.slice(0, 200), ItemName: title.slice(0, 200),
      ReturnURL: `${base}/api/ecpay/installment-notify`, OrderResultURL: `${base}/api/ecpay/installment-return`,
      ClientBackURL: returnUrl, ChoosePayment: "Credit", EncryptType: "1", InvoiceMark: "N", Redeem: "N", UnionPay: "0",
      CustomField1: "physical_cohort", CustomField2: reference,
      ...(input.installment ? { CreditInstallment: String(input.installment) } : {}),
    };
    fields.CheckMacValue = buildCheckMacValue(fields, cfg.hashKey, cfg.hashIv);
    return { type: "form", action: cfg.apiUrl, fields };
  }
  if (gateway === "newebpay") {
    const { getNewebpayConfig, aesEncrypt, buildTradeSha } = await import("../routes/newebpay");
    const cfg = getNewebpayConfig();
    if (!cfg.configured) throw new Error("NewebPay is not configured");
    const aliases: Record<string, string> = { atm: "VACC", vacc: "VACC", cvs: "CVS", credit: "CREDIT", card: "CREDIT", linepay: "LINEPAY", applepay: "APPLEPAY", googlepay: "GOOGLEPAY", webatm: "WEBATM", barcode: "BARCODE", taiwanpay: "TAIWANPAY" };
    const requestedMethod = input.paymentMethod?.toLowerCase().replace(/[_ -]/g, "");
    const method = requestedMethod ? aliases[requestedMethod] : undefined;
    if (requestedMethod && requestedMethod !== "creditoratm" && !method) throw new Error("Unsupported NewebPay payment method");
    if (input.installment && ![3, 6, 12, 18, 24, 30].includes(input.installment)) throw new Error("Invalid NewebPay installment");
    // Offline code deadlines are date-granular. Round DOWN, never beyond reservation.
    const taiwanDay = new Date(expiresAt.getTime() + 8 * 3600_000).toISOString().slice(0, 10);
    const deadline = new Date(`${taiwanDay}T00:00:00+08:00`);
    const offlineDay = new Date(deadline.getTime() - 1).toLocaleDateString("sv-SE", { timeZone: "Asia/Taipei" }).replace(/-/g, "");
    if (["VACC", "CVS", "BARCODE"].includes(method || "") && deadline.getTime() <= Date.now()) throw new Error("Offline payment requires a reservation extending past today");
    const fields: Record<string, string> = {
      MerchantID: cfg.merchantId, RespondType: "JSON", TimeStamp: String(Math.floor(Date.now() / 1000)),
      Version: "2.0", MerchantOrderNo: reference, Amt: String(amountTwd), ItemDesc: title.slice(0, 50), Email: email.slice(0, 50),
      LoginType: "0", NotifyURL: `${base}/api/newebpay/notify`, ReturnURL: `${base}/api/newebpay/return`,
      CustomerURL: `${base}/api/newebpay/customer`, ClientBackURL: returnUrl,
      CREDIT: "0", VACC: "0", CVS: "0", LINEPAY: "0", APPLEPAY: "0", GOOGLEPAY: "0", WEBATM: "0", BARCODE: "0", TAIWANPAY: "0",
      TradeLimit: String(Math.min(900, Math.floor((expiresAt.getTime() - Date.now()) / 1000))),
    };
    if (method) fields[method] = "1";
    else {
      // Match the legacy credit/ATM/CVS checkout. Enabling an unconfigured
      // wallet (notably Apple Pay) can cause MPG to reject the entire order.
      // Wallets are opt-in only through an explicitly requested method above.
      fields.CREDIT = "1";
      if (deadline.getTime() > Date.now()) fields.VACC = fields.CVS = "1";
    }
    // MPG validates ExpireDate even for card-only checkout. A short card hold
    // rounds to yesterday, so never send an offline deadline unless enabled.
    if (["VACC", "CVS", "BARCODE"].some(key => fields[key] === "1")) {
      fields.ExpireDate = offlineDay;
    }
    if (input.installment) fields.InstFlag = String(input.installment);
    const encrypted = aesEncrypt(new URLSearchParams(fields).toString(), cfg.hashKey, cfg.hashIv);
    return { type: "form", action: "https://core.newebpay.com/MPG/mpg_gateway",
      fields: { MerchantID: cfg.merchantId, TradeInfo: encrypted, TradeSha: buildTradeSha(encrypted, cfg.hashKey, cfg.hashIv), Version: "2.0" } };
  }
  if (gateway === "airwallex") {
    const intent = await airwallexRequest("POST", "/api/v1/pa/payment_intents/create", {
      request_id: crypto.createHash("sha256").update(reference).digest("hex").slice(0, 32),
      merchant_order_id: reference, amount: amountTwd, currency: "TWD", metadata,
    }) as { id: string; client_secret: string };
    if (!intent.id || !intent.client_secret) throw new Error("Airwallex returned an invalid checkout");
    return { type: "redirect", providerId: intent.id, url: buildHostedCheckoutUrl({
      intentId: intent.id, clientSecret: intent.client_secret, currency: "TWD", countryCode: "TW",
      successUrl: returnUrl, failUrl: returnUrl, customerEmail: email, customerName: name,
    }) };
  }
  if (gateway === "pay4u") {
    const { pay4uRequest } = await import("../routes/pay4u");
    if (input.installment && input.installment !== 3) throw new Error("Pay4U currently supports 3 installments");
    const result = await pay4uRequest("CreateOrder", {
      STORE_APPLY_NO: reference, ORDER_AMOUNT: amountTwd, BRNH_NO: process.env.PAY4U_BRNH_NO || "00001",
      DEAL_NUM: 3, RATE_TYPE: "03", COMMODITY_NM: title,
    }) as { STATUS_CODE: number | string; APPLY_URL?: string };
    if (String(result.STATUS_CODE) !== "0" || !result.APPLY_URL) throw new Error("Pay4U checkout creation failed");
    return { type: "redirect", url: result.APPLY_URL, providerId: reference };
  }
  throw new Error("Unsupported payment gateway");
}