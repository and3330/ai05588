import { Router, type Request, type Response, type NextFunction, type IRouter } from "express";
import { db } from "@workspace/db";
import { partnerCodesTable, usersTable } from "@workspace/db/schema";
import { eq, desc } from "drizzle-orm";

const router: IRouter = Router();

async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const userId = req.session.userId;
  if (!userId) { res.status(401).json({ message: "未登入" }); return; }
  const [user] = await db.select({ role: usersTable.role }).from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (!user || user.role !== "admin") { res.status(403).json({ message: "沒有管理員權限" }); return; }
  next();
}

class ValidationError extends Error {}

function parseDate(value: unknown, fieldLabel: string): Date | null {
  if (value === null || value === undefined || value === "") return null;
  const d = new Date(String(value));
  if (Number.isNaN(d.getTime())) throw new ValidationError(`${fieldLabel} 格式無效`);
  return d;
}

function parsePositiveIntOrNull(value: unknown, fieldLabel: string): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  if (!Number.isFinite(n) || !Number.isInteger(n) || n <= 0) {
    throw new ValidationError(`${fieldLabel} 必須是大於 0 的整數`);
  }
  return n;
}

function assertDateOrder(startsAt: Date | null, expiresAt: Date | null) {
  if (startsAt && expiresAt && startsAt.getTime() >= expiresAt.getTime()) {
    throw new ValidationError("結束時間必須晚於開始時間");
  }
}

function parsePlanCodes(value: unknown): string[] | null {
  if (value === null || value === undefined || value === "") return null;
  if (!Array.isArray(value)) throw new ValidationError("適用方案格式無效");
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of value) {
    if (typeof raw !== "string") throw new ValidationError("適用方案格式無效");
    const trimmed = raw.trim();
    if (!trimmed) continue;
    if (trimmed.length > 80) throw new ValidationError("方案代碼過長");
    if (!seen.has(trimmed)) { seen.add(trimmed); out.push(trimmed); }
  }
  return out.length === 0 ? null : out;
}

