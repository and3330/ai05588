import { hkInvoiceMoney, hkInvoiceNumber, type HkInvoiceCurrency, type HkInvoiceItem } from "./hkInvoiceRules";
import { Resend } from "resend";
import {
  resolveTemplateForPlan,
  loadActiveTemplateByCode,
  buildCourseListBlocks,
  renderTemplate,
  type WelcomeTemplateVars,
} from "./emailTemplates";

const DEFAULT_WELCOME_TEMPLATE_CODE = "default-welcome";

let resendClient: Resend | null = null;

function getResend(): Resend | null {
  if (!process.env.RESEND_API_KEY) {
    return null;
  }
  if (!resendClient) {
    resendClient = new Resend(process.env.RESEND_API_KEY);
  }
  return resendClient;
}

const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || "AI大學|AI University <onboarding@resend.dev>";
const ADMIN_EMAIL = "Service@cms-edu.com";
const REPLY_TO = "Service@cms-edu.com";
const UNSUBSCRIBE_URL = "https://lin.ee/xTi1XBz";

let cachedAudienceId: string | null = null;
const AUDIENCE_NAME = "AI大學|AI University";

async function getOrCreateAudienceId(): Promise<string | null> {
  const resend = getResend();
  if (!resend) return null;

  if (cachedAudienceId) return cachedAudienceId;

  try {
    const { data: audiences } = await resend.audiences.list();
    const existing = audiences?.data?.find((a: { name: string }) => a.name === AUDIENCE_NAME);
    if (existing) {
      cachedAudienceId = existing.id;
      return cachedAudienceId;
    }

    const { data: created } = await resend.audiences.create({ name: AUDIENCE_NAME });
    if (created) {
      cachedAudienceId = created.id;
      return cachedAudienceId;
    }
  } catch (err) {
    console.error("Failed to get/create Resend audience:", err);
  }
  return null;
}

export async function addContactToAudience(options: {
  email: string;
  firstName?: string;
  lastName?: string;
}): Promise<boolean> {
  const resend = getResend();
  if (!resend) {
    console.warn("RESEND_API_KEY not set — contact NOT synced:", options.email);
    return false;
  }

  const audienceId = await getOrCreateAudienceId();
  if (!audienceId) {
    console.error("No Resend audience available, cannot add contact:", options.email);
    return false;
  }

  try {
    const { error } = await resend.contacts.create({
      audienceId,
      email: options.email,
      firstName: options.firstName || "",
      lastName: options.lastName || "",
      unsubscribed: false,
    });

    if (error) {
      console.error("Resend add contact error:", error);
      return false;
    }

    console.log("Contact added to Resend audience:", options.email);
    return true;
  } catch (err) {
    console.error("Failed to add contact to Resend:", err);
    return false;
  }
}

export async function sendRawEmail(options: {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
}): Promise<boolean> {
  // Explicit test/custom-send endpoints retain synchronous provider validation.
  return sendDirectEmail(options);
}

/** Durable custom transactional mail. Explicit template-test endpoints use sendRawEmail instead. */
export async function queueRawEmail(options: {
  to: string; subject: string; html: string; replyTo?: string;
}): Promise<boolean> {
  return sendEmail(options);
}

async function sendEmail(options: {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
}): Promise<boolean> {
  // Normal transactional templates are durable. True means queued, not delivered.
  try {
    const { db } = await import("@workspace/db");
    const { enqueueNotification } = await import("./notificationOutbox");
    const { randomUUID } = await import("node:crypto");
    await db.transaction(tx => enqueueNotification(tx, {
      eventKey: `transactional:${randomUUID()}`, kind: "transactional",
      payload: { ...options, from: FROM_EMAIL, replyTo: options.replyTo || REPLY_TO,
        headers: { "List-Unsubscribe": `<${UNSUBSCRIBE_URL}>`, "X-Mailer": "Nocoding-AI-University" } },
    }));
    return true;
  } catch (error) {
    // Do not log SQL, message bodies, recipients or encrypted credentials.
    console.error("Transactional email could not be queued", error instanceof Error ? error.name : "UnknownError");
    return false;
  }
}

async function sendDirectEmail(options: {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
}): Promise<boolean> {
  const resend = getResend();

  if (!resend) {
    console.warn("RESEND_API_KEY not set — email NOT sent to", options.to);
    return false;
  }

  try {
    const { error } = await resend.emails.send({
      from: FROM_EMAIL,
      to: options.to,
      subject: options.subject,
      replyTo: options.replyTo || REPLY_TO,
      html: options.html,
      headers: {
        "List-Unsubscribe": `<${UNSUBSCRIBE_URL}>`,
        "X-Mailer": "Nocoding-AI-University",
      },
    });

    if (error) {
      console.error("Resend error:", error);
      return false;
    }

    console.log("Email sent via Resend to:", options.to);
    return true;
  } catch (err) {
    console.error("Failed to send email via Resend:", err);
    return false;
  }
}

function en(text: string): string {
  return `<p style="color: #9ca3af; font-size: 13px; margin: 0 0 16px; line-height: 1.6;">${text}</p>`;
}

function enSmall(text: string): string {
  return `<span style="color: #9ca3af; font-size: 12px;">${text}</span>`;
}

const FOOTER_BILINGUAL = `
          <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 28px 0;" />
          <p style="color: #9ca3af; font-size: 13px;">
            此信件由 AI大學|AI University 系統自動發送。<br/>
            <span style="font-size: 12px;">This email was sent automatically by AI大學|AI University.</span><br/><br/>
            如需聯繫我們：LINE <a href="https://lin.ee/xTi1XBz" style="color: #7c3aed;">加入官方LINE</a> 或 WhatsApp <a href="https://wa.me/85251648207" style="color: #7c3aed;">點此聯繫</a><br/>
            <span style="font-size: 12px;">Contact us: <a href="https://lin.ee/xTi1XBz" style="color: #7c3aed;">LINE</a> or <a href="https://wa.me/85251648207" style="color: #7c3aed;">WhatsApp</a></span><br/><br/>
            如不想再收到通知，請透過 <a href="${UNSUBSCRIBE_URL}" style="color: #7c3aed;">LINE</a> 告知我們。<br/>
            <span style="font-size: 12px;">To unsubscribe, please let us know via <a href="${UNSUBSCRIBE_URL}" style="color: #7c3aed;">LINE</a>.</span>
          </p>
`;

export type WelcomeEmailOptions = {
  to: string;
  name: string;
  loginUrl: string;
  password?: string;
  userSetPassword?: boolean;
  planCode?: string | null;
  courseSlugs?: string[];
};

export async function sendWelcomeEmail(options: WelcomeEmailOptions): Promise<boolean> {
  const mail = await buildWelcomeEmail(options);
  const ok = await sendEmail({ to: options.to, subject: mail.subject, html: mail.html });
  if (ok) console.log(`Welcome email sent (template=${mail.templateCode ?? "legacy"}, plan=${options.planCode ?? "none"}) to:`, options.to);
  return ok;
}

