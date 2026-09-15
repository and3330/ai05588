import { Router, type IRouter, type Request, type Response, type NextFunction } from "express";
import { db } from "@workspace/db";
import {
  usersTable,
  lessonsTable,
  lessonProgressTable,
  purchasesTable,
  ordersTable,
} from "@workspace/db/schema";
import { eq, desc, sql, and, or } from "drizzle-orm";
import { getArkChatClient, ARK_CHAT_MODEL } from "../lib/ark-client";
import {
  getPageInfo as mcGetPageInfo,
  getTags as mcGetTags,
  getCustomFields as mcGetFields,
  getFlows as mcGetFlows,
  findSubscriberByEmail as mcFindByEmail,
  findSubscriberByPhone as mcFindByPhone,
  addTagByName as mcAddTagByName,
  setFieldByName as mcSetFieldByName,
  sendFlow as mcSendFlow,
  sendText as mcSendText,
  isManychatEnabled,
  clearManychatCache,
} from "../lib/manychat-api";

const router: IRouter = Router();

function requireKey(req: Request, res: Response, next: NextFunction): void {
  const expected = process.env.MANYCHAT_API_KEY;
  if (!expected) {
    res.status(503).json({ found: false, reply: "客服系統尚未設定 API 金鑰，請聯繫管理員。" });
    return;
  }
  const header = req.headers.authorization || "";
  const provided = header.startsWith("Bearer ")
    ? header.slice(7).trim()
    : (req.headers["x-api-key"] as string | undefined)?.trim() || "";
  if (!provided || provided !== expected) {
    res.status(401).json({ found: false, reply: "未授權的請求。" });
    return;
  }
  next();
}

router.use("/manychat", requireKey);

function pickIdentifier(req: Request): { email?: string; phone?: string } {
  const email =
    (req.query.email as string) ||
    (req.body?.email as string) ||
    (req.body?.user_email as string) ||
    "";
  const phoneRaw =
    (req.query.phone as string) ||
    (req.body?.phone as string) ||
    (req.body?.user_phone as string) ||
    "";
  return {
    email: email.trim().toLowerCase() || undefined,
    phone: phoneRaw.trim() || undefined,
  };
}

async function findUser(email?: string, phone?: string) {
  if (!email && !phone) return null;
  const conds = [];
  if (email) conds.push(eq(usersTable.email, email));
  if (phone) conds.push(eq(usersTable.phone, phone));
  const [user] = await db
    .select()
    .from(usersTable)
    .where(or(...conds))
    .limit(1);
  return user || null;
}

router.get("/manychat/health", (_req, res) => {
  res.json({ ok: true, service: "noncodingai-manychat-api", version: "1.0.0", time: new Date().toISOString() });
});

// ────────────────────────────────────────────────────────────
// 1. Student lookup — basic info
// ────────────────────────────────────────────────────────────
router.get("/manychat/student/lookup", async (req, res) => {
  try {
    const { email, phone } = pickIdentifier(req);
    const user = await findUser(email, phone);
    if (!user) {
      res.json({ found: false, reply: "查無此學員，請確認您是否使用註冊時的 Email。" });
      return;
    }
    res.json({
      found: true,
      name: user.name,
      email: user.email,
      phone: user.phone || "",
      credits: user.credits,
      isActive: user.isActive,
      reply: `${user.name} 同學您好！您目前帳號狀態：${user.isActive ? "已啟用" : "未啟用"}，剩餘積分 ${user.credits} 點。`,
    });
  } catch (err) {
    console.error("ManyChat lookup error:", err);
    res.status(500).json({ found: false, reply: "系統忙碌中，請稍後再試。" });
  }
});

