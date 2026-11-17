import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import {
  consultationBookingsTable,
  consultationMessagesTable,
  usersTable,
} from "@workspace/db/schema";
import { and, eq, ne } from "drizzle-orm";
import { queueRawEmail } from "../lib/email";
import { getBaseUrl } from "../lib/base-url";
import { requireSameOrigin } from "../lib/require-same-origin";

const router: IRouter = Router();

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Escape user text for HTML insertion */
function escHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Short preview of a message body for email notifications (max 200 chars, escaped) */
function shortPreview(body: string): string {
  const trimmed = body.trim();
  const preview = trimmed.length > 200 ? trimmed.slice(0, 200) + "…" : trimmed;
  return escHtml(preview);
}

async function getCallerRole(userId: number): Promise<string | null> {
  const [user] = await db
    .select({ role: usersTable.role })
    .from(usersTable)
    .where(eq(usersTable.id, userId))
    .limit(1);
  return user?.role ?? null;
}

function buildEmailWrapper(title: string, body: string): string {
  return `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; color: #111827;">
      <h2 style="color: #7c3aed; margin-bottom: 16px;">${escHtml(title)}</h2>
      ${body}
      <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 28px 0;" />
       <p style="color: #9ca3af; font-size: 13px;">此信件由 AI大學|AI University 系統自動發送。</p>
    </div>
  `;
}