/** Renders the welcome letter: the plan's template, else "default-welcome", else the built-in letter. */
export async function buildWelcomeEmail(options: WelcomeEmailOptions): Promise<{ subject: string; html: string; templateCode: string | null }> {
  const credentialsBlock = options.userSetPassword
    ? `
            <div style="background: white; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px; margin: 16px 0;">
              <p style="margin: 0 0 8px; color: #6b7280; font-size: 14px;">登入 Email ${enSmall("Login Email")}</p>
              <p style="margin: 0 0 16px; color: #111827; font-weight: bold;">${options.to}</p>
              <p style="margin: 0 0 8px; color: #6b7280; font-size: 14px;">登入密碼 ${enSmall("Password")}</p>
              <p style="margin: 0; color: #111827; font-weight: bold;">你在購買時設定的密碼 ${enSmall("The password you set during purchase")}</p>
            </div>
    `
    : options.password
    ? `
            <div style="background: white; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px; margin: 16px 0;">
              <p style="margin: 0 0 8px; color: #6b7280; font-size: 14px;">登入 Email ${enSmall("Login Email")}</p>
              <p style="margin: 0 0 16px; color: #111827; font-weight: bold;">${options.to}</p>
              <p style="margin: 0 0 8px; color: #6b7280; font-size: 14px;">初始密碼 ${enSmall("Initial Password")}</p>
              <p style="margin: 0; color: #111827; font-weight: bold;">${options.password}</p>
            </div>
            <p style="color: #ef4444; font-size: 13px; margin: 12px 0;">
              請登入後立即修改密碼，確保帳號安全。<br/>
              ${enSmall("Please change your password immediately after logging in.")}
            </p>
    `
    : `
            <div style="background: white; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px; margin: 16px 0;">
              <p style="margin: 0 0 8px; color: #6b7280; font-size: 14px;">登入 Email ${enSmall("Login Email")}</p>
              <p style="margin: 0; color: #111827; font-weight: bold;">${options.to}</p>
            </div>
    `;

  // ── Template-driven path ──────────────────────────────────────────────
  // Preferred: render the template assigned to this plan. If the purchase
  // has no planCode, or its plan has no template assigned, fall back to the
  // shared "default-welcome" template so admin edits in 歡迎信模板管理
  // always take effect. Only if that also fails do we drop to the legacy
  // hardcoded HTML further below.
  try {
    let templateHtml: string | null = null;
    let templateSubject: string | null = null;
    let templateCode: string | null = null;
    let planTitle = "";
    let productTitle = "";
    let courseSlugsForTemplate: string[] = options.courseSlugs ?? [];

    if (options.planCode) {
      const resolved = await resolveTemplateForPlan(options.planCode);
      if (resolved) {
        templateHtml = resolved.template.htmlBody;
        templateSubject = resolved.template.subject;
        templateCode = resolved.template.code;
        planTitle = resolved.planTitle;
        productTitle = resolved.productTitle;
        if (!courseSlugsForTemplate.length) {
          courseSlugsForTemplate = resolved.grantsCourseCodes;
        }
      }
    }

    if (!templateHtml) {
      const fallback = await loadActiveTemplateByCode(DEFAULT_WELCOME_TEMPLATE_CODE);
      if (fallback) {
        templateHtml = fallback.htmlBody;
        templateSubject = fallback.subject;
        templateCode = fallback.code;
      }
    }

    if (templateHtml && templateSubject) {
      const courseBlocks = await buildCourseListBlocks(courseSlugsForTemplate);
      const vars: WelcomeTemplateVars = {
        name: options.name,
        email: options.to,
        loginUrl: options.loginUrl,
        credentialsBlock,
        courseListHtml: courseBlocks.html,
        courseListText: courseBlocks.text,
        planCode: options.planCode ?? "",
        planTitle,
        productTitle,
        footer: FOOTER_BILINGUAL,
      };
      const renderedHtml = renderTemplate(templateHtml, vars);
      const renderedSubject = renderTemplate(templateSubject, vars);
      return { subject: renderedSubject, html: renderedHtml, templateCode };
    }
  } catch (err) {
    console.error(
      `Welcome template render failed (plan=${options.planCode ?? "none"}), falling back to legacy hardcoded HTML:`,
      err,
    );
  }

  const htmlBody = `
        <div style="font-family: 'Microsoft JhengHei', 'PingFang TC', sans-serif; max-width: 600px; margin: 0 auto; padding: 40px 20px; color: #374151; line-height: 2;">

          <p style="font-size: 16px;">嗨 ${options.name}，</p>
          ${en(`Hi ${options.name},`)}

          <p>感謝你的信任，歡迎加入「AI創業家」課程！</p>
          ${en("Thank you for your trust. Welcome to the \"AI Entrepreneur\" course!")}

          <p>你今天做了一個很重要的決定。</p>
          ${en("You made a very important decision today.")}

          <p>不是因為你買了一堂課，</p>
          <p>而是因為你選擇了開始行動。</p>
          ${en("Not because you bought a course, but because you chose to take action.")}

          <p>在AI時代，開始永遠比完美更重要。</p>
          ${en("In the AI era, starting is always more important than perfection.")}

          <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 28px 0;" />

          <div style="background: #f0f4ff; border: 2px solid #c7d2fe; border-radius: 12px; padding: 20px; margin: 0 0 28px;">
            <p style="margin: 0 0 8px; font-weight: bold; color: #4338ca; font-size: 16px;">📖 請大家先看這篇文章：</p>
            ${en("Please read this article first:")}
            <p style="margin: 0;">
              <a href="https://noncodingai.com/articles/use" style="color: #7c3aed; font-weight: bold; text-decoration: underline; font-size: 15px;">學員後台使用方式與開通</a><br/>
              ${enSmall("Student Portal Guide & Activation")}
            </p>
          </div>

          <h3 style="color: #111827; font-size: 17px; margin: 0 0 4px;">第一件事：註冊 Replit 帳號</h3>
          <p style="color: #9ca3af; font-size: 13px; margin: 0 0 16px;">Step 1: Register a Replit Account</p>

          <p>Replit 是我們課程中會用到的重要開發平台，</p>
          <p>讓你不用寫程式就能打造自己的網站和工具。</p>
          ${en("Replit is an essential platform used in our course — it lets you build websites and tools without coding.")}

          <p>請先透過以下連結註冊一個免費帳號：</p>
          ${en("Please register a free account through the link below:")}

          <p>
            <a href="https://replit.com/refer/coolmagicshow" style="color: #7c3aed; font-weight: bold; text-decoration: underline;">https://replit.com/refer/coolmagicshow</a>
          </p>

          <p>註冊好之後，後面的課程你會用到它來建站。</p>
          ${en("Once registered, you'll use it to build your websites throughout the course.")}

          <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 28px 0;" />

          <h3 style="color: #111827; font-size: 17px; margin: 0 0 4px;">第二件事：下載 Typeless</h3>
          <p style="color: #9ca3af; font-size: 13px; margin: 0 0 16px;">Step 2: Download Typeless</p>

          <p>Typeless 是這套課程最重要的工具之一。</p>
          <p>它可以讓你按一個鍵就開始講話，</p>
          <p>AI幫你把話整理成重點、文案、指令，</p>
          <p>完全不用打字。</p>
          ${en("Typeless is one of the most important tools in this course. Just press a key and start speaking — AI organizes your words into key points, copy, and instructions. No typing needed.")}

          <p>如果還沒下載，現在就去裝好它：</p>
          ${en("If you haven't downloaded it yet, install it now:")}

          <p>
            <a href="https://www.typeless.com/?via=anting" style="color: #7c3aed; font-weight: bold; text-decoration: underline;">https://www.typeless.com/?via=anting</a>
          </p>

          <p>裝好之後，你會發現學習速度快了兩倍。</p>
          ${en("Once installed, you'll find your learning speed doubles.")}

          <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 28px 0;" />

          <h3 style="color: #111827; font-size: 17px; margin: 0 0 4px;">第三件事：加入學員社群</h3>
          <p style="color: #9ca3af; font-size: 13px; margin: 0 0 16px;">Step 3: Join the Student Community</p>

          <p>學習路上，有人一起走會更快。</p>
          <p>加入我們的學員社群，和其他同學交流、互相幫助：</p>
          ${en("Learning is faster with company. Join our student community to connect and help each other:")}

          <p>
            <a href="https://line.me/ti/g2/KLulAHwWZf5K35G9NQEpmumr2tdUvL47VcWbhw?utm_source=invitation&utm_medium=link_copy&utm_campaign=default" style="color: #7c3aed; font-weight: bold; text-decoration: underline;">加入 LINE 社群 / Join LINE Group</a>
          </p>

          <p>
            <a href="https://chat.whatsapp.com/Hpgyal1696G9mMUXuaBZRR" style="color: #7c3aed; font-weight: bold; text-decoration: underline;">加入 WhatsApp 社群 / Join WhatsApp Group</a>
          </p>

          <p>有任何問題都可以在社群裡面問，我會親自回覆。</p>
          ${en("Feel free to ask any questions in the community — I'll personally reply.")}

          <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 28px 0;" />

          <h3 style="color: #111827; font-size: 17px; margin: 0 0 4px;">進入你的學員後台</h3>
          <p style="color: #9ca3af; font-size: 13px; margin: 0 0 16px;">Access Your Student Portal</p>

          <p>完成以上三步後，點擊下方連結，</p>
          <p>登入你的專屬學員後台，開始學習：</p>
          ${en("After completing the steps above, click the link below to log in to your student portal and start learning:")}

          ${credentialsBlock}

          <p>
            <a href="${options.loginUrl}" style="color: #7c3aed; font-weight: bold; text-decoration: underline;">${options.loginUrl}</a>
          </p>

          <p>進去之後，從第一單元開始，</p>
          <p>跟著每一堂課的作業做，</p>
          <p>你會發現每一堂結束都有一個具體的成果。</p>
          ${en("Start from Lesson 1 and follow the assignments for each lesson. You'll have a concrete result at the end of every class.")}

          <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 28px 0;" />

          <p>最後我想跟你說一件事：</p>
          ${en("One last thing I want to tell you:")}

          <p>我從20歲開始創業，</p>
          <p>失敗過，賠過幾千萬，</p>
          <p>也重新站起來了。</p>
          ${en("I started my business at 20, failed, lost tens of millions, and got back up again.")}

          <p>我把這一路走來最精華的東西，</p>
          <p>全部放進這17堂課裡。</p>
          ${en("I've put the best of everything I've learned along the way into these 17 lessons.")}

          <p>你不是一個人在走這條路。</p>
          <p>有問題，找我。</p>
          <p>我們課堂上見！</p>
          ${en("You're not walking this path alone. If you have questions, reach out to me. See you in class!")}

          <p style="margin-top: 28px;">
            小安 鄭安廷 / Andy Cheng<br/>
            ICTA 國際兒童才藝協會<br/>
            AI創業家課程 創辦人 / Founder, AI Entrepreneur Course
          </p>

          ${FOOTER_BILINGUAL}

        </div>
  `;

  return {
    subject: "歡迎加入 AI大學|AI University — 你的課程已開通 | Welcome — Your Course Is Now Active",
    html: htmlBody,
    templateCode: null,
  };
}

