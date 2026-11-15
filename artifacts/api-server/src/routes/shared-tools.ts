import { Router, type Request, type Response, type NextFunction, type IRouter } from "express";
import { db } from "@workspace/db";
import {
  sharedAiToolsTable,
  sharedToolEarningsTable,
  usersTable,
  creditTransactionsTable,
} from "@workspace/db/schema";
import { eq, and, desc, sql } from "drizzle-orm";
import { ARK_TOOLS_MODEL, ARK_RESPONSES_URL } from "../lib/ark-client";
import { requirePaidMember } from "../lib/memberAccess";

const router: IRouter = Router();

const CREATOR_SHARE_RATIO = 0.7;
const PLATFORM_SHARE_RATIO = 0.3;

async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }
  try {
    const [user] = await db
      .select({ role: usersTable.role })
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .limit(1);
    if (!user || user.role !== "admin") {
      res.status(403).json({ message: "沒有管理員權限" });
      return;
    }
    next();
  } catch (err) {
    console.error("Admin check error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
}

router.get("/shared-tools/pool", async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }
  try {
    const tools = await db
      .select({
        id: sharedAiToolsTable.id,
        name: sharedAiToolsTable.name,
        description: sharedAiToolsTable.description,
        fields: sharedAiToolsTable.fields,
        pricePerUse: sharedAiToolsTable.pricePerUse,
        usageCount: sharedAiToolsTable.usageCount,
        creatorId: sharedAiToolsTable.creatorId,
        creatorName: usersTable.name,
        createdAt: sharedAiToolsTable.createdAt,
      })
      .from(sharedAiToolsTable)
      .leftJoin(usersTable, eq(sharedAiToolsTable.creatorId, usersTable.id))
      .where(eq(sharedAiToolsTable.status, "approved"))
      .orderBy(desc(sharedAiToolsTable.usageCount));

    res.json(tools);
  } catch (err) {
    console.error("Shared tools pool error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/shared-tools/pool/:id", async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      res.status(400).json({ message: "無效的 ID" });
      return;
    }
    const [tool] = await db
      .select({
        id: sharedAiToolsTable.id,
        name: sharedAiToolsTable.name,
        description: sharedAiToolsTable.description,
        systemPrompt: sharedAiToolsTable.systemPrompt,
        fields: sharedAiToolsTable.fields,
        pricePerUse: sharedAiToolsTable.pricePerUse,
        usageCount: sharedAiToolsTable.usageCount,
        creatorId: sharedAiToolsTable.creatorId,
        creatorName: usersTable.name,
        status: sharedAiToolsTable.status,
      })
      .from(sharedAiToolsTable)
      .leftJoin(usersTable, eq(sharedAiToolsTable.creatorId, usersTable.id))
      .where(eq(sharedAiToolsTable.id, id))
      .limit(1);

    if (!tool || tool.status !== "approved") {
      res.status(404).json({ message: "找不到此助手" });
      return;
    }
    res.json(tool);
  } catch (err) {
    console.error("Shared tool detail error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/shared-tools/pool/:id/use", async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  const toolId = parseInt(req.params.id, 10);
  if (isNaN(toolId)) {
    res.status(400).json({ message: "無效的 ID" });
    return;
  }

  const { inputs } = req.body;
  if (!inputs || typeof inputs !== "object") {
    res.status(400).json({ message: "請提供輸入資料" });
    return;
  }

  try {
    const [tool] = await db
      .select()
      .from(sharedAiToolsTable)
      .where(and(eq(sharedAiToolsTable.id, toolId), eq(sharedAiToolsTable.status, "approved")))
      .limit(1);

    if (!tool) {
      res.status(404).json({ message: "找不到此助手" });
      return;
    }

    const price = tool.pricePerUse;
    const userId = req.session.userId;

    const arkApiKey = process.env.ARK_API_KEY;
    if (!arkApiKey) {
      res.status(500).json({ message: "AI 服務尚未設定" });
      return;
    }

    const deductResult = await db
      .update(usersTable)
      .set({ credits: sql`${usersTable.credits} - ${price}` })
      .where(sql`${usersTable.id} = ${userId} AND ${usersTable.credits} >= ${price}`)
      .returning({ id: usersTable.id });

    if (deductResult.length === 0) {
      res.status(402).json({ message: "積分不足，請先充值" });
      return;
    }

    const inputLines = tool.fields.map(
      (f: { name: string; label: string }) =>
        `${f.label}：${(inputs as Record<string, string>)[f.name] || "（未填寫）"}`,
    );
    const userMessage = inputLines.join("\n");

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    let fullResponse = "";

    try {
      const arkResponse = await fetch(ARK_RESPONSES_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${arkApiKey}`,
        },
        body: JSON.stringify({
          model: ARK_TOOLS_MODEL,
          stream: true,
          input: [
            { role: "system", content: [{ type: "input_text", text: tool.systemPrompt }] },
            { role: "user", content: [{ type: "input_text", text: userMessage }] },
          ],
        }),
      });

      if (!arkResponse.ok) {
        await db
          .update(usersTable)
          .set({ credits: sql`${usersTable.credits} + ${price}` })
          .where(eq(usersTable.id, userId));
        res.write(`data: ${JSON.stringify({ error: "AI 生成失敗，請稍後再試" })}\n\n`);
        res.end();
        return;
      }

      const reader = arkResponse.body?.getReader();
      if (!reader) {
        await db
          .update(usersTable)
          .set({ credits: sql`${usersTable.credits} + ${price}` })
          .where(eq(usersTable.id, userId));
        res.write(`data: ${JSON.stringify({ error: "AI 生成失敗" })}\n\n`);
        res.end();
        return;
      }

      function processLine(line: string) {
        if (!line.startsWith("data: ")) return;
        const data = line.slice(6).trim();
        if (data === "[DONE]") return;
        try {
          const parsed = JSON.parse(data);
          if (parsed.type === "response.output_text.delta" && parsed.delta) {
            fullResponse += parsed.delta;
            res.write(`data: ${JSON.stringify({ content: parsed.delta })}\n\n`);
          }
        } catch {}
      }

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          processLine(line);
        }
      }
      if (buffer.trim()) processLine(buffer.trim());

      const creatorShare = Math.round(price * CREATOR_SHARE_RATIO * 100) / 100;
      const platformShare = Math.round(price * PLATFORM_SHARE_RATIO * 100) / 100;

      await db.transaction(async (tx) => {
        await tx.insert(creditTransactionsTable).values({
          userId,
          amount: -price,
          type: "deduction",
          description: `使用共享助手「${tool.name}」`,
        });

        await tx
          .update(usersTable)
          .set({ credits: sql`${usersTable.credits} + ${creatorShare}` })
          .where(eq(usersTable.id, tool.creatorId));

        await tx.insert(creditTransactionsTable).values({
          userId: tool.creatorId,
          amount: creatorShare,
          type: "earning",
          description: `共享助手「${tool.name}」被使用 - 分潤收入`,
        });

        await tx.insert(sharedToolEarningsTable).values({
          toolId: tool.id,
          userId,
          creatorId: tool.creatorId,
          totalAmount: price,
          creatorShare,
          platformShare,
        });

        await tx
          .update(sharedAiToolsTable)
          .set({ usageCount: sql`${sharedAiToolsTable.usageCount} + 1` })
          .where(eq(sharedAiToolsTable.id, tool.id));
      });

      res.write(`data: ${JSON.stringify({ done: true, creditsUsed: price })}\n\n`);
      res.end();
    } catch (err) {
      console.error("Shared tool generation error:", err);
      await db
        .update(usersTable)
        .set({ credits: sql`${usersTable.credits} + ${price}` })
        .where(eq(usersTable.id, userId));
      res.write(`data: ${JSON.stringify({ error: "AI 生成失敗，請稍後再試" })}\n\n`);
      res.end();
    }
  } catch (err) {
    console.error("Shared tool use error:", err);
    if (!res.headersSent) {
      res.status(500).json({ message: "伺服器錯誤" });
    }
  }
});

router.get("/shared-tools/my", async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }
  try {
    const tools = await db
      .select()
      .from(sharedAiToolsTable)
      .where(eq(sharedAiToolsTable.creatorId, req.session.userId))
      .orderBy(desc(sharedAiToolsTable.createdAt));

    res.json(tools);
  } catch (err) {
    console.error("My shared tools error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/shared-tools/my/earnings", async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }
  try {
    const earnings = await db
      .select({
        id: sharedToolEarningsTable.id,
        toolId: sharedToolEarningsTable.toolId,
        toolName: sharedAiToolsTable.name,
        totalAmount: sharedToolEarningsTable.totalAmount,
        creatorShare: sharedToolEarningsTable.creatorShare,
        platformShare: sharedToolEarningsTable.platformShare,
        createdAt: sharedToolEarningsTable.createdAt,
      })
      .from(sharedToolEarningsTable)
      .leftJoin(sharedAiToolsTable, eq(sharedToolEarningsTable.toolId, sharedAiToolsTable.id))
      .where(eq(sharedToolEarningsTable.creatorId, req.session.userId))
      .orderBy(desc(sharedToolEarningsTable.createdAt));

    const totalEarnings = earnings.reduce((sum, e) => sum + e.creatorShare, 0);

    res.json({ earnings, totalEarnings });
  } catch (err) {
    console.error("My earnings error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/shared-tools", async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }
  if ((await requirePaidMember(req, res)) === null) return;
  try {
    const { name, description, systemPrompt, fields, pricePerUse } = req.body;

    if (!name || !description || !systemPrompt || !fields || !Array.isArray(fields) || fields.length === 0) {
      res.status(400).json({ message: "請填寫所有必填欄位" });
      return;
    }

    if (!pricePerUse || pricePerUse < 1 || pricePerUse > 100) {
      res.status(400).json({ message: "定價需在 1-100 點之間" });
      return;
    }

    const [tool] = await db
      .insert(sharedAiToolsTable)
      .values({
        creatorId: req.session.userId,
        name,
        description,
        systemPrompt,
        fields,
        pricePerUse,
        status: "draft",
      })
      .returning();

    res.status(201).json(tool);
  } catch (err) {
    console.error("Create shared tool error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.put("/shared-tools/:id", async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }
  if ((await requirePaidMember(req, res)) === null) return;
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      res.status(400).json({ message: "無效的 ID" });
      return;
    }

    const [existing] = await db
      .select()
      .from(sharedAiToolsTable)
      .where(and(eq(sharedAiToolsTable.id, id), eq(sharedAiToolsTable.creatorId, req.session.userId)))
      .limit(1);

    if (!existing) {
      res.status(404).json({ message: "找不到此助手" });
      return;
    }

    if (existing.status === "approved" || existing.status === "pending") {
      res.status(400).json({ message: existing.status === "approved" ? "已上架的助手不可編輯，請聯繫管理員" : "待審核中的助手不可編輯" });
      return;
    }

    const { name, description, systemPrompt, fields, pricePerUse } = req.body;
    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (name !== undefined) updates.name = name;
    if (description !== undefined) updates.description = description;
    if (systemPrompt !== undefined) updates.systemPrompt = systemPrompt;
    if (fields !== undefined) {
      if (!Array.isArray(fields) || fields.length === 0) {
        res.status(400).json({ message: "欄位定義格式不正確" });
        return;
      }
      updates.fields = fields;
    }
    if (pricePerUse !== undefined) {
      if (typeof pricePerUse !== "number" || pricePerUse < 1 || pricePerUse > 100) {
        res.status(400).json({ message: "定價需在 1-100 點之間" });
        return;
      }
      updates.pricePerUse = pricePerUse;
    }

    if (existing.status === "rejected") {
      updates.status = "draft";
      updates.rejectionReason = null;
    }

    const [updated] = await db
      .update(sharedAiToolsTable)
      .set(updates)
      .where(eq(sharedAiToolsTable.id, id))
      .returning();

    res.json(updated);
  } catch (err) {
    console.error("Update shared tool error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/shared-tools/:id/submit", async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }
  if ((await requirePaidMember(req, res)) === null) return;
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      res.status(400).json({ message: "無效的 ID" });
      return;
    }

    const [tool] = await db
      .select()
      .from(sharedAiToolsTable)
      .where(and(eq(sharedAiToolsTable.id, id), eq(sharedAiToolsTable.creatorId, req.session.userId)))
      .limit(1);

    if (!tool) {
      res.status(404).json({ message: "找不到此助手" });
      return;
    }

    if (tool.status !== "draft" && tool.status !== "rejected") {
      res.status(400).json({ message: "此助手目前無法提交審核" });
      return;
    }

    const [updated] = await db
      .update(sharedAiToolsTable)
      .set({ status: "pending", rejectionReason: null, updatedAt: new Date() })
      .where(eq(sharedAiToolsTable.id, id))
      .returning();

    res.json(updated);
  } catch (err) {
    console.error("Submit shared tool error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/admin/shared-tools", requireAdmin, async (_req, res) => {
  try {
    const tools = await db
      .select({
        id: sharedAiToolsTable.id,
        name: sharedAiToolsTable.name,
        description: sharedAiToolsTable.description,
        systemPrompt: sharedAiToolsTable.systemPrompt,
        fields: sharedAiToolsTable.fields,
        pricePerUse: sharedAiToolsTable.pricePerUse,
        status: sharedAiToolsTable.status,
        rejectionReason: sharedAiToolsTable.rejectionReason,
        usageCount: sharedAiToolsTable.usageCount,
        creatorId: sharedAiToolsTable.creatorId,
        creatorName: usersTable.name,
        creatorEmail: usersTable.email,
        createdAt: sharedAiToolsTable.createdAt,
        updatedAt: sharedAiToolsTable.updatedAt,
      })
      .from(sharedAiToolsTable)
      .leftJoin(usersTable, eq(sharedAiToolsTable.creatorId, usersTable.id))
      .orderBy(desc(sharedAiToolsTable.updatedAt));

    res.json(tools);
  } catch (err) {
    console.error("Admin shared tools error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/admin/shared-tools/:id/approve", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id as string, 10);
    if (isNaN(id)) {
      res.status(400).json({ message: "無效的 ID" });
      return;
    }

    const [tool] = await db
      .select()
      .from(sharedAiToolsTable)
      .where(eq(sharedAiToolsTable.id, id))
      .limit(1);

    if (!tool) {
      res.status(404).json({ message: "找不到此助手" });
      return;
    }

    if (tool.status !== "pending") {
      res.status(400).json({ message: "此助手不在待審核狀態" });
      return;
    }

    const [updated] = await db
      .update(sharedAiToolsTable)
      .set({ status: "approved", rejectionReason: null, updatedAt: new Date() })
      .where(eq(sharedAiToolsTable.id, id))
      .returning();

    res.json(updated);
  } catch (err) {
    console.error("Approve shared tool error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/admin/shared-tools/:id/reject", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id as string, 10);
    if (isNaN(id)) {
      res.status(400).json({ message: "無效的 ID" });
      return;
    }

    const { reason } = req.body;

    const [tool] = await db
      .select()
      .from(sharedAiToolsTable)
      .where(eq(sharedAiToolsTable.id, id))
      .limit(1);

    if (!tool) {
      res.status(404).json({ message: "找不到此助手" });
      return;
    }

    if (tool.status !== "pending") {
      res.status(400).json({ message: "此助手不在待審核狀態" });
      return;
    }

    const [updated] = await db
      .update(sharedAiToolsTable)
      .set({ status: "rejected", rejectionReason: reason || "未說明原因", updatedAt: new Date() })
      .where(eq(sharedAiToolsTable.id, id))
      .returning();

    res.json(updated);
  } catch (err) {
    console.error("Reject shared tool error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.delete("/admin/shared-tools/:id", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id as string, 10);
    if (isNaN(id)) {
      res.status(400).json({ message: "無效的 ID" });
      return;
    }

    const [tool] = await db
      .select()
      .from(sharedAiToolsTable)
      .where(eq(sharedAiToolsTable.id, id))
      .limit(1);

    if (!tool) {
      res.status(404).json({ message: "找不到此助手" });
      return;
    }

    await db.delete(sharedAiToolsTable).where(eq(sharedAiToolsTable.id, id));

    res.json({ success: true });
  } catch (err) {
    console.error("Delete shared tool error:", err);
    res.status(500).json({ message: "刪除失敗" });
  }
});

export default router;