// ────────────────────────────────────────────────────────────
// 2. Course progress
// ────────────────────────────────────────────────────────────
router.get("/manychat/student/progress", async (req, res) => {
  try {
    const { email, phone } = pickIdentifier(req);
    const user = await findUser(email, phone);
    if (!user) {
      res.json({ found: false, reply: "查無此學員，請確認 Email 是否正確。" });
      return;
    }

    const [{ totalLessons } = { totalLessons: 0 }] = await db
      .select({ totalLessons: sql<number>`count(*)::int` })
      .from(lessonsTable);

    const [{ doneLessons } = { doneLessons: 0 }] = await db
      .select({ doneLessons: sql<number>`count(*)::int` })
      .from(lessonProgressTable)
      .where(eq(lessonProgressTable.userId, user.id));

    const completedIds = await db
      .select({ lessonId: lessonProgressTable.lessonId })
      .from(lessonProgressTable)
      .where(eq(lessonProgressTable.userId, user.id));
    const completedSet = new Set(completedIds.map((r) => r.lessonId));

    const allLessons = await db
      .select({ id: lessonsTable.id, lessonNumber: lessonsTable.lessonNumber, title: lessonsTable.title })
      .from(lessonsTable)
      .orderBy(lessonsTable.lessonNumber);

    const nextLesson = allLessons.find((l) => !completedSet.has(l.id));
    const percent = totalLessons > 0 ? Math.round((doneLessons / totalLessons) * 100) : 0;

    res.json({
      found: true,
      name: user.name,
      done: doneLessons,
      total: totalLessons,
      percent,
      nextLessonNumber: nextLesson?.lessonNumber ?? null,
      nextLessonTitle: nextLesson?.title ?? null,
      reply: nextLesson
        ? `${user.name} 同學，您已完成 ${doneLessons}/${totalLessons} 堂（${percent}%）。下一堂：第 ${nextLesson.lessonNumber} 堂《${nextLesson.title}》，加油！`
        : `${user.name} 同學，恭喜您已完成全部 ${totalLessons} 堂課！🎉`,
    });
  } catch (err) {
    console.error("ManyChat progress error:", err);
    res.status(500).json({ found: false, reply: "系統忙碌中，請稍後再試。" });
  }
});

// ────────────────────────────────────────────────────────────
// 3. Recent orders
// ────────────────────────────────────────────────────────────
router.get("/manychat/student/orders", async (req, res) => {
  try {
    const { email, phone } = pickIdentifier(req);
    const user = await findUser(email, phone);
    if (!user) {
      res.json({ found: false, reply: "查無此學員。" });
      return;
    }

    const purchases = await db
      .select({
        id: purchasesTable.id,
        productName: purchasesTable.productName,
        amount: purchasesTable.amount,
        status: purchasesTable.status,
        gateway: purchasesTable.paymentGateway,
        invoiceNo: purchasesTable.ecpayInvoiceNo,
        createdAt: purchasesTable.createdAt,
      })
      .from(purchasesTable)
      .where(eq(purchasesTable.userId, user.id))
      .orderBy(desc(purchasesTable.createdAt))
      .limit(5);

    const topups = await db
      .select({
        orderNumber: ordersTable.orderNumber,
        productName: ordersTable.productName,
        amount: ordersTable.amount,
        status: ordersTable.status,
        createdAt: ordersTable.createdAt,
      })
      .from(ordersTable)
      .where(eq(ordersTable.userId, user.id))
      .orderBy(desc(ordersTable.createdAt))
      .limit(5);

    const statusZh = (s: string) =>
      ({ pending: "待付款", completed: "已完成", paid: "已付款", failed: "失敗", refunded: "已退款" } as Record<string, string>)[s] || s;

    const lines: string[] = [];
    if (purchases.length) {
      lines.push("【課程訂單】");
      purchases.forEach((p) => {
        lines.push(`・${p.productName.slice(0, 24)} NT$${p.amount} - ${statusZh(p.status)}${p.invoiceNo ? `（發票 ${p.invoiceNo}）` : ""}`);
      });
    }
    if (topups.length) {
      lines.push("【積分充值】");
      topups.forEach((t) => {
        lines.push(`・${t.productName} NT$${t.amount} - ${statusZh(t.status)}`);
      });
    }
    if (!lines.length) lines.push("您目前沒有任何訂單紀錄。");

    res.json({
      found: true,
      name: user.name,
      purchases,
      topups,
      reply: `${user.name} 同學的最近訂單：\n${lines.join("\n")}`,
    });
  } catch (err) {
    console.error("ManyChat orders error:", err);
    res.status(500).json({ found: false, reply: "系統忙碌中，請稍後再試。" });
  }
});