router.get("/admin/promo-codes", requireAdmin, async (_req, res) => {
  try {
    const rows = await db.select().from(partnerCodesTable).orderBy(desc(partnerCodesTable.createdAt));
    res.json(rows);
  } catch (err) {
    console.error("List promo codes error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/admin/promo-codes", requireAdmin, async (req, res) => {
  try {
    const {
      code,
      partnerName,
      discountType,
      discountValue,
      active,
      maxUses,
      startsAt,
      expiresAt,
      applicableAmount,
      applicablePlanCodes,
      note,
    } = req.body ?? {};

    const codeStr = String(code ?? "").toUpperCase().trim();
    if (!codeStr) { res.status(400).json({ message: "請輸入優惠碼" }); return; }
    if (!/^[A-Z0-9_-]{2,40}$/.test(codeStr)) {
      res.status(400).json({ message: "優惠碼只能用英數、底線、減號，長度 2-40" });
      return;
    }

    const type = discountType === "percent" ? "percent" : "fixed";
    const value = Number(discountValue);
    if (!Number.isInteger(value) || value <= 0) { res.status(400).json({ message: "折扣數值必須是大於 0 的整數" }); return; }
    if (type === "percent" && value > 100) { res.status(400).json({ message: "百分比折扣不能超過 100" }); return; }

    const startsAtDate = parseDate(startsAt, "開始時間");
    const expiresAtDate = parseDate(expiresAt, "結束時間");
    assertDateOrder(startsAtDate, expiresAtDate);
    const maxUsesValue = parsePositiveIntOrNull(maxUses, "使用次數上限");
    const applicableAmountValue = parsePositiveIntOrNull(applicableAmount, "限定原價");
    const applicablePlanCodesValue = parsePlanCodes(applicablePlanCodes);

    const existing = await db.select({ id: partnerCodesTable.id }).from(partnerCodesTable)
      .where(eq(partnerCodesTable.code, codeStr)).limit(1);
    if (existing.length > 0) { res.status(400).json({ message: "這個優惠碼已存在" }); return; }

    const [row] = await db.insert(partnerCodesTable).values({
      code: codeStr,
      partnerName: partnerName ? String(partnerName).trim() : null,
      discountType: type,
      discountValue: value,
      active: active !== false,
      maxUses: maxUsesValue,
      startsAt: startsAtDate,
      expiresAt: expiresAtDate,
      applicableAmount: applicableAmountValue,
      applicablePlanCodes: applicablePlanCodesValue,
      note: note ? String(note) : null,
    }).returning();

    res.json(row);
  } catch (err) {
    if (err instanceof ValidationError) { res.status(400).json({ message: err.message }); return; }
    console.error("Create promo code error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.patch("/admin/promo-codes/:id", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(String(req.params.id), 10);
    if (!Number.isFinite(id)) { res.status(400).json({ message: "ID 無效" }); return; }

    const [existing] = await db.select().from(partnerCodesTable).where(eq(partnerCodesTable.id, id)).limit(1);
    if (!existing) { res.status(404).json({ message: "找不到此優惠碼" }); return; }

    const body = req.body ?? {};
    const updates: Record<string, unknown> = { updatedAt: new Date() };

    if (body.partnerName !== undefined) updates.partnerName = body.partnerName ? String(body.partnerName).trim() : null;
    if (body.discountType !== undefined) updates.discountType = body.discountType === "percent" ? "percent" : "fixed";
    if (body.discountValue !== undefined) {
      const value = Number(body.discountValue);
      if (!Number.isInteger(value) || value <= 0) { res.status(400).json({ message: "折扣數值必須是大於 0 的整數" }); return; }
      const type = (updates.discountType as string | undefined) ?? existing.discountType;
      if (type === "percent" && value > 100) { res.status(400).json({ message: "百分比折扣不能超過 100" }); return; }
      updates.discountValue = value;
    }
    if (body.active !== undefined) updates.active = !!body.active;
    if (body.maxUses !== undefined) updates.maxUses = parsePositiveIntOrNull(body.maxUses, "使用次數上限");
    if (body.startsAt !== undefined) updates.startsAt = parseDate(body.startsAt, "開始時間");
    if (body.expiresAt !== undefined) updates.expiresAt = parseDate(body.expiresAt, "結束時間");
    if (body.applicableAmount !== undefined) updates.applicableAmount = parsePositiveIntOrNull(body.applicableAmount, "限定原價");
    if (body.applicablePlanCodes !== undefined) updates.applicablePlanCodes = parsePlanCodes(body.applicablePlanCodes);
    if (body.note !== undefined) updates.note = body.note ? String(body.note) : null;

    const nextStartsAt = (updates.startsAt as Date | null | undefined) !== undefined
      ? (updates.startsAt as Date | null)
      : existing.startsAt;
    const nextExpiresAt = (updates.expiresAt as Date | null | undefined) !== undefined
      ? (updates.expiresAt as Date | null)
      : existing.expiresAt;
    assertDateOrder(nextStartsAt, nextExpiresAt);

    const [row] = await db.update(partnerCodesTable).set(updates).where(eq(partnerCodesTable.id, id)).returning();
    res.json(row);
  } catch (err) {
    if (err instanceof ValidationError) { res.status(400).json({ message: err.message }); return; }
    console.error("Update promo code error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.delete("/admin/promo-codes/:id", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(String(req.params.id), 10);
    if (!Number.isFinite(id)) { res.status(400).json({ message: "ID 無效" }); return; }

    const [existing] = await db.select().from(partnerCodesTable).where(eq(partnerCodesTable.id, id)).limit(1);
    if (!existing) { res.status(404).json({ message: "找不到此優惠碼" }); return; }
    if ((existing.usedCount ?? 0) > 0) {
      res.status(400).json({ message: "此優惠碼已有人使用過，無法刪除（可改為停用）" });
      return;
    }

    await db.delete(partnerCodesTable).where(eq(partnerCodesTable.id, id));
    res.json({ ok: true });
  } catch (err) {
    console.error("Delete promo code error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

export default router;