export async function sendAdminPurchaseNotification(options: {
  customerName: string;
  customerEmail: string;
  amount: number;
  currency: string;
  plan: string;
  sessionId: string;
}): Promise<boolean> {
  const formattedAmount = options.currency.toUpperCase() === "TWD"
    ? `NT$ ${(options.amount / 100).toLocaleString()}`
    : `${options.currency.toUpperCase()} ${(options.amount / 100).toFixed(2)}`;

  const now = new Date().toLocaleString("zh-TW", { timeZone: "Asia/Taipei" });

  const htmlBody = `
        <div style="font-family: 'Microsoft JhengHei', 'PingFang TC', sans-serif; max-width: 600px; margin: 0 auto; padding: 40px 20px;">
          <div style="text-align: center; margin-bottom: 24px;">
            <h1 style="color: #7c3aed; font-size: 22px; margin: 0;">AI大學|AI University</h1>
            <p style="color: #6b7280; font-size: 14px; margin-top: 8px;">新學員購買通知</p>
          </div>

          <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 12px; padding: 24px; margin-bottom: 24px;">
            <h2 style="color: #16a34a; font-size: 18px; margin: 0 0 16px;">有新學員完成購買</h2>
            <table style="width: 100%; border-collapse: collapse;">
              <tr>
                <td style="padding: 8px 0; color: #6b7280; font-size: 14px; width: 100px;">姓名</td>
                <td style="padding: 8px 0; color: #111827; font-weight: bold;">${options.customerName}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #6b7280; font-size: 14px;">Email</td>
                <td style="padding: 8px 0; color: #111827; font-weight: bold;">${options.customerEmail}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #6b7280; font-size: 14px;">金額</td>
                <td style="padding: 8px 0; color: #111827; font-weight: bold;">${formattedAmount}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #6b7280; font-size: 14px;">方案</td>
                <td style="padding: 8px 0; color: #111827; font-weight: bold;">${options.plan === "seminar" ? "說明會限定優惠" : "直接購買"}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #6b7280; font-size: 14px;">時間</td>
                <td style="padding: 8px 0; color: #111827;">${now}</td>
              </tr>
            </table>
          </div>

          <div style="text-align: center; color: #9ca3af; font-size: 12px;">
            <p>此為系統自動通知，來自 AI大學|AI University</p>
          </div>
        </div>
  `;

  const result = await sendEmail({
    to: ADMIN_EMAIL,
    subject: `新學員購買通知 — ${options.customerName}`,
    html: htmlBody,
  });

  if (result) {
    console.log("Admin purchase notification sent for:", options.customerEmail);
  }
  return result;
}

export async function sendAdminRegistrationNotification(options: {
  name: string;
  email: string;
  source?: string;
}): Promise<boolean> {
  const now = new Date().toLocaleString("zh-TW", { timeZone: "Asia/Taipei" });

  const htmlBody = `
        <div style="font-family: 'Microsoft JhengHei', 'PingFang TC', sans-serif; max-width: 600px; margin: 0 auto; padding: 40px 20px;">
          <div style="text-align: center; margin-bottom: 24px;">
            <h1 style="color: #7c3aed; font-size: 22px; margin: 0;">AI大學|AI University</h1>
            <p style="color: #6b7280; font-size: 14px; margin-top: 8px;">新說明會報名通知</p>
          </div>

          <div style="background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 12px; padding: 24px; margin-bottom: 24px;">
            <h2 style="color: #2563eb; font-size: 18px; margin: 0 0 16px;">有人報名了說明會</h2>
            <table style="width: 100%; border-collapse: collapse;">
              <tr>
                <td style="padding: 8px 0; color: #6b7280; font-size: 14px; width: 100px;">姓名</td>
                <td style="padding: 8px 0; color: #111827; font-weight: bold;">${options.name}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #6b7280; font-size: 14px;">Email</td>
                <td style="padding: 8px 0; color: #111827; font-weight: bold;">${options.email}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #6b7280; font-size: 14px;">來源</td>
                <td style="padding: 8px 0; color: #111827;">${options.source || "線上說明會"}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #6b7280; font-size: 14px;">時間</td>
                <td style="padding: 8px 0; color: #111827;">${now}</td>
              </tr>
            </table>
          </div>

          <div style="text-align: center; color: #9ca3af; font-size: 12px;">
            <p>此為系統自動通知，來自 AI大學|AI University</p>
          </div>
        </div>
  `;

  const result = await sendEmail({
    to: ADMIN_EMAIL,
    subject: `新說明會報名通知 — ${options.name}`,
    html: htmlBody,
  });

  if (result) {
    console.log("Admin registration notification sent for:", options.email);
  }
  return result;
}

