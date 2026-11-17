import { Router, type RequestHandler } from "express";
import { z } from "zod";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "@workspace/db";
import { notificationEmailsTable as emails, usersTable } from "@workspace/db/schema";
import { canManageCourseOperations } from "../lib/courseOperationsAccess";
import { requireSameOrigin } from "../lib/require-same-origin";
import { NOTIFICATION_STATUSES, retryNotification } from "../lib/notificationOutbox";
import { notificationDeliveryEnabled } from "../lib/notificationWorker";

const router = Router();
const requireNotificationOperator: RequestHandler = async (req, res, next) => {
  if (!req.session?.userId) { res.status(401).json({ message: "請先登入" }); return; }
  try {
    const [user] = await db.select({ role: usersTable.role, isActive: usersTable.isActive })
      .from(usersTable).where(eq(usersTable.id, req.session.userId));
    if (!user?.isActive || !canManageCourseOperations(user.role)) {
      res.status(403).json({ message: "需要已啟用的管理員或子管理員帳號" }); return;
    }
    next();
  } catch (error) { next(error); }
};
const queryInput = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  status: z.enum(NOTIFICATION_STATUSES).optional(),
}).strict();

router.get("/admin/notification-emails", requireNotificationOperator, async (req, res, next) => {
  const parsed = queryInput.safeParse(req.query);
  if (!parsed.success) { res.status(400).json({ message: "篩選條件不正確" }); return; }
  try {
    const { page, status } = parsed.data;
    const where = status ? eq(emails.status, status) : undefined;
    // Never select ciphertext, credentials or HTML into a response.
    const [items, [count]] = await Promise.all([
      db.select({
        id: emails.id, kind: emails.kind, reference: emails.reference, recipient: emails.recipient,
        subject: emails.subject, status: emails.status, attempts: emails.attempts, errorCode: emails.errorCode,
        createdAt: emails.createdAt, nextAttemptAt: emails.nextAttemptAt, sentAt: emails.sentAt,
      }).from(emails).where(where).orderBy(desc(emails.createdAt), desc(emails.id)).limit(10).offset((page - 1) * 10),
      db.select({ total: sql<number>`count(*)::int` }).from(emails).where(where),
    ]);
    res.setHeader("Cache-Control", "no-store");
    res.json({ items, total: count.total, page, pageSize: 10, deliveryEnabled: notificationDeliveryEnabled() });
  } catch (error) { next(error); }
});

router.post("/admin/notification-emails/:id/retry", requireNotificationOperator, requireSameOrigin, async (req, res, next) => {
  const id = z.string().uuid().safeParse(req.params.id);
  if (!id.success || !z.object({}).strict().safeParse(req.body ?? {}).success) {
    res.status(400).json({ message: "重試參數不正確，不可變更收件者或內容" }); return;
  }
  try {
    const result = await retryNotification(id.data);
    res.status(result.status).json({ message: result.message });
  } catch (error) { next(error); }
});

export default router;