// ---------------------------------------------------------------------------
// GET /consultation/:id/messages  (booking owner)
// ---------------------------------------------------------------------------
router.get("/consultation/:id/messages", async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }
  const bookingId = parseInt(req.params.id as string, 10);
  if (isNaN(bookingId)) {
    res.status(400).json({ message: "無效的 ID" });
    return;
  }

  try {
    // Verify ownership
    const [booking] = await db
      .select({ id: consultationBookingsTable.id, userId: consultationBookingsTable.userId })
      .from(consultationBookingsTable)
      .where(eq(consultationBookingsTable.id, bookingId))
      .limit(1);

    if (!booking) {
      res.status(404).json({ message: "找不到此預約" });
      return;
    }
    if (booking.userId !== req.session.userId) {
      res.status(403).json({ message: "無權限" });
      return;
    }

    // Mark lastStudentReadAt
    await db
      .update(consultationBookingsTable)
      .set({ lastStudentReadAt: new Date() })
      .where(eq(consultationBookingsTable.id, bookingId));

    // Fetch messages with sender name
    const rows = await db
      .select({
        id: consultationMessagesTable.id,
        bookingId: consultationMessagesTable.bookingId,
        senderUserId: consultationMessagesTable.senderUserId,
        senderType: consultationMessagesTable.senderType,
        body: consultationMessagesTable.body,
        createdAt: consultationMessagesTable.createdAt,
        senderName: usersTable.name,
      })
      .from(consultationMessagesTable)
      .leftJoin(usersTable, eq(consultationMessagesTable.senderUserId, usersTable.id))
      .where(eq(consultationMessagesTable.bookingId, bookingId))
      .orderBy(consultationMessagesTable.createdAt);

    res.json({ messages: rows });
  } catch (err) {
    console.error("GET consultation messages error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

// ---------------------------------------------------------------------------
// POST /consultation/:id/messages  (booking owner sends message)
// ---------------------------------------------------------------------------
router.post("/consultation/:id/messages", requireSameOrigin, async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }
  const bookingId = parseInt(req.params.id as string, 10);
  if (isNaN(bookingId)) {
    res.status(400).json({ message: "無效的 ID" });
    return;
  }

  const rawBody = req.body?.body;
  if (typeof rawBody !== "string" || rawBody.trim().length === 0) {
    res.status(400).json({ message: "訊息內容不可為空" });
    return;
  }
  const trimmedBody = rawBody.trim();
  if (trimmedBody.length > 5000) {
    res.status(400).json({ message: "訊息內容不可超過 5000 字元" });
    return;
  }

  try {
    const [booking] = await db
      .select()
      .from(consultationBookingsTable)
      .where(eq(consultationBookingsTable.id, bookingId))
      .limit(1);

    if (!booking) {
      res.status(404).json({ message: "找不到此預約" });
      return;
    }
    if (booking.userId !== req.session.userId) {
      res.status(403).json({ message: "無權限" });
      return;
    }
    if (booking.status === "cancelled") {
      res.status(400).json({ message: "此預約已取消，無法傳送訊息" });
      return;
    }

    const message = await db.transaction(async (tx) => {
      const [activeBooking] = await tx
        .update(consultationBookingsTable)
        .set({ communicationStatus: "waiting_staff", updatedAt: new Date() })
        .where(
          and(
            eq(consultationBookingsTable.id, bookingId),
            eq(consultationBookingsTable.userId, req.session.userId!),
            ne(consultationBookingsTable.status, "cancelled"),
          ),
        )
        .returning({ id: consultationBookingsTable.id });
      if (!activeBooking) return null;

      const [inserted] = await tx
        .insert(consultationMessagesTable)
        .values({
          bookingId,
          senderUserId: req.session.userId,
          senderType: "student",
          body: trimmedBody,
        })
        .returning();

      return inserted;
    });
    if (!message) {
      res.status(409).json({ message: "此預約已取消，無法傳送訊息" });
      return;
    }

    res.json({ message });

    // Best-effort admin notification email
    const adminEmail = process.env.ADMIN_NOTIFY_EMAIL || "Service@cms-edu.com";
    const baseUrl = getBaseUrl();
    const adminLink = `${baseUrl}/student-portal/admin/consultations`;
    const preview = shortPreview(trimmedBody);

    await queueRawEmail({
      to: adminEmail,
      subject: `[諮詢收信夾] 新學員訊息 — 預約 #${bookingId}`,
      html: buildEmailWrapper(
        "學員傳送了一則訊息",
        `
        <p style="margin: 0 0 12px; color: #374151;">預約編號：<strong>#${bookingId}</strong></p>
        <p style="margin: 0 0 12px; color: #374151;">訊息預覽：</p>
        <blockquote style="border-left: 3px solid #7c3aed; padding: 8px 16px; margin: 0 0 16px; color: #374151; background: #faf5ff;">
          ${preview}
        </blockquote>
        <p style="margin: 0 0 16px;">
          <a href="${escHtml(adminLink)}" style="background: #7c3aed; color: white; padding: 10px 20px; border-radius: 6px; text-decoration: none; display: inline-block;">
            前往後台查看
          </a>
        </p>
        `,
      ),
    }).catch((err) => console.error("Admin notification email error:", err));
  } catch (err) {
    console.error("POST consultation message error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

// ---------------------------------------------------------------------------
// GET /admin/consultations/:id/messages  (admin / sub_admin)
// ---------------------------------------------------------------------------
router.get("/admin/consultations/:id/messages", async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }
  const role = await getCallerRole(req.session.userId);
  if (role !== "admin" && role !== "sub_admin") {
    res.status(403).json({ message: "沒有管理員權限" });
    return;
  }

  const bookingId = parseInt(req.params.id as string, 10);
  if (isNaN(bookingId)) {
    res.status(400).json({ message: "無效的 ID" });
    return;
  }

  try {
    const [booking] = await db
      .select({ id: consultationBookingsTable.id })
      .from(consultationBookingsTable)
      .where(eq(consultationBookingsTable.id, bookingId))
      .limit(1);

    if (!booking) {
      res.status(404).json({ message: "找不到此預約" });
      return;
    }

    // Mark lastStaffReadAt
    await db
      .update(consultationBookingsTable)
      .set({ lastStaffReadAt: new Date() })
      .where(eq(consultationBookingsTable.id, bookingId));

    const rows = await db
      .select({
        id: consultationMessagesTable.id,
        bookingId: consultationMessagesTable.bookingId,
        senderUserId: consultationMessagesTable.senderUserId,
        senderType: consultationMessagesTable.senderType,
        body: consultationMessagesTable.body,
        createdAt: consultationMessagesTable.createdAt,
        senderName: usersTable.name,
      })
      .from(consultationMessagesTable)
      .leftJoin(usersTable, eq(consultationMessagesTable.senderUserId, usersTable.id))
      .where(eq(consultationMessagesTable.bookingId, bookingId))
      .orderBy(consultationMessagesTable.createdAt);

    res.json({ messages: rows });
  } catch (err) {
    console.error("Admin GET consultation messages error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

// ---------------------------------------------------------------------------
// POST /admin/consultations/:id/messages  (admin / sub_admin sends message)
// ---------------------------------------------------------------------------
router.post("/admin/consultations/:id/messages", requireSameOrigin, async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }
  const role = await getCallerRole(req.session.userId);
  if (role !== "admin" && role !== "sub_admin") {
    res.status(403).json({ message: "沒有管理員權限" });
    return;
  }

  const bookingId = parseInt(req.params.id as string, 10);
  if (isNaN(bookingId)) {
    res.status(400).json({ message: "無效的 ID" });
    return;
  }

  const rawBody = req.body?.body;
  if (typeof rawBody !== "string" || rawBody.trim().length === 0) {
    res.status(400).json({ message: "訊息內容不可為空" });
    return;
  }
  const trimmedBody = rawBody.trim();
  if (trimmedBody.length > 5000) {
    res.status(400).json({ message: "訊息內容不可超過 5000 字元" });
    return;
  }

  try {
    const [booking] = await db
      .select({
        id: consultationBookingsTable.id,
        userId: consultationBookingsTable.userId,
        status: consultationBookingsTable.status,
      })
      .from(consultationBookingsTable)
      .where(eq(consultationBookingsTable.id, bookingId))
      .limit(1);

    if (!booking) {
      res.status(404).json({ message: "找不到此預約" });
      return;
    }
    if (booking.status === "cancelled") {
      res.status(400).json({ message: "此預約已取消，無法傳送訊息" });
      return;
    }

    const message = await db.transaction(async (tx) => {
      const [activeBooking] = await tx
        .update(consultationBookingsTable)
        .set({ communicationStatus: "waiting_student", updatedAt: new Date() })
        .where(
          and(
            eq(consultationBookingsTable.id, bookingId),
            ne(consultationBookingsTable.status, "cancelled"),
          ),
        )
        .returning({ id: consultationBookingsTable.id });
      if (!activeBooking) return null;

      const [inserted] = await tx
        .insert(consultationMessagesTable)
        .values({
          bookingId,
          senderUserId: req.session.userId,
          senderType: "staff",
          body: trimmedBody,
        })
        .returning();

      return inserted;
    });
    if (!message) {
      res.status(409).json({ message: "此預約已取消，無法傳送訊息" });
      return;
    }

    res.json({ message });

    // Best-effort user notification email
    void (async () => {
      const [bookingUser] = await db
        .select({ email: usersTable.email, name: usersTable.name })
        .from(usersTable)
        .where(eq(usersTable.id, booking.userId))
        .limit(1);

      if (!bookingUser?.email) return;

      const baseUrl = getBaseUrl();
      const studentLink = `${baseUrl}/student-portal/consultation`;
      const preview = shortPreview(trimmedBody);

      await queueRawEmail({
        to: bookingUser.email,
        subject: `[AI大學|AI University] 顧問回覆了您的訊息`,
        html: buildEmailWrapper(
          "顧問傳送了一則訊息給您",
          `
            <p style="margin: 0 0 12px; color: #374151;">您好 ${escHtml(bookingUser.name || "")}，</p>
            <p style="margin: 0 0 12px; color: #374151;">您的諮詢預約（#${bookingId}）收到了新訊息：</p>
            <blockquote style="border-left: 3px solid #7c3aed; padding: 8px 16px; margin: 0 0 16px; color: #374151; background: #faf5ff;">
              ${preview}
            </blockquote>
            <p style="margin: 0 0 16px;">
              <a href="${escHtml(studentLink)}" style="background: #7c3aed; color: white; padding: 10px 20px; border-radius: 6px; text-decoration: none; display: inline-block;">
                前往查看完整對話
              </a>
            </p>
          `,
        ),
      });
    })().catch((err) => console.error("Student notification email error:", err));
  } catch (err) {
    console.error("Admin POST consultation message error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

export default router;
