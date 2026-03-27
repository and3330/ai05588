import nodemailer from "nodemailer";

let transporter: nodemailer.Transporter | null = null;

function getTransporter(): nodemailer.Transporter | null {
  if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
    return null;
  }
  if (!transporter) {
    transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.GMAIL_APP_PASSWORD,
      },
    });
  }
  return transporter;
}

const FROM_EMAIL = process.env.FROM_EMAIL || `Nocoding AI 大學 <${process.env.GMAIL_USER || "noreply@example.com"}>`;
const ADMIN_EMAIL = "Service@cms-edu.com";

export async function sendWelcomeEmail(options: {
  to: string;
  name: string;
  loginUrl: string;
  password?: string;
  userSetPassword?: boolean;
}): Promise<boolean> {
  const mailer = getTransporter();

  if (!mailer) {
    console.warn("GMAIL_USER / GMAIL_APP_PASSWORD not set — welcome email NOT sent to", options.to);
    console.warn("User account was created but email delivery failed. Admin should manually provide login credentials.");
    return false;
  }

  const credentialsBlock = options.userSetPassword
    ? `
            <div style="background: white; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px; margin: 16px 0;">
              <p style="margin: 0 0 8px; color: #6b7280; font-size: 14px;">登入 Email</p>
              <p style="margin: 0 0 16px; color: #111827; font-weight: bold;">${options.to}</p>
              <p style="margin: 0 0 8px; color: #6b7280; font-size: 14px;">登入密碼</p>
              <p style="margin: 0; color: #111827; font-weight: bold;">你在購買時設定的密碼</p>
            </div>
    `
    : options.password
    ? `
            <div style="background: white; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px; margin: 16px 0;">
              <p style="margin: 0 0 8px; color: #6b7280; font-size: 14px;">登入 Email</p>
              <p style="margin: 0 0 16px; color: #111827; font-weight: bold;">${options.to}</p>
              <p style="margin: 0 0 8px; color: #6b7280; font-size: 14px;">初始密碼</p>
              <p style="margin: 0; color: #111827; font-weight: bold;">${options.password}</p>
            </div>
            <p style="color: #ef4444; font-size: 13px; margin: 12px 0;">
              ⚠️ 請登入後立即修改密碼，確保帳號安全。
            </p>
    `
    : `
            <div style="background: white; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px; margin: 16px 0;">
              <p style="margin: 0 0 8px; color: #6b7280; font-size: 14px;">登入 Email</p>
              <p style="margin: 0; color: #111827; font-weight: bold;">${options.to}</p>
            </div>
    `;

  try {
    await mailer.sendMail({
      from: FROM_EMAIL,
      to: options.to,
      subject: "歡迎加入 Nocoding AI 大學！🎉 你的帳號已開通",
      html: `
        <div style="font-family: 'Microsoft JhengHei', 'PingFang TC', sans-serif; max-width: 600px; margin: 0 auto; padding: 40px 20px;">
          <div style="text-align: center; margin-bottom: 32px;">
            <h1 style="color: #7c3aed; font-size: 24px; margin: 0;">Nocoding AI 大學</h1>
            <p style="color: #6b7280; font-size: 14px; margin-top: 8px;">AI 一人公司｜打造你的自動賺錢系統</p>
          </div>

          <div style="background: #f9fafb; border-radius: 12px; padding: 32px; margin-bottom: 24px;">
            <h2 style="color: #111827; font-size: 20px; margin: 0 0 16px;">
              嗨 ${options.name}，歡迎加入！
            </h2>
            <p style="color: #374151; line-height: 1.8; margin: 0 0 16px;">
              感謝你購買完整課程！你的學員帳號已經自動開通，以下是你的登入資訊：
            </p>

            ${credentialsBlock}
          </div>

          <div style="text-align: center; margin-bottom: 32px;">
            <a href="${options.loginUrl}" style="display: inline-block; background: linear-gradient(135deg, #7c3aed, #3b82f6); color: white; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-weight: bold; font-size: 16px;">
              立即登入學員後台
            </a>
          </div>

          <div style="background: #faf5ff; border: 1px solid #e9d5ff; border-radius: 12px; padding: 24px; margin-bottom: 24px;">
            <h3 style="color: #7c3aed; font-size: 16px; margin: 0 0 8px;">
              🎁 學員專屬推薦工具：Typeless Pro
            </h3>
            <p style="color: #374151; font-size: 14px; line-height: 1.8; margin: 0 0 4px;">
              不管你是要用 AI 還是打字，都不用再手打了！Typeless 讓你用語音直接輸入，就算不會打字，一樣可以用 AI 加系統，效率翻倍。
            </p>
            <p style="color: #7c3aed; font-size: 15px; font-weight: bold; margin: 0 0 12px;">
              想用但不會打字，也想學 AI 嗎？就下載它吧！
            </p>
            <a href="https://www.typeless.com/?via=anting" style="display: inline-block; background: #7c3aed; color: white; text-decoration: none; padding: 10px 24px; border-radius: 8px; font-weight: bold; font-size: 14px;">
              免費下載 Typeless Pro →
            </a>
          </div>

          <div style="border-top: 1px solid #e5e7eb; padding-top: 24px; text-align: center;">
            <p style="color: #9ca3af; font-size: 12px; margin: 0;">
              如有任何問題，請聯繫 ANDY 老師：andy@cms-edu.com
            </p>
            <p style="color: #9ca3af; font-size: 12px; margin-top: 8px;">
              © Nocoding AI 大學 — ICTA 國際兒童才藝協會
            </p>
          </div>
        </div>
      `,
    });
    console.log("Welcome email sent to:", options.to);
    return true;
  } catch (err) {
    console.error("Failed to send welcome email:", err);
    return false;
  }
}