export async function sendAgreementConfirmationEmail(options: {
  to: string;
  name: string;
  contractVersion: string;
  agreedAt: string;
  productName: string;
  amount: string;
  loginUrl: string;
}): Promise<boolean> {
  const htmlBody = `
        <div style="font-family: 'Microsoft JhengHei', 'PingFang TC', sans-serif; max-width: 600px; margin: 0 auto; padding: 40px 20px; color: #374151; line-height: 1.8;">

          <div style="text-align: center; margin-bottom: 32px;">
            <h1 style="color: #7c3aed; font-size: 22px; margin: 0;">AI大學|AI University</h1>
            <p style="color: #6b7280; font-size: 14px; margin-top: 8px;">購課合約確認通知 / Course Agreement Confirmation</p>
          </div>

          <p style="font-size: 16px;">嗨 ${options.name}，</p>
          ${en(`Hi ${options.name},`)}

          <p>您的帳號已正式開通！以下是您的購課合約記錄，請妥善保存。</p>
          ${en("Your account has been activated! Below is your course agreement record — please keep it for your reference.")}

          <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 24px; margin: 24px 0;">
            <h3 style="color: #111827; font-size: 16px; margin: 0 0 16px; border-bottom: 1px solid #e2e8f0; padding-bottom: 12px;">合約摘要 / Agreement Summary</h3>
            <table style="width: 100%; border-collapse: collapse;">
              <tr>
                <td style="padding: 8px 0; color: #6b7280; font-size: 14px; width: 120px;">合約版本 ${enSmall("Version")}</td>
                <td style="padding: 8px 0; color: #111827; font-weight: bold;">${options.contractVersion}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #6b7280; font-size: 14px;">課程名稱 ${enSmall("Course")}</td>
                <td style="padding: 8px 0; color: #111827; font-weight: bold;">${options.productName}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #6b7280; font-size: 14px;">購買金額 ${enSmall("Amount")}</td>
                <td style="padding: 8px 0; color: #111827; font-weight: bold;">${options.amount}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #6b7280; font-size: 14px;">同意時間 ${enSmall("Agreed At")}</td>
                <td style="padding: 8px 0; color: #111827;">${options.agreedAt}</td>
              </tr>
            </table>
          </div>

          <div style="background: #faf5ff; border: 1px solid #e9d5ff; border-radius: 12px; padding: 24px; margin: 24px 0;">
            <h3 style="color: #7c3aed; font-size: 16px; margin: 0 0 12px;">合約重點條款 / Key Terms</h3>
            <ul style="padding-left: 20px; margin: 0; font-size: 14px; color: #374151;">
              <li style="margin-bottom: 8px;"><strong>甲方 Party A：</strong>KIDVEST ACADEMY LIMITED 越富教育科技事業有限公司（香港）</li>
              <li style="margin-bottom: 8px;"><strong>台灣代理 TW Agent：</strong>育邦文化教育科技股份有限公司</li>
              <li style="margin-bottom: 8px;"><strong>退費 Refund：</strong>契約訂立後 7 天內，僅完成第一堂課且未開啟諮詢服務者可申請全額退費 / Full refund within 7 days if only Lesson 1 accessed and no consultation used</li>
              <li style="margin-bottom: 8px;"><strong>著作權 Copyright：</strong>教材受香港《版權條例》及國際著作權法保護，不得重製或分享 / Materials protected under HK Copyright Ordinance; no reproduction or sharing</li>
              <li style="margin-bottom: 8px;"><strong>管轄法院 Jurisdiction：</strong>香港特別行政區法院（主要）；臺灣臺北地方法院（台灣代理事務）/ HKSAR courts (primary); Taipei District Court (TW agent matters)</li>
            </ul>
          </div>

          <p>完整合約內容可於購課頁面查閱，或登入學員後台查看。</p>
          ${en("The full agreement is available on the checkout page or in your student portal.")}

          <div style="text-align: center; margin: 32px 0;">
            <a href="${options.loginUrl}" style="display: inline-block; background: #7c3aed; color: white; padding: 14px 32px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 15px;">登入學員後台 / Login to Portal</a>
          </div>

          ${FOOTER_BILINGUAL}

        </div>
  `;

  const result = await sendEmail({
    to: options.to,
    subject: "購課合約確認 — 您的帳號已開通 | Agreement Confirmation — Account Activated",
    html: htmlBody,
  });

  if (result) {
    console.log("Agreement confirmation email sent to:", options.to);
  }
  return result;
}

