import { Router, type Request, type Response, type NextFunction, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db } from "@workspace/db";
import { emailTemplatesTable, usersTable } from "@workspace/db/schema";
import {
  WELCOME_TEMPLATE_VARIABLES,
  buildCourseListBlocks,
  renderTemplate,
  type WelcomeTemplateVars,
} from "../lib/emailTemplates";
import { sendRawEmail } from "../lib/email";

const router: IRouter = Router();

async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }
  const [u] = await db
    .select({ role: usersTable.role, email: usersTable.email })
    .from(usersTable)
    .where(eq(usersTable.id, userId))
    .limit(1);
  if (!u || u.role !== "admin") {
    res.status(403).json({ message: "沒有管理員權限" });
    return;
  }
  (req as any).adminEmail = u.email;
  next();
}

const SAMPLE_CREDENTIALS_BLOCK = `
  <div style="background: white; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px; margin: 16px 0;">
    <p style="margin: 0 0 8px; color: #6b7280; font-size: 14px;">登入 Email</p>
    <p style="margin: 0 0 16px; color: #111827; font-weight: bold;">student@example.com</p>
    <p style="margin: 0 0 8px; color: #6b7280; font-size: 14px;">初始密碼</p>
    <p style="margin: 0; color: #111827; font-weight: bold;">abc123xyz</p>
  </div>`;

const SAMPLE_FOOTER = `
  <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 28px 0;" />
  <p style="color: #9ca3af; font-size: 13px;">此信件由 AI大學|AI University 系統自動發送。</p>`;

function buildSampleVars(overrides: Partial<WelcomeTemplateVars> = {}): WelcomeTemplateVars {
  return {
    name: "王小明",
    email: "student@example.com",
    loginUrl: "https://example.com/student-portal/login",
    credentialsBlock: SAMPLE_CREDENTIALS_BLOCK,
    courseListHtml: `<ul style="margin: 8px 0 16px; padding-left: 20px; color: #111827;"><li>AI 影音實戰</li></ul>`,
    courseListText: "AI 影音實戰",
    planCode: "ai-video-single",
    planTitle: "單堂課程",
    productTitle: "AI 影音實戰",
    footer: SAMPLE_FOOTER,
    ...overrides,
  };
}

