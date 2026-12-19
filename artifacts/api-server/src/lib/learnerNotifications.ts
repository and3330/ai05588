import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { cohortRegistrationsTable as registrations, courseSeatEntitlementsTable as seats, usersTable } from "@workspace/db/schema";
import { enqueueNotification, type MailTx } from "./notificationOutbox";
import { loadPaidCourseOrder } from "./orderAfterSales";
import { renderOrderWelcome } from "./orderWelcome";
import { getBaseUrl } from "./base-url";

export const escapeMail = (v: string) => v.replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[c]!));
export const mailEnvelope = (to: string, subject: string, html: string) => ({
  to, subject, html,
  from: process.env.RESEND_FROM_EMAIL || "AI大學|AI University <onboarding@resend.dev>",
  replyTo: "Service@cms-edu.com",
});
const learnerLink = () => escapeMail(new URL("/student-portal/my-cohorts", getBaseUrl()).href);
const frame = (title: string, name: string, content: string) =>
  `<div style="background:#f4f2fc;padding:24px;font-family:Arial,sans-serif;color:#242038">
  <div style="max-width:640px;margin:auto;background:#fff;padding:28px;border-radius:16px">
  <p style="color:#6338c9">AI 大學 · 學習通知</p><h1>${escapeMail(title)}</h1>
  <p>${escapeMail(name)} 您好：</p>${content}
  <p><a href="${learnerLink()}" style="display:inline-block;background:#6338c9;color:#fff;padding:12px 20px;border-radius:8px">前往我的選課</a></p>
  <p>請以學員中心顯示的最新資訊為準。如需協助，請回覆此信。</p></div></div>`;

export async function queuePaidOrderNotice(tx: MailTx, orderId: number, manual = false) {
  // The notification may acknowledge paid+needs_review, but invoice eligibility stays unchanged.
  const data = await loadPaidCourseOrder(orderId, tx, { allowNeedsReview: true, allowZeroAmount: true });
  const [user] = await tx.select().from(usersTable).where(eq(usersTable.id, data.order.userId!));
  if (!user) throw new Error("Paid order recipient missing");
  const mail = renderOrderWelcome(data, user.name, getBaseUrl());
  return enqueueNotification(tx, {
    eventKey: manual ? `manual-welcome:${randomUUID()}` : `order-paid:${orderId}`,
    kind: "purchase_confirmed", reference: data.order.orderNumber, userId: user.id,
    payload: mailEnvelope(user.email, mail.subject, mail.html),
  });
}

export async function queueVoucherNotice(tx: MailTx, seat: typeof seats.$inferSelect) {
  const [user] = await tx.select().from(usersTable).where(eq(usersTable.id, seat.userId));
  if (!user) throw new Error("Voucher recipient missing");
  const mode = seat.deliveryMode === "any" ? "同課程實體班或線上直播班皆可" : seat.deliveryMode === "live" ? "線上直播班" : "實體班";
  const expiry = seat.expiresAt ? escapeMail(seat.expiresAt.toLocaleString("zh-TW", { timeZone: "Asia/Taipei" })) : "依學員中心顯示";
  return enqueueNotification(tx, {
    eventKey: `voucher-issued:${seat.id}`, kind: "voucher_issued", reference: seat.id, userId: user.id,
    payload: mailEnvelope(user.email, `${seat.courseTitle}｜選課券已發放`, frame("選課券已發放", user.name,
      `<h2>${escapeMail(seat.courseTitle)}</h2><p>可選範圍：${mode}</p><p>有效期限：${expiry}（台北時間）</p>
      <p>請登入「我的選課」挑選開放中的梯次，使用此券免費選課，不需要再付款。完成選課前不會保留座位；可選日期與名額以系統為準。</p>`)),
  });
}

export async function queueBookingNotice(tx: MailTx, registrationId: string, payment = false) {
  const [row] = await tx.select().from(registrations).where(eq(registrations.id, registrationId));
  if (!row || row.paymentStatus !== "paid" || !["confirmed", "needs_review"].includes(row.status)) {
    throw new Error("Booking notification requires verified payment or voucher redemption");
  }
  const s = row.snapshot;
  const schedule = s.sessions.map(t => `<li>${escapeMail(new Date(t.startsAt).toLocaleString("zh-TW", { timeZone: "Asia/Taipei" }))} ～ ${escapeMail(new Date(t.endsAt).toLocaleString("zh-TW", { timeZone: "Asia/Taipei" }))}（台北時間）</li>`).join("");
  const body = row.status === "needs_review"
    ? "<p>付款已收到，但名額需要教務確認，目前尚未保證座位。請勿重複付款，請等待通知或回覆此信詢問。</p>"
    : `<h2>${escapeMail(s.cohortName)}</h2><p>${s.deliveryMode === "live" ? "線上直播班" : "實體班"}</p>
       <ul>${schedule}</ul><p>${s.deliveryMode === "live" ? "參加方式／上課資訊" : "上課地點"}：${escapeMail(s.location || "請於學員中心確認；若未提供請聯繫教務")}</p>
       <p>請先確認上課日期與參加方式，準備筆電、充電器及穩定網路。線上班請依教務提供的專屬方式參加；本信不會自行產生直播連結。</p>`;
  const title = payment ? "付款成功與上課資訊" : "選課成功";
  return enqueueNotification(tx, {
    eventKey: `${payment ? "cohort-paid" : "booking-confirmed"}:${row.id}`,
    kind: payment ? "purchase_confirmed" : "booking_confirmed", reference: row.reference, userId: row.userId,
    payload: mailEnvelope(row.email, `${s.courseTitle}｜${title}`, frame(title, row.name, body)),
  });
}