export async function sendRegistrationThankYouEmail(options: {
  to: string;
  name: string;
  sessionLink: string;
}): Promise<boolean> {
  // A verified viewing link is required; never substitute a registration URL.
  if (!options.sessionLink) return false;
  const seminarLink = options.sessionLink;

  const htmlBody = `
        <div style="font-family: 'Microsoft JhengHei', 'PingFang TC', sans-serif; max-width: 600px; margin: 0 auto; padding: 40px 20px; color: #374151; line-height: 2;">

          <p style="font-size: 16px;">嗨 ${options.name}，</p>
          ${en(`Hi ${options.name},`)}

          <p>非常感謝你報名「AI 創業家」線上說明會！🎉</p>
          ${en("Thank you so much for registering for the \"AI Entrepreneur\" online webinar! 🎉")}

          <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 28px 0;" />

          <h3 style="color: #111827; font-size: 17px; margin: 0 0 4px;">你的說明會連結 👇</h3>
          <p style="color: #9ca3af; font-size: 13px; margin: 0 0 16px;">Your Webinar Link 👇</p>

          <p>請點擊下方按鈕，在你報名的時間準時進入說明會：</p>
          ${en("Click the button below to join the webinar at your scheduled time:")}

          <div style="text-align: center; margin: 24px 0;">
            <a href="${seminarLink}" style="display: inline-block; background: linear-gradient(135deg, #7c3aed, #2563eb); color: white; padding: 16px 40px; border-radius: 12px; text-decoration: none; font-weight: bold; font-size: 16px;">立即進入說明會 / Join Webinar</a>
          </div>

          <p style="color: #6b7280; font-size: 13px; text-align: center;">如果按鈕無法點擊，請複製以下連結到瀏覽器：<br/><span style="font-size: 12px;">If the button doesn't work, copy this link into your browser:</span><br/><a href="${seminarLink}" style="color: #7c3aed; word-break: break-all;">${seminarLink}</a></p>

          <div style="background: #fffbeb; border: 1px solid #fcd34d; border-radius: 8px; padding: 16px; margin: 24px 0;">
            <p style="margin: 0; font-size: 14px; color: #92400e;">
              <strong>重要提醒：</strong>如果你錯過了這場說明會，可以用同一個連結重新選擇其他場次。<br/>
              <span style="font-size: 12px; color: #a16207;"><strong>Reminder:</strong> If you miss this session, you can use the same link to select another time.</span>
            </p>
          </div>

          <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 28px 0;" />

          <h3 style="color: #111827; font-size: 17px; margin: 0 0 4px;">為什麼現在是最好的時機？</h3>
          <p style="color: #9ca3af; font-size: 13px; margin: 0 0 16px;">Why Is Now the Best Time?</p>

          <p>AI 正在改變每一個行業的遊戲規則。</p>
          ${en("AI is changing the rules of every industry.")}

          <p>過去，你需要一整個團隊才能建立一套線上事業——工程師、設計師、行銷人員、客服人員。</p>
          ${en("In the past, you needed an entire team to build an online business — engineers, designers, marketers, customer service.")}

          <p>但現在，AI 讓<strong>一個人就能做到整個團隊的事</strong>。</p>
          ${en("But now, AI enables <strong>one person to do the work of an entire team</strong>.")}

          <p>建網站、做行銷、收款、客服——全部可以自動化。</p>
          ${en("Building websites, marketing, payments, customer service — all can be automated.")}

          <p>你需要的，只是一套正確的系統，和一個願意帶你走的人。</p>
          ${en("All you need is the right system and someone willing to guide you.")}

          <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 28px 0;" />

          <h3 style="color: #111827; font-size: 17px; margin: 0 0 4px;">說明會你會學到什麼？</h3>
          <p style="color: #9ca3af; font-size: 13px; margin: 0 0 16px;">What Will You Learn in the Webinar?</p>

          <p>- AI 創業家的完整架構是什麼</p>
          ${en("- The complete framework of AI Entrepreneur system")}

          <p>- 不會寫程式的人，怎麼用 AI 建立自動賺錢系統</p>
          ${en("- How non-coders can use AI to build automated income systems")}

          <p>- 17 堂課的學習路徑，每一堂結束都有具體成果</p>
          ${en("- A 17-lesson learning path with concrete results after each class")}

          <p>- 真實學員案例分享</p>
          ${en("- Real student case studies")}

          <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 28px 0;" />

          <h3 style="color: #111827; font-size: 17px; margin: 0 0 4px;">等待說明會的期間，先裝好這個工具！</h3>
          <p style="color: #9ca3af; font-size: 13px; margin: 0 0 16px;">While Waiting, Install This Tool!</p>

          <p><strong>Typeless Pro</strong> — 不用打字，用語音直接輸入。不管你要用 AI 還是日常打字，都不用再手打了。</p>
          ${en("<strong>Typeless Pro</strong> — No typing needed. Use voice input for everything — AI or daily tasks.")}

          <p>
            <a href="https://www.typeless.com/?via=anting" style="color: #7c3aed; font-weight: bold; text-decoration: underline;">免費下載 Typeless Pro / Download Typeless Pro Free →</a>
          </p>

          <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 28px 0;" />

          <p>在 AI 時代，最大的風險不是失敗，</p>
          <p>而是<strong>什麼都沒做</strong>。</p>
          ${en("In the AI era, the biggest risk is not failure — it's <strong>doing nothing</strong>.")}

          <p>我們說明會見！</p>
          ${en("See you at the webinar!")}

          <p style="margin-top: 28px;">
            小安 鄭安廷 / Andy Cheng<br/>
            ICTA 國際兒童才藝協會<br/>
            AI創業家課程 創辦人 / Founder, AI Entrepreneur Course
          </p>

          ${FOOTER_BILINGUAL}

        </div>
  `;

  const result = await sendEmail({
    to: options.to,
    subject: "感謝你報名 AI 創業家說明會 | Thank You for Registering for Our Webinar",
    html: htmlBody,
  });

  if (result) {
    console.log("Registration thank you email sent to:", options.to);
  }
  return result;
}

export async function sendPasswordResetEmail(options: {
  to: string;
  name: string;
  resetUrl: string;
}): Promise<boolean> {
  const htmlBody = `
        <div style="font-family: 'Microsoft JhengHei', 'PingFang TC', sans-serif; max-width: 600px; margin: 0 auto; padding: 40px 20px; color: #374151; line-height: 1.8;">

          <div style="text-align: center; margin-bottom: 32px;">
            <h1 style="color: #7c3aed; font-size: 22px; margin: 0;">AI大學|AI University</h1>
            <p style="color: #6b7280; font-size: 14px; margin-top: 8px;">密碼重設通知 / Password Reset</p>
          </div>

          <p style="font-size: 16px;">嗨 ${options.name}，</p>
          ${en(`Hi ${options.name},`)}

          <p>我們收到了您的密碼重設請求。請點擊下方按鈕設定新密碼：</p>
          ${en("We received your password reset request. Click the button below to set a new password:")}

          <div style="text-align: center; margin: 32px 0;">
            <a href="${options.resetUrl}" style="display: inline-block; background: #7c3aed; color: white; padding: 14px 40px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 15px;">重設密碼 / Reset Password</a>
          </div>

          <p style="color: #6b7280; font-size: 13px;">如果按鈕無法點擊，請複製以下連結到瀏覽器：<br/><span style="font-size: 12px;">If the button doesn't work, copy this link into your browser:</span></p>
          <p style="word-break: break-all; font-size: 13px;">
            <a href="${options.resetUrl}" style="color: #7c3aed;">${options.resetUrl}</a>
          </p>

          <div style="background: #fef3c7; border: 1px solid #fcd34d; border-radius: 8px; padding: 16px; margin: 24px 0;">
            <p style="margin: 0; font-size: 14px; color: #92400e;">
              此連結將於 <strong>1 小時</strong>後失效。如果您沒有請求重設密碼，請忽略此信件。<br/>
              <span style="font-size: 12px; color: #a16207;">This link expires in <strong>1 hour</strong>. If you didn't request a password reset, please ignore this email.</span>
            </p>
          </div>

          ${FOOTER_BILINGUAL}

        </div>
  `;

  // Reset links expire quickly: retain the existing synchronous delivery path.
  const result = await sendDirectEmail({
    to: options.to,
    subject: "AI大學|AI University — 密碼重設 | Password Reset",
    html: htmlBody,
  });

  if (result) {
    console.log("Password reset email sent to:", options.to);
  }
  return result;
}

