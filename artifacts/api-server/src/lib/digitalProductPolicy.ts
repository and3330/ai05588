import crypto from "node:crypto";

/**
 * Pure rules for digital products (e-books, skill packs). No database, no network:
 * everything here is unit-tested in digitalProductPolicy.test.ts.
 */
export const DIGITAL_LANGS = ["zh", "en"] as const;
export type DigitalLang = (typeof DIGITAL_LANGS)[number];

/** Marker on gateway metadata. The webhook hands only these payments to the digital flow. */
export const DIGITAL_PAYMENT_KIND = "digital_product";
/** Folder under PRIVATE_OBJECT_DIR. The generic /storage/objects route refuses it. */
export const DIGITAL_STORAGE_PREFIX = "digital-products/";
export const DIGITAL_MAX_FILE_BYTES = 200 * 1024 * 1024;
export const DIGITAL_ALLOWED_EXTENSIONS = ["pdf", "zip"] as const;
export const DIGITAL_SUPPORT_EMAIL = "service@cms-edu.com";
export const DIGITAL_MIN_PRICE_CENTS = 100;
export const DIGITAL_MAX_PRICE_CENTS = 500_000;

export const DIGITAL_EMAIL_VARIABLES = [
  { key: "name", desc: "買家姓名" },
  { key: "product_name", desc: "商品名稱" },
  { key: "edition", desc: "版本（初階版／進階版；英文信是 Basic／Advanced）" },
  { key: "download_url", desc: "會員後台「我的下載」網址（要登入）" },
  { key: "order_id", desc: "訂單編號" },
] as const;

export const DIGITAL_TERMS: Record<DigitalLang, { refund: string; license: string }> = {
  zh: {
    refund: "數位商品一經售出，恕不退款。",
    license: "本技能包僅授權購買者本人或其公司內部使用，不得轉售。",
  },
  en: {
    refund: "Digital product. All sales are final; no refunds.",
    license: "Licensed for the buyer's personal use or internal use within the buyer's own company only. Resale is not permitted.",
  },
};

export function isDigitalLang(value: unknown): value is DigitalLang {
  return value === "zh" || value === "en";
}

export function enabledLangs(product: { langZhEnabled: boolean; langEnEnabled: boolean }): DigitalLang[] {
  return [...(product.langZhEnabled ? ["zh" as const] : []), ...(product.langEnEnabled ? ["en" as const] : [])];
}

export function isValidSlug(value: unknown): value is string {
  return typeof value === "string" && /^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$/.test(value);
}

