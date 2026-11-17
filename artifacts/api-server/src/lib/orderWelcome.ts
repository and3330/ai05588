import type { loadPaidCourseOrder } from "./orderAfterSales";

const escape = (value: string) => value.replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[c]!));

export async function deliverOrderWelcome(
  data: Awaited<ReturnType<typeof loadPaidCourseOrder>>,
  user: { name: string; email: string },
  baseUrl: string,
  send: (mail: { to: string; subject: string; html: string }) => Promise<boolean>,
) {
  const sent = await send({ to: user.email, ...renderOrderWelcome(data, user.name, baseUrl) });
  if (!sent) throw new Error("郵件服務未接受寄送，請稍後重試");
}

export function renderOrderWelcome(data: Awaited<ReturnType<typeof loadPaidCourseOrder>>, name: string, baseUrl: string) {
  const items = data.bundle?.items ?? [];
  const staff = items.some(i => i.courseSlug === "ai-staff-gorkbot")
    || data.registrations.some(r => r.snapshot.courseSlug === "ai-staff-gorkbot");
  const plans = items.length ? items.map(i => i.planTitle) : [data.order.productName];
  // Current registration snapshots take precedence over purchase-time cohort details:
  // a learner may have moved to another cohort since paying.
  const sessions = data.registrations.filter(r => r.status === "confirmed").map(r => r.snapshot);
  const needsReview = data.bundle?.needsReview || data.registrations.some(r => r.status === "needs_review");
  const timing = needsReview ? `<p><strong>付款已收到，但場次名額需要教務人工確認，目前尚未保證座位。</strong>請等待教務通知或回覆此信詢問；不需要再次付款。</p>`
    : sessions.length ? sessions.map(s => `<section><h3>${escape(s.cohortName)}</h3>
    <p>${s.deliveryMode === "live" ? "線上直播" : "實體課"}${s.location ? ` · ${escape(s.location)}` : ""}</p>
    ${s.sessions.map(t => `<p>${escape(new Date(t.startsAt).toLocaleString("zh-TW", { timeZone: "Asia/Taipei" }))} ～ ${escape(new Date(t.endsAt).toLocaleString("zh-TW", { timeZone: "Asia/Taipei" }))}（台北時間）</p>`).join("")}
    <p>出席資訊與課前通知請至學員中心「我的選課」查看；若已改期，以學員中心目前的場次為準。</p></section>`).join("")
    : `<p>若方案包含選課券，請至「我的選課」選擇符合券別的場次。尚未選定日期前，不會預留座位。</p>`;
  const link = (path: string) => escape(new URL(path, baseUrl).href);
  const banner = data.coverImageUrl?.startsWith("https://")
    ? `<img src="${escape(data.coverImageUrl)}" alt="課程介紹" style="display:block;width:100%;height:auto;border-radius:12px">` : "";
  return {
    subject: `${staff ? "AI 超級主理人" : "課程"}｜購買成功與上課指引`,
    html: `<div style="background:#f4f2fc;padding:24px;font-family:Arial,sans-serif;color:#242038"><div style="max-width:640px;margin:auto;background:white;padding:28px;border-radius:16px">
      ${banner}<h1 style="color:#6338c9">購買成功，歡迎開始學習</h1>
      <p>${escape(name)} 您好：</p><p>您的訂單 <strong>${escape(data.order.orderNumber)}</strong> 已確認付款。</p>
      <h2>您購買的方案</h2><ul>${plans.map(p => `<li>${escape(p)}</li>`).join("")}</ul>
      <p>實付金額：NT$${data.amount.toLocaleString()}</p>
      <h2>開始上課</h2><p>請使用購買時填寫的 Email 登入；這封通知不會重設密碼或重複發課。首次登入或忘記密碼，請使用登入頁的「忘記密碼」設定密碼。</p>
      <p><a href="${link("/student-portal/my-courses")}">前往我的課程</a> · <a href="${link("/student-portal/my-cohorts")}">我的選課與場次資訊</a></p>
      <h2>場次與上課注意事項</h2>${timing}
      ${staff ? '<h2>課前準備：GROKBOT</h2><p>請先前往 <a href="https://x.ai/bot">GROKBOT 官方網站</a>，依官方提供的方式下載或註冊，並確認能正常登入。請準備筆電與穩定網路，方便上課實作。</p>' : ""}
      <p>若忘記密碼，請至登入頁使用「忘記密碼」。如需協助，請回覆此信。</p>
      </div></div>`,
  };
}