export async function sendPendingPaymentReminderEmail(options: {
  to: string;
  name: string;
  orderNumber: string;
  amount: string;
  checkoutUrl?: string;
}): Promise<boolean> {
  const ctaBlock = options.checkoutUrl
    ? `
          <div style="text-align: center; margin: 28px 0;">
            <a href="${options.checkoutUrl}" style="display: inline-block; background: linear-gradient(135deg, #7c3aed, #2563eb); color: white; padding: 16px 40px; border-radius: 12px; text-decoration: none; font-weight: bold; font-size: 16px;">立即完成付款 / Complete Payment Now</a>
          </div>
    `
    : "";

  const htmlBody = `
        <div style="font-family: 'Microsoft JhengHei', 'PingFang TC', sans-serif; max-width: 600px; margin: 0 auto; padding: 40px 20px; color: #374151; line-height: 2;">

          <p style="font-size: 16px;">嗨 ${options.name}，</p>
          ${en(`Hi ${options.name},`)}

          <p>我是小安。</p>
          ${en("This is Andy.")}

          <p>前幾天注意到你開始了「AI創業家」的報名流程，</p>
          <p>但好像還沒完成最後一步。</p>
          ${en("I noticed you started the registration process for \"AI Entrepreneur\" a few days ago, but it seems like you haven't completed the final step.")}

          <p>不知道是不是遇到了什麼問題？</p>
          ${en("Did you run into any issues?")}

          <p>如果在付款過程中有任何疑問，或是對課程內容還有不確定的地方，</p>
          <p>都歡迎直接跟我說，我很樂意幫你解答。</p>
          ${en("If you have any questions about the payment process or course content, feel free to reach out — I'm happy to help.")}

          ${ctaBlock}

          <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 28px 0;" />

          <h3 style="color: #111827; font-size: 17px; margin: 0 0 4px;">為什麼這麼多人選擇現在開始？</h3>
          <p style="color: #9ca3af; font-size: 13px; margin: 0 0 16px;">Why Are So Many People Starting Now?</p>

          <p>AI 的發展速度比所有人預期的都快。</p>
          ${en("AI is advancing faster than anyone expected.")}

          <p>六個月前還需要工程師才能做的事，現在一個人就能完成。</p>
          ${en("Things that required engineers just six months ago can now be done by one person.")}

          <p>建網站、寫文案、做客服、管理訂單——</p>
          <p>這些過去需要一整個團隊的工作，<strong>AI 已經可以幫你自動化</strong>。</p>
          ${en("Building websites, writing copy, customer service, managing orders — work that used to require a whole team <strong>can now be automated with AI</strong>.")}

          <p>但工具再強，如果沒有人帶你用正確的方式組合起來，</p>
          <p>你可能花了很多時間，卻還是在原地打轉。</p>
          ${en("But even the best tools won't help if no one shows you the right way to combine them. You might spend a lot of time and still be going in circles.")}

          <p>這就是這門課存在的原因——</p>
          <p>幫你用<strong>最短的時間，建立一套真正能運作的系統</strong>。</p>
          ${en("That's why this course exists — to help you <strong>build a real working system in the shortest time possible</strong>.")}

          <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 28px 0;" />

          <p>如果你有任何問題，隨時可以聯繫我：</p>
          ${en("If you have any questions, feel free to contact me anytime:")}

          <div style="margin: 16px 0;">
            <a href="https://lin.ee/xTi1XBz" style="display: inline-block; background: #06C755; color: white; padding: 10px 24px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 14px; margin-right: 8px;">LINE 聯繫 / Contact via LINE</a>
            <a href="https://wa.me/85251648207" style="display: inline-block; background: #25D366; color: white; padding: 10px 24px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 14px;">WhatsApp 聯繫 / Contact via WhatsApp</a>
          </div>

          <p>期待你的加入，我們課堂上見！</p>
          ${en("Looking forward to having you join us. See you in class!")}

          <p style="margin-top: 28px;">
            小安 鄭安廷 / Andy Cheng<br/>
            ICTA 國際兒童才藝協會<br/>
            AI創業家課程 創辦人 / Founder, AI Entrepreneur Course
          </p>

          ${FOOTER_BILINGUAL}

        </div>
  `;

  // A queued reminder could arrive after the customer has already paid.
  const result = await sendDirectEmail({
    to: options.to,
    subject: `${options.name}，你的課程報名還差最後一步 | Just One Step Left to Complete Your Registration`,
    html: htmlBody,
  });

  if (result) {
    console.log("Pending payment reminder email sent to:", options.to);
  }
  return result;
}

const CHANNEL_NAME_MAP: Record<string, string> = {
  stripe: "Credit Card (Stripe)",
  airwallex: "Airwallex",
  lwallet: "Airwallex",
  zhongzu: "Installment",
  credit_installment: "Credit Card Installment",
  wechat: "WeChat Pay",
  alipay: "Alipay",
  cash: "Cash / Bank Transfer",
};