export async function sendAdminPurchaseNotification(options: {
  customerName: string;
  customerEmail: string;
  amount: number;
  currency: string;
  plan: string;
  sessionId: string;
}): Promise<boolean> {
  const mailer = getTransporter();

  if (!mailer) {
    console.warn("GMAIL_USER / GMAIL_APP_PASSWORD not set — admin purchase notification NOT sent");
    return false;
  }

  const formattedAmount = options.currency.toUpperCase() === "TWD"
    ? `NT$ ${(options.amount / 100).toLocaleString()}`
    : `${options.currency.toUpperCase()} ${(options.amount / 100).toFixed(2)}`;

  const now = new Date().toLocaleString("zh-TW", { timeZone: "Asia/Taipei" });

  try {
    await mailer.sendMail({
      from: FROM_EMAIL,
      to: ADMIN_EMAIL,
      subject: `🎉 新學員購買通知 — ${options.customerName}`,
      html: `
        <div style="font-family: 'Microsoft JhengHei', 'PingFang TC', sans-serif; max-width: 600px; margin: 0 auto; padding: 40px 20px;">
          <div style="text-align: center; margin-bottom: 24px;">
            <h1 style="color: #7c3aed; font-size: 22px; margin: 0;">Nocoding AI 大學</h1>
            <p style="color: #6b7280; font-size: 14px; margin-top: 8px;">新學員購買通知</p>
          </div>

          <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 12px; padding: 24px; margin-bottom: 24px;">
            <h2 style="color: #16a34a; font-size: 18px; margin: 0 0 16px;">✅ 有新學員完成購買！</h2>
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
            <p>此為系統自動通知，來自 Nocoding AI 大學</p>
          </div>
        </div>
      `,
    });
    console.log("Admin purchase notification sent for:", options.customerEmail);
    return true;
  } catch (err) {
    console.error("Failed to send admin purchase notification:", err);
    return false;
  }
}

export async function sendAdminRegistrationNotification(options: {
  name: string;
  email: string;
  source?: string;
}): Promise<boolean> {
  const mailer = getTransporter();

  if (!mailer) {
    console.warn("GMAIL_USER / GMAIL_APP_PASSWORD not set — admin registration notification NOT sent");
    return false;
  }

  const now = new Date().toLocaleString("zh-TW", { timeZone: "Asia/Taipei" });

  try {
    await mailer.sendMail({
      from: FROM_EMAIL,
      to: ADMIN_EMAIL,
      subject: `📋 新說明會報名通知 — ${options.name}`,
      html: `
        <div style="font-family: 'Microsoft JhengHei', 'PingFang TC', sans-serif; max-width: 600px; margin: 0 auto; padding: 40px 20px;">
          <div style="text-align: center; margin-bottom: 24px;">
            <h1 style="color: #7c3aed; font-size: 22px; margin: 0;">Nocoding AI 大學</h1>
            <p style="color: #6b7280; font-size: 14px; margin-top: 8px;">新說明會報名通知</p>
          </div>

          <div style="background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 12px; padding: 24px; margin-bottom: 24px;">
            <h2 style="color: #2563eb; font-size: 18px; margin: 0 0 16px;">📋 有人報名了說明會！</h2>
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
                <td style="padding: 8px 0; color: #111827;">${options.source || "eWebinar 說明會"}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #6b7280; font-size: 14px;">時間</td>
                <td style="padding: 8px 0; color: #111827;">${now}</td>
              </tr>
            </table>
          </div>

          <div style="text-align: center; color: #9ca3af; font-size: 12px;">
            <p>此為系統自動通知，來自 Nocoding AI 大學</p>
          </div>
        </div>
      `,
    });
    console.log("Admin registration notification sent for:", options.email);
    return true;
  } catch (err) {
    console.error("Failed to send admin registration notification:", err);
    return false;
  }
}