// List all templates
router.get("/admin/email-templates", requireAdmin, async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(emailTemplatesTable)
      .orderBy(emailTemplatesTable.code);
    res.json({
      templates: rows,
      variables: WELCOME_TEMPLATE_VARIABLES,
    });
  } catch (err) {
    console.error("List email templates error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

// Get one
router.get("/admin/email-templates/:code", requireAdmin, async (req, res) => {
  const code = String(req.params.code);
  try {
    const [row] = await db
      .select()
      .from(emailTemplatesTable)
      .where(eq(emailTemplatesTable.code, code))
      .limit(1);
    if (!row) {
      res.status(404).json({ message: "找不到模板" });
      return;
    }
    res.json(row);
  } catch (err) {
    console.error("Get email template error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

// Create
router.post("/admin/email-templates", requireAdmin, async (req, res) => {
  const b = req.body as Partial<{
    code: string;
    name: string;
    subject: string;
    htmlBody: string;
    description: string | null;
    isActive: boolean;
  }>;
  if (!b.code || !/^[a-z0-9-]+$/.test(b.code)) {
    res.status(400).json({ message: "模板代碼必須為小寫英數字與連字號" });
    return;
  }
  if (!b.name?.trim()) { res.status(400).json({ message: "請填寫模板名稱" }); return; }
  if (!b.subject?.trim()) { res.status(400).json({ message: "請填寫主旨" }); return; }
  if (!b.htmlBody?.trim()) { res.status(400).json({ message: "請填寫 HTML 內容" }); return; }
  try {
    const [exists] = await db
      .select({ id: emailTemplatesTable.id })
      .from(emailTemplatesTable)
      .where(eq(emailTemplatesTable.code, b.code))
      .limit(1);
    if (exists) { res.status(409).json({ message: "模板代碼已存在" }); return; }
    const [row] = await db
      .insert(emailTemplatesTable)
      .values({
        code: b.code,
        name: b.name,
        subject: b.subject,
        htmlBody: b.htmlBody,
        description: b.description ?? null,
        isActive: b.isActive !== false,
      })
      .returning();
    res.json(row);
  } catch (err) {
    console.error("Create email template error:", err);
    res.status(500).json({ message: "建立失敗" });
  }
});

// Update
router.put("/admin/email-templates/:code", requireAdmin, async (req, res) => {
  const code = String(req.params.code);
  const b = req.body as any;
  const patch: Record<string, any> = { updatedAt: new Date() };
  if (typeof b.name === "string" && b.name.trim()) patch.name = b.name;
  if (typeof b.subject === "string" && b.subject.trim()) patch.subject = b.subject;
  if (typeof b.htmlBody === "string" && b.htmlBody.trim()) patch.htmlBody = b.htmlBody;
  if (b.description !== undefined) patch.description = b.description;
  if (typeof b.isActive === "boolean") patch.isActive = b.isActive;
  try {
    const [row] = await db
      .update(emailTemplatesTable)
      .set(patch)
      .where(eq(emailTemplatesTable.code, code))
      .returning();
    if (!row) { res.status(404).json({ message: "找不到模板" }); return; }
    res.json(row);
  } catch (err) {
    console.error("Update email template error:", err);
    res.status(500).json({ message: "更新失敗" });
  }
});

// Delete
router.delete("/admin/email-templates/:code", requireAdmin, async (req, res) => {
  const code = String(req.params.code);
  try {
    await db.delete(emailTemplatesTable).where(eq(emailTemplatesTable.code, code));
    res.json({ deleted: true });
  } catch (err) {
    console.error("Delete email template error:", err);
    res.status(500).json({ message: "刪除失敗" });
  }
});

// Preview — render with sample variables
router.post("/admin/email-templates/:code/preview", requireAdmin, async (req, res) => {
  const code = String(req.params.code);
  try {
    const [row] = await db
      .select()
      .from(emailTemplatesTable)
      .where(eq(emailTemplatesTable.code, code))
      .limit(1);
    if (!row) { res.status(404).json({ message: "找不到模板" }); return; }
    const overrides = (req.body && typeof req.body === "object" ? req.body : {}) as Partial<WelcomeTemplateVars>;
    const vars = buildSampleVars(overrides);
    if (vars.courseListText && !overrides.courseListHtml) {
      const blocks = await buildCourseListBlocks(
        vars.courseListText.split(/[、,]\s*/).filter(Boolean),
      );
      if (blocks.html) {
        vars.courseListHtml = blocks.html;
      }
    }
    res.json({
      subject: renderTemplate(row.subject, vars),
      html: renderTemplate(row.htmlBody, vars),
    });
  } catch (err) {
    console.error("Preview email template error:", err);
    res.status(500).json({ message: "預覽失敗" });
  }
});

// Test send — uses caller's admin email
router.post("/admin/email-templates/:code/test", requireAdmin, async (req, res) => {
  const code = String(req.params.code);
  // Always send to the calling admin's own email to prevent open-relay abuse.
  const recipient = (req as any).adminEmail as string | undefined;
  const requestedTo = typeof req.body?.to === "string" ? req.body.to.trim().toLowerCase() : "";
  if (!recipient) {
    res.status(400).json({ message: "管理員帳號沒有 Email" });
    return;
  }
  if (requestedTo && requestedTo !== recipient.toLowerCase()) {
    res.status(403).json({ message: "測試信只能寄到管理員自己的 Email" });
    return;
  }
  try {
    const [row] = await db
      .select()
      .from(emailTemplatesTable)
      .where(eq(emailTemplatesTable.code, code))
      .limit(1);
    if (!row) { res.status(404).json({ message: "找不到模板" }); return; }
    // Look up which plan uses this template (any) so sendWelcomeEmail picks it up.
    // We can't bind to a real plan without one, so render directly here.
    const overrides = (req.body?.vars && typeof req.body.vars === "object" ? req.body.vars : {}) as Partial<WelcomeTemplateVars>;
    const vars = buildSampleVars({ ...overrides, email: recipient });
    const html = renderTemplate(row.htmlBody, vars);
    const subject = `[測試] ${renderTemplate(row.subject, vars)}`;
    const ok = await sendRawEmail({ to: recipient, subject, html });
    res.json({ sent: ok, to: recipient });
  } catch (err) {
    console.error("Test send email template error:", err);
    res.status(500).json({ message: "寄送失敗" });
  }
});

export default router;