export async function sendHkInvoiceEmail(options: {
  to: string;
  userName: string;
  orderNumber: string;
  productName: string;
  amount: number;
  createdAt: string;
  paymentChannel?: string | null;
  paymentGateway?: string | null;
  /** Defaults to TWD. USD is used for overseas and digital sales. */
  currency?: HkInvoiceCurrency;
  /** The lines to print. Without them the invoice shows the single course line it always has. */
  items?: HkInvoiceItem[];
}): Promise<boolean> {
  const currency = options.currency ?? "TWD";
  const currencySign = currency === "USD" ? "US$" : "NT$";
  const escapeHtml = (value: string) => value.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
  const cell = "padding: 12px 14px; font-size: 13px; color: #333; border-bottom: 1px solid #f0f0f0;";
  const itemRows = options.items?.length
    ? options.items.map(item => `
            <tr>
              <td style="${cell}"><strong>${escapeHtml(item.name)}</strong></td>
              <td style="${cell} text-align: center;">1</td>
              <td style="${cell} text-align: right; font-weight: 600;">${hkInvoiceNumber(item.amount, currency)}</td>
            </tr>`).join("")
    : `
            <tr>
              <td style="${cell}">
                <strong>${options.productName}</strong><br/>
                <span style="font-size: 11px; color: #888;">Online Course 線上課程（365 天觀看 365-Day Access）</span>
              </td>
              <td style="${cell} text-align: center;">1</td>
              <td style="${cell} text-align: right; font-weight: 600;">${hkInvoiceNumber(options.amount, currency)}</td>
            </tr>`;
  const invoiceDate = new Date(options.createdAt);
  const formattedDate = invoiceDate.toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" });
  const invoiceNumber = `INV-${options.orderNumber}`;
  const paymentMethod = CHANNEL_NAME_MAP[options.paymentChannel || ""] || CHANNEL_NAME_MAP[options.paymentGateway || ""] || "Online Payment";
  const amountStr = hkInvoiceMoney(options.amount, currency);

  const htmlBody = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 680px; margin: 0 auto; color: #1a1a1a;">

      <div style="text-align: center; padding: 32px 0 24px;">
        <h1 style="margin: 0; font-size: 22px; color: #7c3aed;">AI大學|AI University</h1>
        <p style="margin: 4px 0 0; font-size: 12px; color: #888;">KIDVEST ACADEMY LIMITED 越富教育科技事業有限公司</p>
      </div>

      <div style="background: #f9fafb; border-radius: 12px; padding: 32px; border: 1px solid #e5e7eb;">

        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 28px; padding-bottom: 20px; border-bottom: 3px solid #7c3aed;">
          <div>
            <h2 style="margin: 0; font-size: 26px; font-weight: 700; color: #333; letter-spacing: 2px;">INVOICE</h2>
            <p style="margin: 4px 0 0; font-size: 12px; color: #888;">收據 / 發票</p>
          </div>
        </div>

        <table style="width: 100%; margin-bottom: 24px;" cellpadding="0" cellspacing="0">
          <tr>
            <td style="vertical-align: top; width: 50%; padding-right: 16px;">
              <p style="font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: #7c3aed; margin: 0 0 8px;">Bill To 客戶資料</p>
              <p style="font-size: 13px; line-height: 1.8; color: #444; margin: 0;">
                ${options.userName}<br/>${options.to}
              </p>
            </td>
            <td style="vertical-align: top; width: 50%; text-align: right;">
              <p style="font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: #7c3aed; margin: 0 0 8px;">Invoice Details 收據資訊</p>
              <p style="font-size: 13px; line-height: 1.8; color: #444; margin: 0;">
                <strong>No. 編號：</strong>${invoiceNumber}<br/>
                <strong>Date 日期：</strong>${formattedDate}<br/>
                <span style="display: inline-block; background: #f0ebff; color: #7c3aed; padding: 3px 10px; border-radius: 10px; font-size: 11px; font-weight: 600; margin-top: 4px;">${paymentMethod}</span>
              </p>
            </td>
          </tr>
        </table>

        <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
          <thead>
            <tr>
              <th style="background: #f3f0ff; padding: 10px 14px; text-align: left; font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; color: #7c3aed; border-bottom: 2px solid #e8e0ff;">Description 項目說明</th>
              <th style="background: #f3f0ff; padding: 10px 14px; text-align: center; font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; color: #7c3aed; border-bottom: 2px solid #e8e0ff;">Qty</th>
              <th style="background: #f3f0ff; padding: 10px 14px; text-align: right; font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; color: #7c3aed; border-bottom: 2px solid #e8e0ff;">Amount (${currencySign})</th>
            </tr>
          </thead>
          <tbody>${itemRows}
          </tbody>
        </table>

        <table style="width: 100%; margin-bottom: 28px;" cellpadding="0" cellspacing="0">
          <tr>
            <td style="width: 50%;"></td>
            <td style="width: 50%;">
              <table style="width: 100%;" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="padding: 6px 0; font-size: 13px; color: #888;">Subtotal 小計</td>
                  <td style="padding: 6px 0; font-size: 13px; color: #888; text-align: right;">${amountStr}</td>
                </tr>
                <tr>
                  <td style="padding: 6px 0; font-size: 13px; color: #888;">Tax 稅額</td>
                  <td style="padding: 6px 0; font-size: 13px; color: #888; text-align: right;">N/A</td>
                </tr>
                <tr>
                  <td style="padding: 10px 0; font-size: 17px; font-weight: 800; color: #1a1a1a; border-top: 2px solid #7c3aed;">Total 合計</td>
                  <td style="padding: 10px 0; font-size: 17px; font-weight: 800; color: #1a1a1a; border-top: 2px solid #7c3aed; text-align: right;">${amountStr}</td>
                </tr>
              </table>
            </td>
          </tr>
        </table>

        <div style="text-align: right; margin-bottom: 24px;">
          <span style="display: inline-block; border: 3px solid #22c55e; color: #22c55e; padding: 6px 20px; font-size: 16px; font-weight: 800; letter-spacing: 3px; border-radius: 6px;">PAID 已付款</span>
        </div>

      </div>

      <div style="text-align: center; padding: 20px 0; margin-top: 16px;">
        <p style="font-size: 11px; color: #999; line-height: 1.8; margin: 0;">
          KIDVEST ACADEMY LIMITED 越富教育科技事業有限公司<br/>
          Thank you for your purchase! 感謝您的購買！<br/>
          If you have any questions, please contact us via LINE or WhatsApp.<br/>
          如有任何疑問，請透過 LINE 或 WhatsApp 聯繫我們。<br/><br/>
          <span style="font-size: 10px; color: #bbb;">
            This invoice is computer-generated and is valid without signature.<br/>
            本收據由系統自動產生，無需簽章即具效力。
          </span>
        </p>
      </div>
    </div>
  `;

  const result = await sendEmail({
    to: options.to,
    subject: `Invoice ${invoiceNumber} — AI大學|AI University | 課程收據`,
    html: htmlBody,
  });

  if (result) {
    console.log("HK Invoice email sent to:", options.to);
  }
  return result;
}

export async function sendGlobalWelcomeEmail(options: {
  to: string;
  name: string;
  loginUrl: string;
  tier: "starter" | "full";
  password?: string;
  userSetPassword?: boolean;
}): Promise<boolean> {
  const isFull = options.tier === "full";
  const tierLabel = isFull ? "Full Plan" : "Starter Plan";
  const credits = isFull ? 500 : 100;

  const credentialsBlock = options.userSetPassword
    ? `
            <div style="background: white; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px; margin: 16px 0;">
              <p style="margin: 0 0 8px; color: #6b7280; font-size: 14px;">Login Email</p>
              <p style="margin: 0 0 16px; color: #111827; font-weight: bold;">${options.to}</p>
              <p style="margin: 0 0 8px; color: #6b7280; font-size: 14px;">Password</p>
              <p style="margin: 0; color: #111827; font-weight: bold;">The password you set during purchase</p>
            </div>
    `
    : options.password
    ? `
            <div style="background: white; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px; margin: 16px 0;">
              <p style="margin: 0 0 8px; color: #6b7280; font-size: 14px;">Login Email</p>
              <p style="margin: 0 0 16px; color: #111827; font-weight: bold;">${options.to}</p>
              <p style="margin: 0 0 8px; color: #6b7280; font-size: 14px;">Initial Password</p>
              <p style="margin: 0; color: #111827; font-weight: bold;">${options.password}</p>
            </div>
            <p style="color: #ef4444; font-size: 13px; margin: 12px 0;">Please change your password immediately after logging in.</p>
    `
    : `
            <div style="background: white; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px; margin: 16px 0;">
              <p style="margin: 0 0 8px; color: #6b7280; font-size: 14px;">Login Email</p>
              <p style="margin: 0; color: #111827; font-weight: bold;">${options.to}</p>
            </div>
    `;

  const starterUpsell = isFull
    ? ""
    : `
          <div style="background: #fffbeb; border: 2px solid #fcd34d; border-radius: 12px; padding: 20px; margin: 24px 0;">
            <p style="margin: 0 0 8px; font-weight: bold; color: #b45309; font-size: 16px;">⭐ Want the full experience?</p>
            <p style="margin: 0 0 12px; color: #78350f;">Upgrade to the Full Plan for just <strong>$101 more</strong> and unlock all advanced lessons, 1-on-1 mentorship, and 400 extra credits.</p>
            <p style="margin: 0;"><a href="${options.loginUrl.replace("/login", "/upgrade")}" style="color: #7c3aed; font-weight: bold; text-decoration: underline;">Upgrade to Full →</a></p>
          </div>
    `;

  const tierFeatures = isFull
    ? `
          <ul style="padding-left: 20px; line-height: 1.9; color: #374151;">
            <li>All course lessons (full curriculum)</li>
            <li>500 AI credits to start</li>
            <li>Template library + private community</li>
            <li>1-on-1 mentorship sessions</li>
            <li>365-day access &amp; future updates</li>
          </ul>
    `
    : `
          <ul style="padding-left: 20px; line-height: 1.9; color: #374151;">
            <li>Lessons 1 to 12 (foundation curriculum)</li>
            <li>100 AI credits to start</li>
            <li>Template library + private community</li>
            <li>365-day access &amp; future updates</li>
          </ul>
    `;

  const htmlBody = `
        <div style="font-family: -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 40px 20px; color: #374151; line-height: 1.7;">

          <p style="font-size: 16px;">Hi ${options.name},</p>

          <p>Welcome to <strong>AI大學|AI University</strong> — your <strong>${tierLabel}</strong> is now active.</p>

          <p>You just made an important decision: not because you bought a course, but because you chose to take action. In the AI era, starting is more important than perfection.</p>

          <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 28px 0;" />

          <h3 style="color: #111827; font-size: 17px; margin: 0 0 12px;">What's included in your ${tierLabel}</h3>
          ${tierFeatures}

          <p style="margin-top: 16px; color: #6b7280;">${credits} AI credits have already been added to your account. Use them to power tools and assignments inside the portal.</p>

          ${starterUpsell}

          <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 28px 0;" />

          <h3 style="color: #111827; font-size: 17px; margin: 0 0 12px;">Step 1 — Create a free Replit account</h3>
          <p>Replit is the platform we use throughout the course so you can build websites and tools without writing code.</p>
          <p><a href="https://replit.com/refer/coolmagicshow" style="color: #7c3aed; font-weight: bold; text-decoration: underline;">Sign up for Replit →</a></p>

          <h3 style="color: #111827; font-size: 17px; margin: 24px 0 12px;">Step 2 — Install Typeless (optional, recommended)</h3>
          <p>Typeless turns your voice into clean prompts and notes — no typing required.</p>
          <p><a href="https://www.typeless.com/?via=anting" style="color: #7c3aed; font-weight: bold; text-decoration: underline;">Get Typeless →</a></p>

          <h3 style="color: #111827; font-size: 17px; margin: 24px 0 12px;">Step 3 — Join the student community</h3>
          <p>Learning is faster with company. Connect with other students and ask questions any time.</p>
          <p>
            <a href="https://chat.whatsapp.com/Hpgyal1696G9mMUXuaBZRR" style="color: #7c3aed; font-weight: bold; text-decoration: underline;">Join WhatsApp community</a>
          </p>

          <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 28px 0;" />

          <h3 style="color: #111827; font-size: 17px; margin: 0 0 12px;">Log in to your student portal</h3>
          ${credentialsBlock}
          <p>
            <a href="${options.loginUrl}" style="display: inline-block; background: #7c3aed; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: bold;">Open Student Portal</a>
          </p>

          <p style="margin-top: 24px;">Start with Lesson 1 and follow the assignments — every lesson ends with a concrete result you can show.</p>

          <p style="margin-top: 28px;">See you inside,<br/>Andy Cheng<br/>Founder, AI大學|AI University</p>

          ${FOOTER_BILINGUAL}
        </div>
  `;

  const result = await sendEmail({
    to: options.to,
    subject: `Welcome to AI大學|AI University — Your ${tierLabel} Is Active`,
    html: htmlBody,
  });

  if (result) {
    console.log("Global welcome email sent to:", options.to);
  }
  return result;
}

export async function sendUpgradeConfirmationEmail(options: {
  to: string;
  name: string;
  loginUrl: string;
  amount: number;
}): Promise<boolean> {
  const htmlBody = `
        <div style="font-family: -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 40px 20px; color: #374151; line-height: 1.7;">
          <p style="font-size: 16px;">Hi ${options.name},</p>
          <p>Great news — your account has been upgraded to the <strong>Full Plan</strong>. 🎉</p>

          <div style="background: #f5f3ff; border: 2px solid #ddd6fe; border-radius: 12px; padding: 20px; margin: 24px 0;">
            <p style="margin: 0 0 8px; color: #6b7280; font-size: 14px;">Upgrade payment</p>
            <p style="margin: 0; color: #111827; font-weight: bold; font-size: 18px;">USD $${options.amount}.00</p>
          </div>

          <h3 style="color: #111827; font-size: 17px; margin: 24px 0 12px;">What's now unlocked</h3>
          <ul style="padding-left: 20px; line-height: 1.9; color: #374151;">
            <li>All advanced lessons (the full curriculum)</li>
            <li>+400 AI credits added to your balance</li>
            <li>1-on-1 mentorship sessions</li>
            <li>Free 30-minute consultation booking</li>
          </ul>

          <p style="margin-top: 24px;">
            <a href="${options.loginUrl}" style="display: inline-block; background: #7c3aed; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: bold;">Continue Learning</a>
          </p>

          <p style="margin-top: 28px;">Welcome to the Full Plan,<br/>Andy Cheng<br/>Founder, AI大學|AI University</p>

          ${FOOTER_BILINGUAL}
        </div>
  `;

  const result = await sendEmail({
    to: options.to,
    subject: "You're now on the Full Plan — AI大學|AI University",
    html: htmlBody,
  });

  if (result) {
    console.log("Upgrade confirmation email sent to:", options.to);
  }
  return result;
}

const escapeForEmail = (value: string) => value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

const signInEmail = (title: string, body: string) => `
        <div style="font-family: 'Microsoft JhengHei', 'PingFang TC', sans-serif; max-width: 600px; margin: 0 auto; padding: 40px 20px; color: #374151; line-height: 1.8;">
          <div style="text-align: center; margin-bottom: 32px;">
            <h1 style="color: #7c3aed; font-size: 22px; margin: 0;">AI大學|AI University</h1>
            <p style="color: #6b7280; font-size: 14px; margin-top: 8px;">${title}</p>
          </div>
          ${body}
          ${FOOTER_BILINGUAL}
        </div>
  `;

/** The code expires in minutes, so it is sent directly. The code itself must never be logged. */
export async function sendLoginCodeEmail(options: { to: string; code: string }): Promise<boolean> {
  return sendDirectEmail({
    to: options.to,
    subject: `登入驗證碼 ${options.code} | AI大學|AI University`,
    html: signInEmail("登入驗證碼 / Sign-in Code", `
          <p style="font-size: 16px;">請在登入畫面輸入這組驗證碼：</p>
          ${en("Enter this code on the sign-in page:")}
          <p style="text-align: center; font-size: 36px; font-weight: bold; letter-spacing: 8px; color: #7c3aed; margin: 24px 0;">${options.code}</p>
          <p>驗證碼 10 分鐘內有效。請不要把它告訴任何人。如果不是您本人要登入，請忽略這封信。</p>
          ${en("The code is valid for 10 minutes. Never share it. If this wasn't you, please ignore this email.")}`),
  });
}

export async function sendSocialLinkedEmail(options: { to: string; name: string; providerName: string; passwordDisabled: boolean }): Promise<boolean> {
  return sendDirectEmail({
    to: options.to,
    subject: `您的帳號已可用 ${options.providerName} 登入 | AI大學|AI University`,
    html: signInEmail("登入方式更新 / Sign-in Update", `
          <p style="font-size: 16px;">嗨 ${escapeForEmail(options.name)}，</p>
          <p>您的帳號已連結 ${options.providerName}，之後按一下就能登入。</p>
          ${en(`Your account can now be signed in to with ${options.providerName}.`)}
          ${options.passwordDisabled ? `<p>為了安全，這個帳號原本的密碼已停用。想繼續用密碼登入，請到登入頁按「忘記密碼」重新設定。</p>
          ${en("For your security, the previous password was turned off. Use \"Forgot password\" to set a new one.")}` : ""}
          <p>如果這不是您本人的操作，請直接回覆這封信告訴我們。</p>
          ${en("If this wasn't you, please reply to this email.")}`),
  });
}