// ────────────────────────────────────────────────────────────
// 4. Lesson catalog (public-ish, useful for "課表" intent)
// ────────────────────────────────────────────────────────────
router.get("/manychat/lessons", async (_req, res) => {
  try {
    const lessons = await db
      .select({
        lessonNumber: lessonsTable.lessonNumber,
        title: lessonsTable.title,
        summary: lessonsTable.summary,
        duration: lessonsTable.duration,
        unlocked: lessonsTable.unlocked,
      })
      .from(lessonsTable)
      .orderBy(lessonsTable.lessonNumber);

    const list = lessons.map((l) => `第 ${l.lessonNumber} 堂《${l.title}》 ${l.duration}`).join("\n");
    res.json({
      total: lessons.length,
      lessons,
      reply: `課程一共 ${lessons.length} 堂：\n${list}`,
    });
  } catch (err) {
    console.error("ManyChat lessons error:", err);
    res.status(500).json({ reply: "系統忙碌中，請稍後再試。" });
  }
});

// ────────────────────────────────────────────────────────────
// 5. AI Q&A — main "smart reply" endpoint
// ────────────────────────────────────────────────────────────
const SYSTEM_PROMPT = `你是 AI大學|AI University 的線上客服助理（中文，繁體）。
你的工作：用親切、簡短、有條理的方式回答學員/潛在學員的問題。

【課程基本資訊】
- 課名：AI創業家｜用AI打造你的第一個賺錢系統
- 老師：ANDY 小安老師
- 內容：17 堂影音課，4 大階段，從定位到自動賺錢系統
- 售價：NT$9,800（優惠價，原價 29,600）
- 包含：完整影音、模板包、AI 自動化教學、API 套件、學員社群、1V1 解答、學不會免費重修
- 平台：noncodingai.com（學員後台、購課、諮詢、積分充值）

【金流】
- 信用卡：Stripe / Airwallex
- 無卡分期：PAY4U
- 海外卡支援：Airwallex（多幣別）
- 電子發票：自動由 ECPay 開立

【常見問答原則】
1. 付款失敗 → 引導改用其他金流（Airwallex/PAY4U）或聯繫客服
2. 退費 → 契約訂立後 7 天內，且僅觀看第一堂、未開通第二堂、未使用諮詢服務者可退；超過 7 天或不符條件則依購課合約處理
3. 課程內容 → 簡單說明後鼓勵到平台觀看
4. 技術問題 → 請對方提供帳號 Email，必要時轉專人處理
5. 不確定的事 → 不要編造，請對方等候專人回覆

回覆務必：
- 用繁體中文
- 100 字以內，必要時分行
- 不要使用 Markdown 符號（** # 之類）
- 結尾可加 1 個適當的 emoji（最多 1 個）`;

router.post("/manychat/ask", async (req, res) => {
  try {
    const { email, phone } = pickIdentifier(req);
    const question = (req.body?.question as string) || (req.body?.message as string) || "";
    if (!question.trim()) {
      res.json({ reply: "請輸入您想詢問的問題，我會盡力回答 😊" });
      return;
    }

    let userContext = "（此用戶尚未提供 Email，無學員資料可參考）";
    const user = await findUser(email, phone);
    if (user) {
      const [{ done } = { done: 0 }] = await db
        .select({ done: sql<number>`count(*)::int` })
        .from(lessonProgressTable)
        .where(eq(lessonProgressTable.userId, user.id));
      const [{ total } = { total: 0 }] = await db
        .select({ total: sql<number>`count(*)::int` })
        .from(lessonsTable);
      const [latestPurchase] = await db
        .select({ status: purchasesTable.status, productName: purchasesTable.productName, createdAt: purchasesTable.createdAt })
        .from(purchasesTable)
        .where(eq(purchasesTable.userId, user.id))
        .orderBy(desc(purchasesTable.createdAt))
        .limit(1);
      userContext = `學員姓名：${user.name}\n帳號狀態：${user.isActive ? "已啟用" : "未啟用"}\n剩餘積分：${user.credits}\n課程進度：${done}/${total}${latestPurchase ? `\n最新訂單：${latestPurchase.productName} - ${latestPurchase.status}` : ""}`;
    }

    const ark = getArkChatClient();
    const completion = await ark.chat.completions.create({
      model: ARK_CHAT_MODEL,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "system", content: `【提問者資料】\n${userContext}` },
        { role: "user", content: question.trim() },
      ],
      max_tokens: 500,
      temperature: 0.4,
    });

    const reply =
      completion.choices?.[0]?.message?.content?.trim() ||
      "抱歉，我目前無法回答這個問題，已通知客服稍後與您聯繫。";

    res.json({
      reply,
      matched_user: !!user,
      user_name: user?.name || null,
    });
  } catch (err) {
    console.error("ManyChat ask error:", err);
    res.status(500).json({
      reply: "系統忙碌中，請稍後再試，或留下您的問題我們會盡快回覆 🙏",
    });
  }
});