export function isValidEmail(value: unknown): value is string {
  return typeof value === "string" && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

/** Admin input is in US dollars ("29", "29.5"). Returns integer cents, or null when unusable. */
export function parsePriceUsdToCents(value: unknown): number | null {
  const text = typeof value === "number" ? String(value) : typeof value === "string" ? value.trim() : "";
  if (!/^\d{1,5}(\.\d{1,2})?$/.test(text)) return null;
  const cents = Math.round(Number(text) * 100);
  return cents >= DIGITAL_MIN_PRICE_CENTS && cents <= DIGITAL_MAX_PRICE_CENTS ? cents : null;
}

export function formatUsd(cents: number): string {
  return `US$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;
}

/** Amount the gateway reports (major units, e.g. 29 or 29.5) compared in integer cents. */
export function gatewayAmountMatches(amountMajor: unknown, currency: unknown, expectedCents: number): boolean {
  const amount = typeof amountMajor === "number" ? amountMajor : Number(amountMajor);
  if (!Number.isFinite(amount)) return false;
  return String(currency || "").toUpperCase() === "USD" && Math.round(amount * 100) === expectedCents;
}

export function newDigitalOrderNo(): string {
  return `DGP-${crypto.randomBytes(12).toString("hex").toUpperCase()}`;
}

export function isDigitalOrderNo(value: unknown): value is string {
  return typeof value === "string" && /^DGP-[0-9A-F]{24}$/.test(value);
}

export function productNameFor(product: { name: string; nameEn?: string | null }, lang: DigitalLang): string {
  return lang === "en" && product.nameEn?.trim() ? product.nameEn.trim() : product.name;
}

export function isDigitalStoragePath(objectName: string): boolean {
  return objectName.replace(/^\/+/, "").toLowerCase().startsWith(DIGITAL_STORAGE_PREFIX);
}

export function newDigitalStoragePath(): string {
  return `${DIGITAL_STORAGE_PREFIX}${crypto.randomUUID()}`;
}

/** A path this module issued: exactly the folder plus a UUID, nothing else. */
export function isIssuedDigitalStoragePath(value: unknown): value is string {
  return typeof value === "string"
    && /^digital-products\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value);
}

const CONTENT_TYPES: Record<string, string> = { pdf: "application/pdf", zip: "application/zip" };

/** Checks what the admin is about to upload. Size is checked again against the stored object. */
export function checkDigitalFile(input: { fileName: unknown; sizeBytes: unknown }):
  { ok: true; fileName: string; extension: string; contentType: string } | { ok: false; message: string } {
  const raw = typeof input.fileName === "string" ? input.fileName.trim() : "";
  // Keep the base name only; strip characters that are unsafe in a download header.
  const fileName = raw.split(/[\\/]/).pop()!.replace(/[\u0000-\u001f\u007f"]/g, "").slice(0, 200);
  const extension = fileName.includes(".") ? fileName.split(".").pop()!.toLowerCase() : "";
  if (!fileName || !(DIGITAL_ALLOWED_EXTENSIONS as readonly string[]).includes(extension)) {
    return { ok: false, message: "只能上傳 PDF 或 ZIP 檔" };
  }
  const size = Number(input.sizeBytes);
  if (!Number.isInteger(size) || size <= 0) return { ok: false, message: "檔案是空的" };
  if (size > DIGITAL_MAX_FILE_BYTES) return { ok: false, message: "檔案大小不可超過 200MB" };
  return { ok: true, fileName, extension, contentType: CONTENT_TYPES[extension] };
}

/** `Content-Disposition` that always downloads and survives non-ASCII file names. */
export function attachmentDisposition(fileName: string): string {
  const ascii = fileName.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_") || "download";
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}

export type DigitalEmailVars = { name: string; productName: string; downloadUrl: string; orderId: string; edition: string };

/**
 * Which edition a product is, for the `{{edition}}` mail variable. Taken from the product
 * itself, so there is nothing extra to fill in: a slug ending in -basic / -advanced decides;
 * otherwise the part of the name after the last "｜" (Chinese) or " - " (English) is used.
 */
export function editionFor(product: { slug: string; name: string; nameEn?: string | null }, lang: DigitalLang): string {
  if (/-basic$/.test(product.slug)) return lang === "en" ? "Basic" : "初階版";
  if (/-advanced$/.test(product.slug)) return lang === "en" ? "Advanced" : "進階版";
  const name = productNameFor(product, lang);
  for (const separator of ["｜", "|", " - "]) {
    const at = name.lastIndexOf(separator);
    if (at > 0) return name.slice(at + separator.length).trim();
  }
  return "";
}

/** Built-in mail used when the admin left a language's template empty. Text given by the owner on 2026-11-27. */
export const DEFAULT_DIGITAL_EMAIL: Record<DigitalLang, { subject: string; body: string }> = {
  zh: {
    subject: "你的 AI Agent 員工包｜{{edition}} 已經準備好了",
    body: [
      "{{name}} 你好，",
      "謝謝你購買 AI Agent 員工包｜{{edition}}！你的訂單編號是 {{order_id}}。",
      "點這裡下載：{{download_url}}",
      "之後登入 noncodingai.com，在「我的下載」也可以隨時下載。",
      "開始之前提醒你：使用這套員工包需要 Grok Bot 方案。建議從 PDF 的第 00 步開始，一步一步照著做。",
      "有任何問題，直接回覆這封信就可以了。",
      "——安廷｜AI 大學創辦人",
    ].join("\n"),
  },
  en: {
    subject: "Your AI Agent Employee Pack - {{edition}} is ready",
    body: [
      "Hi {{name}},",
      "Thanks for buying the AI Agent Employee Pack - {{edition}}! Your order number is {{order_id}}.",
      "Download it here: {{download_url}}",
      "You can also download it anytime from \"My Downloads\" after logging in at noncodingai.com.",
      "Before you start: you'll need a Grok Bot plan. We recommend starting at Step 00 in the PDF and following it step by step.",
      "Questions? Just reply to this email.",
      "— Andy, Founder of AI University",
    ].join("\n"),
  },
};

/**
 * The first round's placeholder mail. Kept only so the seed can recognise a template that
 * nobody has edited yet and replace it with the text above.
 */
export const LEGACY_DIGITAL_EMAIL: Record<DigitalLang, { subject: string; body: string }> = {
  zh: {
    subject: "【待老闆確認】您購買的《{{product_name}}》可以下載了",
    body: [
      "{{name}} 您好：",
      "",
      "【待老闆確認】謝謝您購買《{{product_name}}》，訂單編號 {{order_id}}。",
      "",
      "檔案放在會員後台的「我的下載」。請登入後下載：",
      "{{download_url}}",
      "",
      "第一次購買的朋友，請用結帳時填寫的 Email 和密碼登入；原本就是會員的朋友，請用原本的密碼登入。",
    ].join("\n"),
  },
  en: {
    subject: "[Pending owner approval] Your copy of {{product_name}} is ready to download",
    body: [
      "Hi {{name}},",
      "",
      "[Pending owner approval] Thank you for purchasing {{product_name}}. Your order number is {{order_id}}.",
      "",
      "Your files are in \"My Downloads\" in the member area. Please sign in to download them:",
      "{{download_url}}",
      "",
      "New customers: sign in with the email and password you entered at checkout. Existing members: use your current password.",
    ].join("\n"),
  },
};

const VAR_PATTERN = /\{\{\s*(name|product_name|edition|download_url|order_id)\s*\}\}/g;

function valueOf(key: string, vars: DigitalEmailVars): string {
  return key === "name" ? vars.name : key === "product_name" ? vars.productName : key === "edition" ? vars.edition
    : key === "download_url" ? vars.downloadUrl : vars.orderId;
}

/**
 * Renders the post-purchase mail. The template is plain text written by an admin; every
 * character of it and every variable value is HTML-escaped, so a buyer's name can never
 * inject markup. The download link always points at the member area, never at a file.
 */
export function renderDigitalEmail(input: {
  lang: DigitalLang; template?: { subject?: string | null; body?: string | null } | null; vars: DigitalEmailVars;
}): { subject: string; html: string; usedDefault: boolean } {
  const fallback = DEFAULT_DIGITAL_EMAIL[input.lang];
  const hasSubject = Boolean(input.template?.subject?.trim());
  const hasBody = Boolean(input.template?.body?.trim());
  const subjectTemplate = hasSubject ? input.template!.subject!.trim() : fallback.subject;
  const bodyTemplate = hasBody ? input.template!.body!.trim() : fallback.body;

  // Subjects are plain text for the mail provider: substitute, then drop line breaks.
  const subject = subjectTemplate.replace(VAR_PATTERN, (_m, key: string) => valueOf(key, input.vars))
    .replace(/[\r\n]+/g, " ").slice(0, 200);

  const safeUrl = escapeHtml(input.vars.downloadUrl);
  const bodyHtml = bodyTemplate.split(VAR_PATTERN).map((part, index) => {
    // split() with one capture group alternates literal text and variable names.
    if (index % 2 === 0) return escapeHtml(part);
    if (part === "download_url") return `<a href="${safeUrl}" style="color:#6338c9">${safeUrl}</a>`;
    return escapeHtml(valueOf(part, input.vars));
  }).join("").replace(/\r?\n/g, "<br>");

  const terms = DIGITAL_TERMS[input.lang];
  const button = input.lang === "en" ? "Go to My Downloads" : "前往我的下載";
  const help = input.lang === "en" ? "Need help? Contact" : "需要協助請來信";
  const html = `<div style="background:#f4f2fc;padding:24px;font-family:Arial,'Noto Sans TC',sans-serif;color:#242038">
<div style="max-width:640px;margin:auto;background:#fff;padding:28px;border-radius:16px;line-height:1.7">
<div>${bodyHtml}</div>
<p style="margin:24px 0"><a href="${safeUrl}" style="display:inline-block;background:#6338c9;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none">${button}</a></p>
<p style="font-size:13px;color:#6b6880">${escapeHtml(terms.refund)}<br>${escapeHtml(terms.license)}<br>${help} <a href="mailto:${DIGITAL_SUPPORT_EMAIL}" style="color:#6338c9">${DIGITAL_SUPPORT_EMAIL}</a></p>
</div></div>`;
  return { subject, html, usedDefault: !hasSubject || !hasBody };
}

export function parseAttribution(input: unknown): string | null {
  if (!input || typeof input !== "object") return null;
  const out: Record<string, string> = {};
  for (const key of ["utm_source", "utm_medium", "utm_campaign", "utm_content"]) {
    const value = (input as Record<string, unknown>)[key];
    if (typeof value === "string" && value.trim()) out[key] = value.trim().slice(0, 200);
  }
  return Object.keys(out).length ? JSON.stringify(out) : null;
}

// ---------- The two products sold from /ai-employee-pack, and how the seed keeps them current ----------

export type SeedProduct = { slug: string; name: string; nameEn: string; priceUsdCents: number; priceTwd: number; sortOrder: number };

export const DIGITAL_SEED_PRODUCTS: SeedProduct[] = [
  { slug: "ai-employee-pack-basic", name: "AI Agent 員工包｜初階版", nameEn: "AI Agent Employee Pack - Basic", priceUsdCents: 2900, priceTwd: 890, sortOrder: 1 },
  { slug: "ai-employee-pack-advanced", name: "AI Agent 員工包｜進階版", nameEn: "AI Agent Employee Pack - Advanced", priceUsdCents: 6900, priceTwd: 1980, sortOrder: 2 },
];

/** What the first round's seed wrote. A value still equal to one of these was never edited by an admin. */
export const LEGACY_SEED_PRODUCTS: Record<string, { name: string; nameEn: string; priceUsdCents: number }> = {
  "ai-employee-pack-basic": { name: "Grok Bot 員工包｜初階版", nameEn: "Grok Bot Employee Pack - Basic", priceUsdCents: 2900 },
  "ai-employee-pack-advanced": { name: "Grok Bot 員工包｜進階版", nameEn: "Grok Bot Employee Pack - Advanced", priceUsdCents: 6900 },
};

/**
 * Fields of an existing seeded product to bring up to date. Only a field that still holds
 * the old seeded value is changed; anything an admin has edited is left alone. Returns an
 * empty object when there is nothing to do, so running the seed again changes nothing.
 */
export function seedProductUpdates(
  current: { slug: string; name: string; nameEn: string | null; priceUsdCents: number },
): Partial<{ name: string; nameEn: string; priceUsdCents: number }> {
  const target = DIGITAL_SEED_PRODUCTS.find(p => p.slug === current.slug);
  const legacy = LEGACY_SEED_PRODUCTS[current.slug];
  if (!target || !legacy) return {};
  const updates: Partial<{ name: string; nameEn: string; priceUsdCents: number }> = {};
  if (current.name === legacy.name && target.name !== legacy.name) updates.name = target.name;
  if (current.nameEn === legacy.nameEn && target.nameEn !== legacy.nameEn) updates.nameEn = target.nameEn;
  if (current.priceUsdCents === legacy.priceUsdCents && target.priceUsdCents !== legacy.priceUsdCents) updates.priceUsdCents = target.priceUsdCents;
  return updates;
}

/** Same rule for a mail template: subject and body are each replaced only while still the old placeholder. */
export function seedTemplateUpdates(lang: DigitalLang, current: { subject: string; body: string }): Partial<{ subject: string; body: string }> {
  const same = (a: string, b: string) => a.replace(/\r\n/g, "\n").trim() === b.trim();
  const updates: Partial<{ subject: string; body: string }> = {};
  if (same(current.subject, LEGACY_DIGITAL_EMAIL[lang].subject)) updates.subject = DEFAULT_DIGITAL_EMAIL[lang].subject;
  if (same(current.body, LEGACY_DIGITAL_EMAIL[lang].body)) updates.body = DEFAULT_DIGITAL_EMAIL[lang].body;
  return updates;
}

// ---------- Payment gateways, and the brake against real charges in development ----------

export const DIGITAL_GATEWAYS = ["airwallex", "stripe", "ecpay", "newebpay"] as const;
export type DigitalGatewayName = (typeof DIGITAL_GATEWAYS)[number];

export function isDigitalGatewayName(value: unknown): value is DigitalGatewayName {
  return value === "airwallex" || value === "stripe" || value === "ecpay" || value === "newebpay";
}

export const isDigitalLocalGateway = (value: unknown): value is "ecpay" | "newebpay" =>
  value === "ecpay" || value === "newebpay";

type Env = Record<string, string | undefined>;

/** Reads only the key's prefix. Anything that is not clearly a test key counts as live. */
export function stripeKeyMode(secretKey: string | undefined): "test" | "live" | "missing" {
  const key = (secretKey ?? "").trim();
  if (!key) return "missing";
  return /^(sk|rk)_test_/.test(key) ? "test" : "live";
}

/** Same rule as airwallexClient.ts: only AIRWALLEX_ENV=prod is the real environment. */
export function airwallexMode(env: Env): "demo" | "prod" | "missing" {
  if (!env.AIRWALLEX_CLIENT_ID || !env.AIRWALLEX_API_KEY) return "missing";
  return env.AIRWALLEX_ENV === "prod" ? "prod" : "demo";
}

/**
 * True only for the development workspace: started with NODE_ENV=development and not a
 * published deployment. This is the test index.ts already uses for development-only work.
 */
export function isDevelopmentWorkspace(env: Env): boolean {
  return env.NODE_ENV === "development" && env.REPLIT_DEPLOYMENT !== "1";
}

export type DigitalGatewayModes = {
  stripe: "test" | "live" | "missing"; airwallex: "demo" | "prod" | "missing"; environment: "development" | "production";
};

/** Safe to show to an admin and to log: never contains any part of a key. */
export function digitalGatewayModes(env: Env): DigitalGatewayModes {
  return {
    stripe: stripeKeyMode(env.STRIPE_SECRET_KEY), airwallex: airwallexMode(env),
    environment: isDevelopmentWorkspace(env) ? "development" : "production",
  };
}

/**
 * In the development workspace a gateway pointed at real money must not open a digital
 * product payment. A published deployment is never blocked.
 */
export function liveGatewayBlockedInDev(gateway: DigitalGatewayName, env: Env): boolean {
  if (!isDevelopmentWorkspace(env)) return false;
  // Local gateways are production-only in this project. Never open a real local payment in dev.
  if (isDigitalLocalGateway(gateway)) return true;
  return gateway === "stripe" ? stripeKeyMode(env.STRIPE_SECRET_KEY) === "live" : airwallexMode(env) === "prod";
}

// ---------- Finance ledger ----------

/** `purchases.plan_code` of every digital product sale, and its own project in the finance reports. */
export const DIGITAL_FINANCE_PLAN_CODE = "digital-products";
export const DIGITAL_FINANCE_PROJECT_LABEL = "數位商品／電子書";

/** A sale booked by this module. Anything else in `purchases` is not ours to change. */
export function isDigitalFinanceSale(purchase: { planCode?: string | null }): boolean {
  return purchase.planCode === DIGITAL_FINANCE_PLAN_CODE;
}

/** How the sale reads in the order centre: searchable by product, edition and our order number. */
export function financeSaleName(input: { productName: string; lang: DigitalLang; orderNo: string }): string {
  return `數位商品｜${input.productName}（${input.lang === "en" ? "英文版" : "中文版"}）${input.orderNo}`;
}

/**
 * The ledger line for one paid sale, in the shape USD course payments already use:
 * integer cents, currency "usd", status "completed", the gateway as the payment channel and
 * the same estimated fee the course flows record (Stripe 6%, Airwallex international 3.6%).
 * No invoice is asked for, and the plan code is not a selling plan, so nothing can grant a
 * course from it.
 */
export function financeSaleRow(sale: {
  userId: number; orderNo: string; productName: string; productSlug: string | null; lang: DigitalLang;
  priceUsdCents: number; priceTwd?: number | null; currency?: string; gateway: DigitalGatewayName; gatewayPaymentId: string; gatewayTradeNo?: string; paidAt: Date;
}) {
  const local = sale.currency === "TWD";
  // Shared purchases/finance uses minor units for every currency, including TWD.
  const amount = local && sale.priceTwd != null ? sale.priceTwd * 100 : local ? null : sale.priceUsdCents;
  if (!Number.isSafeInteger(amount) || amount! <= 0) throw new Error("Invalid digital sale amount");
  const feeRate = local ? 0 : sale.gateway === "stripe" ? 0.06 : 0.036;
  const channelFeeAmount = Math.round(amount! * feeRate);
  return {
    userId: sale.userId,
    productName: financeSaleName(sale),
    amount: amount!,
    currency: local ? "twd" : "usd",
    status: "completed" as const,
    paymentGateway: sale.gateway,
    paymentChannel: sale.gateway,
    channelFeeRate: local ? "待對帳" : sale.gateway === "stripe" ? "6%" : "3.6%",
    channelFeeAmount,
    invoiceRequired: false,
    taxAmount: 0,
    netAmount: amount! - channelFeeAmount,
    // The provider's own id for the payment, which is what the books are reconciled against.
    gatewayTradeNo: sale.gatewayTradeNo ?? sale.gatewayPaymentId,
    planCode: DIGITAL_FINANCE_PLAN_CODE,
    source: `digital_product:${sale.productSlug ?? "unknown"}`,
    createdAt: sale.paidAt,
    updatedAt: sale.paidAt,
  };
}

/** What the invoice button and the issuing API say for a digital product sale paid overseas. */
export const DIGITAL_NO_INVOICE_MESSAGE = "海外收款的數位商品寄 HK Invoice，不開台灣發票";

/**
 * Owner's rule (2026-12-17, replacing "digital products are not invoiced" of 2026-11-27):
 * a digital sale collected in Taiwan (TWD, by ECPay or NewebPay) gets a Taiwan invoice like
 * any other sale; one collected by Stripe or Airwallex (USD) gets the HK invoice by email
 * and is refused here. Nothing else in `purchases` is affected.
 */
export function digitalSaleInvoiceBlock(purchase: { planCode?: string | null; currency?: string | null }): string | null {
  if (!isDigitalFinanceSale(purchase)) return null;
  return (purchase.currency ?? "").toLowerCase() === "twd" ? null : DIGITAL_NO_INVOICE_MESSAGE;
}

// ---------- Importing a file that is already on the company CDN ----------

export const DIGITAL_IMPORT_HOST = "gork.b-cdn.net";
export const DIGITAL_IMPORT_MAX_REDIRECTS = 3;

/**
 * The only address the server will download from: https on the one CDN host, default port,
 * no credentials. Checked for the first request and again for every redirect.
 */
export function checkDigitalImportUrl(raw: unknown): { ok: true; url: URL } | { ok: false; message: string } {
  const refused = { ok: false as const, message: `只能匯入 https://${DIGITAL_IMPORT_HOST}/ 開頭的網址` };
  if (typeof raw !== "string" || raw.length > 2000 || /[\s\\]/.test(raw.trim())) return refused;
  // The address must be written out as https://<the host>/...; the parser's own repairs are not accepted.
  if (!raw.trim().toLowerCase().startsWith(`https://${DIGITAL_IMPORT_HOST}/`)) return refused;
  let url: URL;
  try { url = new URL(raw.trim()); } catch { return refused; }
  if (url.protocol !== "https:" || url.hostname.toLowerCase() !== DIGITAL_IMPORT_HOST) return refused;
  if (url.port || url.username || url.password) return refused;
  return { ok: true, url };
}

/** File name for an imported file: the last path segment of the address, never the query. */
export function importFileName(url: URL): string {
  const last = url.pathname.split("/").filter(Boolean).pop() ?? "";
  try { return decodeURIComponent(last); } catch { return last; }
}

/** PDF and ZIP both announce themselves in their first bytes; anything else is refused. */
export function matchesFileSignature(extension: string, head: Uint8Array): boolean {
  const starts = (bytes: number[]) => head.length >= bytes.length && bytes.every((b, i) => head[i] === b);
  if (extension === "pdf") return starts([0x25, 0x50, 0x44, 0x46]); // %PDF
  if (extension === "zip") return starts([0x50, 0x4b, 0x03, 0x04]) || starts([0x50, 0x4b, 0x05, 0x06]); // PK
  return false;
}

// ---------- Referral commission ----------

/**
 * Digital products are sold in US dollars, but the referral ledger (`referral_commissions`,
 * `users.referral_balance`, withdrawals) holds whole New Taiwan dollars only. A sale is
 * converted at this fixed rate before it is written there; it is the same number the
 * US-dollar course add-ons use in the payment handlers.
 */
export const DIGITAL_REFERRAL_USD_TWD_RATE = 32;
/** Same share as courses: 10% of the order amount. */
export const DIGITAL_REFERRAL_PERCENT = 10;
/** `referral_commissions.order_type` of these rows; `order_id` is the digital purchase id. */
export const DIGITAL_REFERRAL_ORDER_TYPE = "digital_product";

/**
 * What goes into the commission ledger for one paid order. Whole-number arithmetic only:
 * cents x 32 / 100 rounded down to a dollar, then 10% of that rounded down.
 * US$29 -> 928 / 92, US$69 -> 2208 / 220. Null when there is nothing to pay.
 */
export function digitalReferralAmounts(priceUsdCents: number, priceTwd?: number | null): { orderAmountTwd: number; commissionTwd: number } | null {
  if (priceTwd != null) {
    if (!Number.isSafeInteger(priceTwd) || priceTwd <= 0) return null;
    const commissionTwd = Math.floor(priceTwd * DIGITAL_REFERRAL_PERCENT / 100);
    return commissionTwd > 0 ? { orderAmountTwd: priceTwd, commissionTwd } : null;
  }
  if (!Number.isSafeInteger(priceUsdCents) || priceUsdCents <= 0) return null;
  const orderAmountTwd = Math.floor((priceUsdCents * DIGITAL_REFERRAL_USD_TWD_RATE) / 100);
  const commissionTwd = Math.floor((orderAmountTwd * DIGITAL_REFERRAL_PERCENT) / 100);
  return commissionTwd > 0 ? { orderAmountTwd, commissionTwd } : null;
}

/** Wording of the ledger line, in the style the US-dollar course add-ons already use. */
export function digitalReferralDescription(input: { buyerName: string; productName: string; priceUsdCents: number; priceTwd?: number | null; orderAmountTwd: number; orderNo: string }): string {
  if (input.priceTwd != null) return `${input.buyerName} 購買數位商品 ${input.productName} NT$${input.priceTwd} 佣金 ${DIGITAL_REFERRAL_PERCENT}% (${input.orderNo})`;
  const usd = input.priceUsdCents % 100 === 0 ? String(input.priceUsdCents / 100) : (input.priceUsdCents / 100).toFixed(2);
  return `${input.buyerName} 購買數位商品 ${input.productName} US$${usd} (~NT$${input.orderAmountTwd}) 佣金 ${DIGITAL_REFERRAL_PERCENT}% (${input.orderNo})`;
}

/** Codes are compared in upper case, as everywhere else. Anything that cannot be a code is dropped. */
export function normalizeReferralCode(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const code = input.trim().toUpperCase();
  return /^[A-Z0-9_-]{1,40}$/.test(code) ? code : null;
}

/** The referral code travels with the order in the same JSON text as the utm values. */
export function attributionWithReferral(attribution: string | null, referralCode: string | null): string | null {
  if (!referralCode) return attribution;
  let base: Record<string, unknown> = {};
  try {
    const parsed: unknown = attribution ? JSON.parse(attribution) : {};
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) base = parsed as Record<string, unknown>;
  } catch { /* start clean */ }
  return JSON.stringify({ ...base, referral_code: referralCode });
}

export function referralCodeFromAttribution(attribution: string | null | undefined): string | null {
  if (!attribution) return null;
  try { return normalizeReferralCode((JSON.parse(attribution) as Record<string, unknown> | null)?.referral_code); } catch { return null; }
}
