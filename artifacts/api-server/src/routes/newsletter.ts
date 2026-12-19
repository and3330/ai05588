import { Router, type Request, type Response, type NextFunction, type IRouter } from "express";
import { db } from "@workspace/db";
import {
  usersTable,
  newsletterSubscribersTable,
  newsletterCampaignsTable,
  newsletterSendLogsTable,
  newsletterSequencesTable,
  newsletterSequenceStepsTable,
  newsletterSequenceEnrollmentsTable,
} from "@workspace/db/schema";
import { eq, and, desc, sql, inArray, like, or } from "drizzle-orm";
import { syncCourseStudentTags } from "../lib/courseStudentTags";
import { campaignAudience, cronSecretMatches, driveCampaign, getResend, runNewsletterTick } from "../lib/newsletterSend";
import {
  enrollSubscribers, escapeHtml, renderSequenceHtml, renderSequenceSubject, resendSender,
  unsubscribeUrl, type EnrollTarget,
} from "../lib/newsletterSequence";
import { unsubscribePage, unsubscribeToken, verifyUnsubscribeToken } from "../lib/newsletterUnsubscribe";
import { courseAudienceMembers, existingCourseIds, listAudienceCourses, parseCourseIds, splitCourseAudience } from "../lib/newsletterCourseAudience";

const router: IRouter = Router();

async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const userId = req.session.userId;
  if (!userId) { res.status(401).json({ message: "未登入" }); return; }
  const [user] = await db.select({ role: usersTable.role }).from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (!user || user.role !== "admin") { res.status(403).json({ message: "沒有管理員權限" }); return; }
  next();
}


/**
 * Public unsubscribe link from a newsletter. No login: the signed token names the subscriber.
 * GET only shows a confirm page, because mail scanners open every link in a message;
 * POST does the unsubscribe, both from that page and from a mail app's one-click button.
 */
function sendUnsubscribePage(res: Response, status: number, html: string) {
  res.status(status).set({
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer",
    "X-Robots-Tag": "noindex, nofollow",
  }).send(html);
}

router.get("/newsletter/unsubscribe", (req, res) => {
  const id = verifyUnsubscribeToken(req.query.t);
  if (id === null) { sendUnsubscribePage(res, 400, unsubscribePage("invalid")); return; }
  sendUnsubscribePage(res, 200, unsubscribePage("confirm", unsubscribeToken(id)));
});

router.post("/newsletter/unsubscribe", async (req, res) => {
  const id = verifyUnsubscribeToken(req.query.t);
  if (id === null) { sendUnsubscribePage(res, 400, unsubscribePage("invalid")); return; }
  try {
    // Someone already unsubscribed keeps their original date; a deleted subscriber is simply gone.
    await db.update(newsletterSubscribersTable)
      .set({ status: "unsubscribed", unsubscribedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(newsletterSubscribersTable.id, id), sql`${newsletterSubscribersTable.status} <> 'unsubscribed'`));
    // Unsubscribing also takes the person out of every automatic sequence at once.
    await db.update(newsletterSequenceEnrollmentsTable).set({ status: "cancelled", nextSendAt: null })
      .where(and(eq(newsletterSequenceEnrollmentsTable.subscriberId, id), inArray(newsletterSequenceEnrollmentsTable.status, ["active", "paused"])));
    sendUnsubscribePage(res, 200, unsubscribePage("done"));
  } catch (err) {
    console.error("Newsletter unsubscribe error:", err instanceof Error ? err.name : "UnknownError");
    res.status(500).set("Content-Type", "text/plain; charset=utf-8").send("暫時無法處理，請稍後再試。");
  }
});

