import { db } from "@workspace/db";
import {
  emailTemplatesTable,
  productPlansTable,
  productsTable,
  coursesTable,
  type EmailTemplate,
} from "@workspace/db/schema";
import { eq, inArray } from "drizzle-orm";

export type WelcomeTemplateVars = {
  name: string;
  email: string;
  loginUrl: string;
  credentialsBlock: string;
  courseListHtml: string;
  courseListText: string;
  planCode: string;
  planTitle: string;
  productTitle: string;
  footer: string;
};

export const WELCOME_TEMPLATE_VARIABLES: Array<{
  key: keyof WelcomeTemplateVars;
  desc: string;
}> = [
  { key: "name", desc: "學員姓名" },
  { key: "email", desc: "登入 Email" },
  { key: "loginUrl", desc: "學員後台登入連結" },
  { key: "credentialsBlock", desc: "登入帳密資訊區塊（自動依「使用者已設定密碼」/「系統發臨時密碼」切換）" },
  { key: "courseListHtml", desc: "本次開通的課程清單 HTML（ul）" },
  { key: "courseListText", desc: "本次開通的課程清單純文字（逗號分隔）" },
  { key: "planCode", desc: "方案代碼，如 ai-video-single" },
  { key: "planTitle", desc: "方案名稱" },
  { key: "productTitle", desc: "產品名稱（課程系列）" },
  { key: "footer", desc: "標準聯絡資訊與退訂頁尾" },
];

/** Variables whose values are intentional HTML and must NOT be escaped. */
const RAW_HTML_VARS = new Set([
  "credentialsBlock",
  "courseListHtml",
  "footer",
]);

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Replace {{var}} occurrences. Unknown vars become empty string.
 *  Text variables (name/email/planTitle/etc.) are HTML-escaped to prevent XSS;
 *  variables whose values are intentional HTML fragments are left raw. */
export function renderTemplate(
  html: string,
  vars: Partial<WelcomeTemplateVars>,
): string {
  return html.replace(/\{\{\s*([a-zA-Z_]\w*)\s*\}\}/g, (_, k) => {
    const v = (vars as Record<string, unknown>)[k];
    if (v == null) return "";
    const s = String(v);
    return RAW_HTML_VARS.has(k) ? s : escapeHtml(s);
  });
}

/** Load an active template directly by its code (no plan lookup).
 *  Used as a fallback when a purchase has no planCode or its plan has
 *  no welcome_email_template_code assigned — typically resolves the
 *  shared "default-welcome" template. */
export async function loadActiveTemplateByCode(
  code: string,
): Promise<EmailTemplate | null> {
  if (!code) return null;
  const [tmpl] = await db
    .select()
    .from(emailTemplatesTable)
    .where(eq(emailTemplatesTable.code, code))
    .limit(1);
  if (!tmpl || !tmpl.isActive) return null;
  return tmpl;
}

/** Look up which template (if any) is assigned to a plan code. */
export async function resolveTemplateForPlan(
  planCode: string | null | undefined,
): Promise<{
  template: EmailTemplate;
  planTitle: string;
  productTitle: string;
  grantsCourseCodes: string[];
} | null> {
  if (!planCode) return null;
  const rows = await db
    .select({
      templateCode: productPlansTable.welcomeEmailTemplateCode,
      planTitle: productPlansTable.title,
      productTitle: productsTable.title,
      grantsCourseCodes: productPlansTable.grantsCourseCodes,
    })
    .from(productPlansTable)
    .leftJoin(productsTable, eq(productPlansTable.productId, productsTable.id))
    .where(eq(productPlansTable.code, planCode))
    .limit(1);
  const row = rows[0];
  if (!row || !row.templateCode) return null;
  const [tmpl] = await db
    .select()
    .from(emailTemplatesTable)
    .where(eq(emailTemplatesTable.code, row.templateCode))
    .limit(1);
  if (!tmpl || !tmpl.isActive) return null;
  return {
    template: tmpl,
    planTitle: row.planTitle || "",
    productTitle: row.productTitle || "",
    grantsCourseCodes: Array.isArray(row.grantsCourseCodes) ? row.grantsCourseCodes : [],
  };
}

/** Build the courseListHtml/Text variables from grant slugs. */
export async function buildCourseListBlocks(
  courseSlugs: string[],
): Promise<{ html: string; text: string }> {
  if (!courseSlugs || courseSlugs.length === 0) {
    return { html: "", text: "" };
  }
  const rows = await db
    .select({ slug: coursesTable.slug, title: coursesTable.title })
    .from(coursesTable)
    .where(inArray(coursesTable.slug, courseSlugs));
  const titleBySlug = new Map(rows.map((r) => [r.slug, r.title]));
  const items = courseSlugs.map((s) => titleBySlug.get(s) || s);
  const html = `<ul style="margin: 8px 0 16px; padding-left: 20px; color: #111827;">${items
    .map((t) => `<li style="margin: 4px 0;">${t}</li>`)
    .join("")}</ul>`;
  const text = items.join("、");
  return { html, text };
}
