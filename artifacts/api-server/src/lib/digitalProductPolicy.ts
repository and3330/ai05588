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

export type DigitalEmailVars = { name: string; productName: string; downloadUrl: string; orderId: string };

/** Built-in mail used when the admin left a language's template empty. 【待老闆確認】 */
export const DEFAULT_DIGITAL_EMAIL: Record<DigitalLang, { subject: string; body: string }> = {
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

const VAR_PATTERN = /\{\{\s*(name|product_name|download_url|order_id)\s*\}\}/g;

function valueOf(key: string, vars: DigitalEmailVars): string {
  return key === "name" ? vars.name : key === "product_name" ? vars.productName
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