router.get("/newsletter/subscribers", requireAdmin, async (req, res) => {
  try {
    const tag = req.query.tag as string | undefined;
    const status = req.query.status as string | undefined;
    const search = req.query.search as string | undefined;

    let query = db.select().from(newsletterSubscribersTable).orderBy(desc(newsletterSubscribersTable.createdAt));
    const conditions: any[] = [];
    if (status) conditions.push(eq(newsletterSubscribersTable.status, status as any));
    if (search) {
      conditions.push(
        or(
          like(newsletterSubscribersTable.email, `%${search}%`),
          like(newsletterSubscribersTable.name, `%${search}%`)
        )
      );
    }

    let subscribers;
    if (conditions.length > 0) {
      subscribers = await db.select().from(newsletterSubscribersTable)
        .where(and(...conditions))
        .orderBy(desc(newsletterSubscribersTable.createdAt));
    } else {
      subscribers = await db.select().from(newsletterSubscribersTable)
        .orderBy(desc(newsletterSubscribersTable.createdAt));
    }

    if (tag) {
      subscribers = subscribers.filter((s: any) => s.tags && s.tags.includes(tag));
    }

    res.json(subscribers);
  } catch (err) {
    console.error("Get subscribers error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/newsletter/subscribers", requireAdmin, async (req, res) => {
  try {
    const { email, name, tags, source } = req.body;
    if (!email) { res.status(400).json({ message: "Email 為必填" }); return; }

    const existing = await db.select().from(newsletterSubscribersTable)
      .where(eq(newsletterSubscribersTable.email, email.toLowerCase().trim())).limit(1);
    if (existing.length > 0) {
      res.status(400).json({ message: "此 Email 已存在" });
      return;
    }

    const [sub] = await db.insert(newsletterSubscribersTable).values({
      email: email.toLowerCase().trim(),
      name: name || null,
      tags: tags || [],
      source: source || "manual",
    }).returning();

    res.json(sub);
  } catch (err) {
    console.error("Add subscriber error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.patch("/newsletter/subscribers/:id", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(String(req.params.id));
    const { email, name, tags, status } = req.body;
    const updates: any = { updatedAt: new Date() };
    if (email !== undefined) updates.email = email.toLowerCase().trim();
    if (name !== undefined) updates.name = name;
    if (tags !== undefined) updates.tags = tags;
    if (status !== undefined) {
      updates.status = status;
      if (status === "unsubscribed") updates.unsubscribedAt = new Date();
      if (status === "subscribed") updates.unsubscribedAt = null;
    }

    const [updated] = await db.update(newsletterSubscribersTable)
      .set(updates).where(eq(newsletterSubscribersTable.id, id)).returning();
    res.json(updated);
  } catch (err) {
    console.error("Update subscriber error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.delete("/newsletter/subscribers/:id", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(String(req.params.id));
    await db.delete(newsletterSubscribersTable).where(eq(newsletterSubscribersTable.id, id));
    res.json({ success: true });
  } catch (err) {
    console.error("Delete subscriber error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/newsletter/subscribers/batch-update", requireAdmin, async (req, res) => {
  try {
    const { ids, action, tags, status } = req.body;
    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      res.status(400).json({ message: "請選擇訂閱者" }); return;
    }

    if (action === "delete") {
      await db.delete(newsletterSubscribersTable).where(inArray(newsletterSubscribersTable.id, ids));
      res.json({ success: true, message: `已刪除 ${ids.length} 位訂閱者` });
      return;
    }

    if (action === "update-status" && status) {
      const updates: any = { status, updatedAt: new Date() };
      if (status === "unsubscribed") updates.unsubscribedAt = new Date();
      if (status === "subscribed") updates.unsubscribedAt = null;
      await db.update(newsletterSubscribersTable).set(updates).where(inArray(newsletterSubscribersTable.id, ids));
      res.json({ success: true, message: `已更新 ${ids.length} 位訂閱者狀態` });
      return;
    }

    if (action === "add-tags" && tags && tags.length > 0) {
      const subscribers = await db.select().from(newsletterSubscribersTable).where(inArray(newsletterSubscribersTable.id, ids));
      for (const sub of subscribers) {
        const currentTags = (sub.tags as string[]) || [];
        const newTags = [...new Set([...currentTags, ...tags])];
        await db.update(newsletterSubscribersTable)
          .set({ tags: newTags, updatedAt: new Date() })
          .where(eq(newsletterSubscribersTable.id, sub.id));
      }
      res.json({ success: true, message: `已為 ${ids.length} 位訂閱者加上標籤` });
      return;
    }

    if (action === "remove-tags" && tags && tags.length > 0) {
      const subscribers = await db.select().from(newsletterSubscribersTable).where(inArray(newsletterSubscribersTable.id, ids));
      for (const sub of subscribers) {
        const currentTags = (sub.tags as string[]) || [];
        const newTags = currentTags.filter((t: string) => !tags.includes(t));
        await db.update(newsletterSubscribersTable)
          .set({ tags: newTags, updatedAt: new Date() })
          .where(eq(newsletterSubscribersTable.id, sub.id));
      }
      res.json({ success: true, message: `已移除 ${ids.length} 位訂閱者的標籤` });
      return;
    }

    res.status(400).json({ message: "無效操作" });
  } catch (err) {
    console.error("Batch update error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/newsletter/subscribers/import", requireAdmin, async (req, res) => {
  try {
    const { subscribers, tags, source } = req.body;
    if (!subscribers || !Array.isArray(subscribers)) {
      res.status(400).json({ message: "資料格式錯誤" }); return;
    }

    let imported = 0;
    let skipped = 0;
    let errors = 0;

    for (const sub of subscribers) {
      const email = (sub.email || "").toLowerCase().trim();
      if (!email || !email.includes("@")) { errors++; continue; }

      try {
        const existing = await db.select({ id: newsletterSubscribersTable.id })
          .from(newsletterSubscribersTable)
          .where(eq(newsletterSubscribersTable.email, email)).limit(1);

        if (existing.length > 0) {
          skipped++;
          if (tags && tags.length > 0) {
            const [current] = await db.select({ tags: newsletterSubscribersTable.tags })
              .from(newsletterSubscribersTable).where(eq(newsletterSubscribersTable.id, existing[0].id));
            const currentTags = (current?.tags as string[]) || [];
            const merged = [...new Set([...currentTags, ...tags])];
            await db.update(newsletterSubscribersTable)
              .set({ tags: merged, updatedAt: new Date() })
              .where(eq(newsletterSubscribersTable.id, existing[0].id));
          }
          continue;
        }

        await db.insert(newsletterSubscribersTable).values({
          email,
          name: sub.name || null,
          tags: tags || [],
          source: source || "csv_import",
        });
        imported++;
      } catch {
        errors++;
      }
    }

    res.json({ imported, skipped, errors, total: subscribers.length });
  } catch (err) {
    console.error("Import subscribers error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/newsletter/subscribers/sync-students", requireAdmin, async (_req, res) => {
  try {
    const students = await db.select({
      id: usersTable.id,
      email: usersTable.email,
      name: usersTable.name,
    }).from(usersTable);

    let synced = 0;
    let skipped = 0;

    for (const student of students) {
      const email = student.email.toLowerCase().trim();
      const existing = await db.select({ id: newsletterSubscribersTable.id })
        .from(newsletterSubscribersTable)
        .where(eq(newsletterSubscribersTable.email, email)).limit(1);

      if (existing.length > 0) {
        skipped++;
        const [current] = await db.select({ tags: newsletterSubscribersTable.tags })
          .from(newsletterSubscribersTable).where(eq(newsletterSubscribersTable.id, existing[0].id));
        const currentTags = (current?.tags as string[]) || [];
        if (!currentTags.includes("學員")) {
          await db.update(newsletterSubscribersTable)
            .set({ tags: [...currentTags, "學員"], userId: student.id, updatedAt: new Date() })
            .where(eq(newsletterSubscribersTable.id, existing[0].id));
        }
        continue;
      }

      await db.insert(newsletterSubscribersTable).values({
        email,
        name: student.name,
        tags: ["學員"],
        source: "student_sync",
        userId: student.id,
      });
      synced++;
    }

    res.json({ synced, skipped, total: students.length });
  } catch (err) {
    console.error("Sync students error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

// 幫每門課的付款學員貼上「學員：<課程名稱>」標籤，發電子報時可以只選某門課的學員。
router.post("/newsletter/subscribers/sync-course-students", requireAdmin, async (_req, res) => {
  try {
    res.json(await db.transaction(tx => syncCourseStudentTags(tx)));
  } catch (err) {
    console.error("Sync course students error:", err instanceof Error ? err.message : err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/newsletter/subscribers/sync-seminar", requireAdmin, async (_req, res) => {
  try {
    const { referralTrackingTable } = await import("@workspace/db/schema");
    const registrations = await db.select({
      email: referralTrackingTable.email,
      source: referralTrackingTable.source,
    }).from(referralTrackingTable);

    let synced = 0;
    let skipped = 0;

    for (const reg of registrations) {
      if (!reg.email) continue;
      const email = reg.email.toLowerCase().trim();

      const existing = await db.select({ id: newsletterSubscribersTable.id })
        .from(newsletterSubscribersTable)
        .where(eq(newsletterSubscribersTable.email, email)).limit(1);

      if (existing.length > 0) {
        skipped++;
        const [current] = await db.select({ tags: newsletterSubscribersTable.tags })
          .from(newsletterSubscribersTable).where(eq(newsletterSubscribersTable.id, existing[0].id));
        const currentTags = (current?.tags as string[]) || [];
        if (!currentTags.includes("說明會")) {
          await db.update(newsletterSubscribersTable)
            .set({ tags: [...currentTags, "說明會"], updatedAt: new Date() })
            .where(eq(newsletterSubscribersTable.id, existing[0].id));
        }
        continue;
      }

      await db.insert(newsletterSubscribersTable).values({
        email,
        tags: ["說明會"],
        source: "seminar_registration",
      });
      synced++;
    }

    res.json({ synced, skipped, total: registrations.length });
  } catch (err) {
    console.error("Sync seminar error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/newsletter/subscriber-tags", requireAdmin, async (_req, res) => {
  try {
    const subscribers = await db.select({ tags: newsletterSubscribersTable.tags }).from(newsletterSubscribersTable);
    const tagSet = new Set<string>();
    for (const s of subscribers) {
      if (s.tags) (s.tags as string[]).forEach((t: string) => tagSet.add(t));
    }
    res.json([...tagSet].sort());
  } catch (err) {
    console.error("Get tags error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

/** Courses a campaign can be aimed at, with how many members own each right now. */
router.get("/newsletter/audience-courses", requireAdmin, async (_req, res) => {
  try {
    res.json(await listAudienceCourses());
  } catch (err) {
    console.error("Audience courses error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

/** Who a "by course" campaign would reach if it were sent now. */
router.get("/newsletter/course-audience", requireAdmin, async (req, res) => {
  try {
    const courseIds = parseCourseIds(req.query.courseIds);
    if (!courseIds) { res.status(400).json({ message: "課程格式不正確" }); return; }
    const { recipients, optedOut } = splitCourseAudience(await courseAudienceMembers(courseIds));
    res.json({
      total: recipients.length,
      optedOut: optedOut.length,
      recipients: recipients.map(m => ({ userId: m.userId, name: m.name, email: m.email })),
    });
  } catch (err) {
    console.error("Course audience error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

/** Course ids from a campaign form: null when malformed or naming a course that does not exist. */
async function campaignCourseIds(value: unknown): Promise<number[] | null> {
  const ids = parseCourseIds(value);
  if (!ids) return null;
  if (ids.length && (await existingCourseIds(ids)).length !== ids.length) return null;
  return ids;
}

router.get("/newsletter/campaigns", requireAdmin, async (_req, res) => {
  try {
    const campaigns = await db.select().from(newsletterCampaignsTable)
      .orderBy(desc(newsletterCampaignsTable.createdAt));
    res.json(campaigns);
  } catch (err) {
    console.error("Get campaigns error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/newsletter/campaigns", requireAdmin, async (req, res) => {
  try {
    const { name, subject, fromName, fromEmail, replyTo, htmlContent, targetTags } = req.body;
    if (!name || !subject) { res.status(400).json({ message: "名稱和主旨為必填" }); return; }
    const targetCourseIds = await campaignCourseIds(req.body.targetCourseIds);
    if (!targetCourseIds) { res.status(400).json({ message: "選擇的課程不存在" }); return; }

    const [campaign] = await db.insert(newsletterCampaignsTable).values({
      name,
      subject,
      fromName: fromName || "AI大學|AI University",
      fromEmail: fromEmail || "onboarding@resend.dev",
      replyTo: replyTo || "Service@cms-edu.com",
      htmlContent: htmlContent || "",
      // Courses and tags are two separate ways to pick recipients; courses win.
      targetTags: targetCourseIds.length ? [] : targetTags || [],
      targetCourseIds,
    }).returning();

    res.json(campaign);
  } catch (err) {
    console.error("Create campaign error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/newsletter/campaigns/:id", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(String(req.params.id));
    const [campaign] = await db.select().from(newsletterCampaignsTable)
      .where(eq(newsletterCampaignsTable.id, id));
    if (!campaign) { res.status(404).json({ message: "找不到活動" }); return; }
    res.json(campaign);
  } catch (err) {
    console.error("Get campaign error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.patch("/newsletter/campaigns/:id", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(String(req.params.id));
    const { name, subject, fromName, fromEmail, replyTo, htmlContent, targetTags } = req.body;
    const updates: any = { updatedAt: new Date() };
    if (name !== undefined) updates.name = name;
    if (subject !== undefined) updates.subject = subject;
    if (fromName !== undefined) updates.fromName = fromName;
    if (fromEmail !== undefined) updates.fromEmail = fromEmail;
    if (replyTo !== undefined) updates.replyTo = replyTo;
    if (htmlContent !== undefined) updates.htmlContent = htmlContent;
    if (targetTags !== undefined) updates.targetTags = targetTags;
    if (req.body.targetCourseIds !== undefined) {
      const targetCourseIds = await campaignCourseIds(req.body.targetCourseIds);
      if (!targetCourseIds) { res.status(400).json({ message: "選擇的課程不存在" }); return; }
      updates.targetCourseIds = targetCourseIds;
      if (targetCourseIds.length) updates.targetTags = [];
    }

    const [updated] = await db.update(newsletterCampaignsTable)
      .set(updates).where(eq(newsletterCampaignsTable.id, id)).returning();
    res.json(updated);
  } catch (err) {
    console.error("Update campaign error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.delete("/newsletter/campaigns/:id", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(String(req.params.id));
    await db.delete(newsletterCampaignsTable).where(eq(newsletterCampaignsTable.id, id));
    res.json({ success: true });
  } catch (err) {
    console.error("Delete campaign error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/newsletter/campaigns/:id/send", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(String(req.params.id));
    if (!getResend()) { res.status(500).json({ message: "郵件服務未設定" }); return; }

    const updated = await db.update(newsletterCampaignsTable)
      .set({ status: "sending", updatedAt: new Date() })
      .where(and(eq(newsletterCampaignsTable.id, id), or(eq(newsletterCampaignsTable.status, "draft"), eq(newsletterCampaignsTable.status, "scheduled"))))
      .returning();
    if (updated.length === 0) {
      const [existing] = await db.select({ status: newsletterCampaignsTable.status }).from(newsletterCampaignsTable).where(eq(newsletterCampaignsTable.id, id));
      if (!existing) { res.status(404).json({ message: "找不到活動" }); return; }
      res.status(400).json({ message: "此活動已發送或正在發送中" }); return;
    }

    const { total } = await campaignAudience(updated[0]);
    res.json({ message: "開始發送", totalRecipients: total });
    // Runs past the response; if the process stops, the scheduler resumes it.
    driveCampaign(id).catch(err => console.error("Send campaign error:", err));
  } catch (err) {
    console.error("Send campaign error:", err);
    if (!res.headersSent) res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/newsletter/campaigns/:id/cancel", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(String(req.params.id));
    const [existing] = await db.select().from(newsletterCampaignsTable).where(eq(newsletterCampaignsTable.id, id));
    if (!existing) { res.status(404).json({ message: "找不到活動" }); return; }
    if (existing.status !== "sending" && existing.status !== "scheduled") {
      res.status(400).json({ message: `此活動目前狀態為 ${existing.status}，無法取消` });
      return;
    }
    const sentCount = await db.select({ c: sql<number>`count(*)` }).from(newsletterSendLogsTable)
      .where(and(eq(newsletterSendLogsTable.campaignId, id), eq(newsletterSendLogsTable.status, "sent")));
    const failedCount = await db.select({ c: sql<number>`count(*)` }).from(newsletterSendLogsTable)
      .where(and(eq(newsletterSendLogsTable.campaignId, id), eq(newsletterSendLogsTable.status, "failed")));

    const [updated] = await db.update(newsletterCampaignsTable).set({
      status: "cancelled",
      totalSent: Number(sentCount[0]?.c ?? 0),
      totalFailed: Number(failedCount[0]?.c ?? 0),
      updatedAt: new Date(),
    }).where(eq(newsletterCampaignsTable.id, id)).returning();

    res.json({ message: "已取消發送", campaign: updated });
  } catch (err) {
    console.error("Cancel campaign error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/newsletter/campaigns/:id/schedule", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(String(req.params.id));
    const { scheduledAt } = req.body;
    const when = scheduledAt ? new Date(scheduledAt) : null;
    if (!when || Number.isNaN(when.getTime())) { res.status(400).json({ message: "請設定排程時間" }); return; }

    // An admin scheduling it in the back office is the approval.
    const [updated] = await db.update(newsletterCampaignsTable).set({
      status: "scheduled",
      scheduledAt: when,
      approvedAt: new Date(),
      approvedBy: req.session.userId ?? null,
      updatedAt: new Date(),
    }).where(and(eq(newsletterCampaignsTable.id, id), or(eq(newsletterCampaignsTable.status, "draft"), eq(newsletterCampaignsTable.status, "scheduled")))).returning();
    if (!updated) { res.status(400).json({ message: "只有草稿或已排程的電子報可以排程" }); return; }

    res.json(updated);
  } catch (err) {
    console.error("Schedule campaign error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

/** Approve a campaign an agent scheduled over MCP, so the scheduler will send it. */
router.post("/newsletter/campaigns/:id/approve", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(String(req.params.id));
    const [updated] = await db.update(newsletterCampaignsTable).set({
      approvedAt: new Date(),
      approvedBy: req.session.userId ?? null,
      updatedAt: new Date(),
    }).where(and(eq(newsletterCampaignsTable.id, id), eq(newsletterCampaignsTable.status, "scheduled"))).returning();
    if (!updated) { res.status(400).json({ message: "只有已排程的電子報可以確認" }); return; }
    res.json(updated);
  } catch (err) {
    console.error("Approve campaign error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

/**
 * Wake-up call for scheduled sending. The app runs on autoscale hosting, so an
 * outside cron should POST here every few minutes with the x-cron-secret header.
 */
router.post("/newsletter/cron/tick", async (req, res) => {
  if (!cronSecretMatches(req.get("x-cron-secret"))) { res.status(401).json({ message: "unauthorized" }); return; }
  try {
    res.json(await runNewsletterTick(45_000));
  } catch (err) {
    console.error("Newsletter cron error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/newsletter/campaigns/:id/logs", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(String(req.params.id));
    const logs = await db.select().from(newsletterSendLogsTable)
      .where(eq(newsletterSendLogsTable.campaignId, id))
      .orderBy(desc(newsletterSendLogsTable.sentAt));
    res.json(logs);
  } catch (err) {
    console.error("Get send logs error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/newsletter/sequences", requireAdmin, async (_req, res) => {
  try {
    const sequences = await db.select().from(newsletterSequencesTable)
      .orderBy(desc(newsletterSequencesTable.createdAt));
    res.json(sequences);
  } catch (err) {
    console.error("Get sequences error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/newsletter/sequences/:id", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(String(req.params.id));
    const [sequence] = await db.select().from(newsletterSequencesTable)
      .where(eq(newsletterSequencesTable.id, id));
    if (!sequence) { res.status(404).json({ message: "找不到序列" }); return; }

    const steps = await db.select().from(newsletterSequenceStepsTable)
      .where(eq(newsletterSequenceStepsTable.sequenceId, id))
      .orderBy(newsletterSequenceStepsTable.stepOrder);

    const enrollments = await db.select({
      id: newsletterSequenceEnrollmentsTable.id,
      subscriberId: newsletterSequenceEnrollmentsTable.subscriberId,
      currentStep: newsletterSequenceEnrollmentsTable.currentStep,
      status: newsletterSequenceEnrollmentsTable.status,
      nextSendAt: newsletterSequenceEnrollmentsTable.nextSendAt,
      attempts: newsletterSequenceEnrollmentsTable.attempts,
      lastError: newsletterSequenceEnrollmentsTable.lastError,
      startedAt: newsletterSequenceEnrollmentsTable.startedAt,
      completedAt: newsletterSequenceEnrollmentsTable.completedAt,
      email: newsletterSubscribersTable.email,
      name: newsletterSubscribersTable.name,
    })
      .from(newsletterSequenceEnrollmentsTable)
      .leftJoin(newsletterSubscribersTable, eq(newsletterSequenceEnrollmentsTable.subscriberId, newsletterSubscribersTable.id))
      .where(eq(newsletterSequenceEnrollmentsTable.sequenceId, id))
      .orderBy(desc(newsletterSequenceEnrollmentsTable.startedAt));

    const stepIds = steps.map(s => s.id);
    const sentRows = stepIds.length ? await db.select({
      stepId: newsletterSendLogsTable.sequenceStepId,
      sent: sql<number>`count(*) filter (where ${newsletterSendLogsTable.status} = 'sent')`,
      failed: sql<number>`count(*) filter (where ${newsletterSendLogsTable.status} = 'failed')`,
    }).from(newsletterSendLogsTable).where(inArray(newsletterSendLogsTable.sequenceStepId, stepIds))
      .groupBy(newsletterSendLogsTable.sequenceStepId) : [];
    const counts = new Map(sentRows.map(r => [r.stepId, r]));

    res.json({
      ...sequence,
      steps: steps.map(s => ({ ...s, sent: Number(counts.get(s.id)?.sent ?? 0), failed: Number(counts.get(s.id)?.failed ?? 0) })),
      enrollments,
    });
  } catch (err) {
    console.error("Get sequence error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/newsletter/sequences", requireAdmin, async (req, res) => {
  try {
    const { name, description } = req.body;
    if (!name) { res.status(400).json({ message: "名稱為必填" }); return; }
    const [seq] = await db.insert(newsletterSequencesTable).values({ name, description }).returning();
    res.json(seq);
  } catch (err) {
    console.error("Create sequence error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.patch("/newsletter/sequences/:id", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(String(req.params.id));
    const { name, description, isActive, autoEnroll, autoEnrollTags } = req.body;
    const updates: any = { updatedAt: new Date() };
    if (name !== undefined) updates.name = name;
    if (description !== undefined) updates.description = description;
    if (isActive !== undefined) updates.isActive = Boolean(isActive);
    if (autoEnrollTags !== undefined) {
      if (!Array.isArray(autoEnrollTags) || autoEnrollTags.some((t: unknown) => typeof t !== "string")) {
        res.status(400).json({ message: "標籤格式錯誤" }); return;
      }
      updates.autoEnrollTags = autoEnrollTags.map((t: string) => t.trim()).filter(Boolean);
    }
    if (autoEnroll !== undefined) {
      const [current] = await db.select({ autoEnroll: newsletterSequencesTable.autoEnroll })
        .from(newsletterSequencesTable).where(eq(newsletterSequencesTable.id, id));
      if (!current) { res.status(404).json({ message: "找不到序列" }); return; }
      updates.autoEnroll = Boolean(autoEnroll);
      // Only people who subscribe from now on are picked up; the clock restarts each time it is switched on.
      if (updates.autoEnroll && !current.autoEnroll) updates.autoEnrollSince = sql`now()`;
    }

    const [updated] = await db.update(newsletterSequencesTable)
      .set(updates).where(eq(newsletterSequencesTable.id, id)).returning();
    res.json(updated);
  } catch (err) {
    console.error("Update sequence error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.delete("/newsletter/sequences/:id", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(String(req.params.id));
    await db.delete(newsletterSequencesTable).where(eq(newsletterSequencesTable.id, id));
    res.json({ success: true });
  } catch (err) {
    console.error("Delete sequence error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/newsletter/sequences/:id/steps", requireAdmin, async (req, res) => {
  try {
    const sequenceId = parseInt(String(req.params.id));
    const { stepOrder, delayDays, subject, htmlContent } = req.body;
    if (!subject) { res.status(400).json({ message: "主旨為必填" }); return; }
    if (delayDays !== undefined && !validDelay(delayDays)) { res.status(400).json({ message: "延遲天數須為 0 到 365 的整數" }); return; }

    const [step] = await db.insert(newsletterSequenceStepsTable).values({
      sequenceId,
      stepOrder: stepOrder || 1,
      delayDays: delayDays ?? 1,
      subject,
      htmlContent: htmlContent || "",
    }).returning();
    res.json(step);
  } catch (err) {
    console.error("Add step error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.patch("/newsletter/sequences/steps/:id", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(String(req.params.id));
    const { stepOrder, delayDays, subject, htmlContent } = req.body;
    const updates: any = { updatedAt: new Date() };
    if (stepOrder !== undefined) updates.stepOrder = stepOrder;
    if (delayDays !== undefined) {
      if (!validDelay(delayDays)) { res.status(400).json({ message: "延遲天數須為 0 到 365 的整數" }); return; }
      updates.delayDays = delayDays;
    }
    if (subject !== undefined) updates.subject = subject;
    if (htmlContent !== undefined) updates.htmlContent = htmlContent;

    const [updated] = await db.update(newsletterSequenceStepsTable)
      .set(updates).where(eq(newsletterSequenceStepsTable.id, id)).returning();
    res.json(updated);
  } catch (err) {
    console.error("Update step error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.delete("/newsletter/sequences/steps/:id", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(String(req.params.id));
    await db.delete(newsletterSequenceStepsTable).where(eq(newsletterSequenceStepsTable.id, id));
    res.json({ success: true });
  } catch (err) {
    console.error("Delete step error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

function validDelay(value: unknown) {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 365;
}

/** Add existing subscribers to a sequence: by id, by tag, or everyone (which has to be asked for explicitly). */
router.post("/newsletter/sequences/:id/enroll", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(String(req.params.id));
    const { subscriberIds, tags, all } = req.body ?? {};
    let target: EnrollTarget;
    if (Array.isArray(subscriberIds) && subscriberIds.length && subscriberIds.every((n: unknown) => Number.isInteger(n))) target = { subscriberIds };
    else if (Array.isArray(tags) && tags.length && tags.every((t: unknown) => typeof t === "string")) target = { tags };
    else if (all === true) target = { all: true };
    else { res.status(400).json({ message: "請指定訂閱者、標籤，或選擇全部訂閱者" }); return; }

    const [sequence] = await db.select({ id: newsletterSequencesTable.id }).from(newsletterSequencesTable).where(eq(newsletterSequencesTable.id, id));
    if (!sequence) { res.status(404).json({ message: "找不到序列" }); return; }
    const [step] = await db.select({ id: newsletterSequenceStepsTable.id }).from(newsletterSequenceStepsTable)
      .where(eq(newsletterSequenceStepsTable.sequenceId, id)).limit(1);
    if (!step) { res.status(400).json({ message: "請先新增至少一個步驟" }); return; }
    res.json(await enrollSubscribers(id, target));
  } catch (err) {
    console.error("Enroll in sequence error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

/** Pause, resume or take one person out of a sequence. Resuming retries the current step at the next pass. */
router.patch("/newsletter/sequences/enrollments/:id", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(String(req.params.id));
    const status = req.body?.status;
    if (!["active", "paused", "cancelled"].includes(status)) { res.status(400).json({ message: "狀態錯誤" }); return; }
    const [current] = await db.select().from(newsletterSequenceEnrollmentsTable).where(eq(newsletterSequenceEnrollmentsTable.id, id));
    if (!current) { res.status(404).json({ message: "找不到入列記錄" }); return; }
    if (current.status === "completed") { res.status(400).json({ message: "已完成的記錄不能更改" }); return; }
    const updates: Record<string, unknown> = { status };
    if (status === "active") { updates.attempts = 0; updates.lastError = null; updates.nextSendAt = sql`(now() AT TIME ZONE 'UTC')`; }
    else updates.nextSendAt = null;
    const [updated] = await db.update(newsletterSequenceEnrollmentsTable).set(updates)
      .where(eq(newsletterSequenceEnrollmentsTable.id, id)).returning();
    res.json(updated);
  } catch (err) {
    console.error("Update enrollment error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

/** Send one step to a single address, exactly as a subscriber would get it, without enrolling anyone. */
router.post("/newsletter/sequences/steps/:id/test", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(String(req.params.id));
    const email = String(req.body?.email ?? "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { res.status(400).json({ message: "請輸入有效的 Email" }); return; }
    if (!getResend()) { res.status(500).json({ message: "郵件服務未設定" }); return; }
    const [step] = await db.select().from(newsletterSequenceStepsTable).where(eq(newsletterSequenceStepsTable.id, id));
    if (!step) { res.status(404).json({ message: "找不到步驟" }); return; }
    const person = { name: "測試收件人", email };
    // The link in a test mail belongs to nobody, so it cannot unsubscribe anyone.
    const link = unsubscribeUrl(0);
    try {
      await resendSender({ to: email, subject: `[測試] ${renderSequenceSubject(step.subject, person)}`, html: renderSequenceHtml(step.htmlContent, person, link), unsubscribeUrl: link });
    } catch (err: any) {
      res.status(502).json({ message: `寄送失敗：${err?.message || "未知錯誤"}` }); return;
    }
    res.json({ success: true });
  } catch (err) {
    console.error("Test sequence step error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/newsletter/stats", requireAdmin, async (_req, res) => {
  try {
    const [subscriberCount] = await db.select({ count: sql<number>`count(*)` })
      .from(newsletterSubscribersTable).where(eq(newsletterSubscribersTable.status, "subscribed"));
    const [campaignCount] = await db.select({ count: sql<number>`count(*)` })
      .from(newsletterCampaignsTable);
    const [sentCount] = await db.select({ count: sql<number>`count(*)` })
      .from(newsletterSendLogsTable).where(eq(newsletterSendLogsTable.status, "sent"));
    const [sequenceCount] = await db.select({ count: sql<number>`count(*)` })
      .from(newsletterSequencesTable);

    res.json({
      subscribers: Number(subscriberCount?.count || 0),
      campaigns: Number(campaignCount?.count || 0),
      emailsSent: Number(sentCount?.count || 0),
      sequences: Number(sequenceCount?.count || 0),
    });
  } catch (err) {
    console.error("Get stats error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/newsletter/campaigns/generate-content", requireAdmin, async (req: Request, res: Response) => {
  try {
    const { subject, brief } = req.body;
    if (!subject || !brief) {
      res.status(400).json({ message: "請提供主旨和內容描述" });
      return;
    }
    if (subject.length > 200) {
      res.status(400).json({ message: "主旨不可超過 200 字" });
      return;
    }
    if (brief.length > 2000) {
      res.status(400).json({ message: "內容描述不可超過 2000 字" });
      return;
    }

    const Anthropic = (await import("@anthropic-ai/sdk")).default;
    const client = new Anthropic({
      baseURL: process.env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL,
      apiKey: process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY,
    });

    const systemPrompt = `你是 AI大學|AI University 的電子報撰寫專家。品牌名稱：AI大學|AI University。課程：「AI創業家｜用AI打造你的第一個賺錢系統」。老師：ANDY 小安老師（鄭安廷）。
你的任務是根據用戶提供的郵件主旨和簡要描述，生成一封完整的 HTML 電子報郵件。

規則：
1. 使用繁體中文
2. 輸出純 HTML，使用 inline CSS 確保郵件相容性
3. 風格專業、溫暖、有說服力
4. 配色以品牌紫色(#7C3AED)和藍色(#3B82F6)為主，白色背景
5. 包含品牌 logo 區域、主標題、正文內容、CTA 按鈕、頁尾
6. CTA 按鈕連結使用 https://noncodingai.com
7. 頁尾包含：AI大學|AI University · Service@cms-edu.com
8. 郵件寬度 600px，居中排版，適合電子郵件客戶端
9. 只回傳 HTML 代碼，不要任何解釋文字
10. 不要使用 markdown 代碼區塊包裹，直接輸出 HTML`;

    const message = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 8192,
      messages: [
        {
          role: "user",
          content: `郵件主旨：${subject}\n\n內容描述：${brief}`,
        },
      ],
      system: systemPrompt,
    });

    const block = message.content[0];
    const html = block.type === "text" ? block.text : "";
    const cleanHtml = html.replace(/^```html\s*/i, "").replace(/```\s*$/, "").trim();
    res.json({ html: cleanHtml });
  } catch (err: any) {
    console.error("AI generate error:", err);
    res.status(500).json({ message: "AI 生成失敗，請稍後再試" });
  }
});

export default router;