// ════════════════════════════════════════════════════════════
// OUTBOUND endpoints — our platform → ManyChat (push direction)
// Same Bearer auth (MANYCHAT_API_KEY) so they're easy to call from
// internal admin tools or scripts. They use MANYCHAT_PAGE_TOKEN
// internally to talk to the ManyChat REST API.
// ════════════════════════════════════════════════════════════

router.get("/manychat/page/info", async (_req, res) => {
  if (!isManychatEnabled()) {
    res.status(503).json({ error: "MANYCHAT_PAGE_TOKEN not configured" });
    return;
  }
  const r = await mcGetPageInfo();
  res.status(r.status === "success" ? 200 : 502).json(r);
});

router.get("/manychat/page/resources", async (_req, res) => {
  const [tags, fields, flows] = await Promise.all([mcGetTags(), mcGetFields(), mcGetFlows()]);
  res.json({ tags, customFields: fields, flows });
});

router.post("/manychat/page/cache/clear", (_req, res) => {
  clearManychatCache();
  res.json({ ok: true });
});

router.get("/manychat/subscriber/find", async (req, res) => {
  const { email, phone } = pickIdentifier(req);
  if (!email && !phone) {
    res.status(400).json({ error: "email or phone required" });
    return;
  }
  let sub = email ? await mcFindByEmail(email) : null;
  if (!sub && phone) sub = await mcFindByPhone(phone);
  res.json({ found: !!sub, subscriber: sub });
});

router.post("/manychat/subscriber/tag", async (req, res) => {
  const subscriberId = String(req.body?.subscriber_id || "");
  const tagName = String(req.body?.tag_name || "");
  if (!subscriberId || !tagName) {
    res.status(400).json({ error: "subscriber_id and tag_name required" });
    return;
  }
  const r = await mcAddTagByName(subscriberId, tagName);
  res.json(r);
});

router.post("/manychat/subscriber/field", async (req, res) => {
  const subscriberId = String(req.body?.subscriber_id || "");
  const fieldName = String(req.body?.field_name || "");
  const fieldValue = req.body?.field_value;
  if (!subscriberId || !fieldName) {
    res.status(400).json({ error: "subscriber_id and field_name required" });
    return;
  }
  const r = await mcSetFieldByName(subscriberId, fieldName, fieldValue);
  res.json(r);
});

router.post("/manychat/send/flow", async (req, res) => {
  const subscriberId = String(req.body?.subscriber_id || "");
  const flowNs = String(req.body?.flow_ns || "");
  if (!subscriberId || !flowNs) {
    res.status(400).json({ error: "subscriber_id and flow_ns required" });
    return;
  }
  const r = await mcSendFlow(subscriberId, flowNs);
  res.json(r);
});

router.post("/manychat/send/text", async (req, res) => {
  const subscriberId = String(req.body?.subscriber_id || "");
  const text = String(req.body?.text || "");
  const messageTag = req.body?.message_tag ? String(req.body.message_tag) : undefined;
  if (!subscriberId || !text) {
    res.status(400).json({ error: "subscriber_id and text required" });
    return;
  }
  const r = await mcSendText(subscriberId, text, "fb", messageTag);
  res.json(r);
});

export default router;
