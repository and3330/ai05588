import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { partnerCodesTable } from "@workspace/db/schema";
import { eq, and, or, isNull, sql, gt, lte } from "drizzle-orm";

const router: IRouter = Router();

const MIN_FINAL_PRICE = 100;
export function normalizeDiscountPlan(code: string) {
  const value=code.trim().toLowerCase();
  return value === "seminar" ? "vibecoding-single" : value;
}

export interface AppliedPartnerCode {
  code: string;
  partnerName: string | null;
  discountType: "percent" | "fixed";
  discountValue: number;
  discountAmount: number;
  finalPrice: number;
}

export async function validatePartnerCode(
  rawCode: string | undefined | null,
  basePrice: number,
  planCode?: string | null,
): Promise<AppliedPartnerCode | null> {
  if (!rawCode) return null;
  const code = String(rawCode).toUpperCase().trim();
  if (!code) return null;

  const now = new Date();
  const [row] = await db.select().from(partnerCodesTable)
    .where(and(
      eq(partnerCodesTable.code, code),
      eq(partnerCodesTable.active, true),
      or(isNull(partnerCodesTable.startsAt), lte(partnerCodesTable.startsAt, now)),
      or(isNull(partnerCodesTable.expiresAt), gt(partnerCodesTable.expiresAt, now)),
      or(isNull(partnerCodesTable.maxUses), sql`${partnerCodesTable.usedCount} < ${partnerCodesTable.maxUses}`),
    ))
    .limit(1);
  if (!row) return null;
  if (row.applicableAmount != null && row.applicableAmount !== basePrice) return null;
  if (Array.isArray(row.applicablePlanCodes) && row.applicablePlanCodes.length > 0) {
    const normalized = normalizeDiscountPlan(planCode ?? "");
    const allowed = row.applicablePlanCodes.map((c) => normalizeDiscountPlan(String(c)));
    if (!normalized || !allowed.includes(normalized)) return null;
  }

  const discountType = (row.discountType === "percent" ? "percent" : "fixed") as "percent" | "fixed";
  let discountAmount = 0;
  if (discountType === "percent") {
    const pct = Math.max(0, Math.min(100, row.discountValue));
    discountAmount = Math.round((basePrice * pct) / 100);
  } else {
    discountAmount = Math.max(0, row.discountValue);
  }
  const finalPrice = Math.max(Math.min(MIN_FINAL_PRICE, basePrice), basePrice - discountAmount);
  const actualDiscount = basePrice - finalPrice;

  return {
    code,
    partnerName: row.partnerName ?? null,
    discountType,
    discountValue: row.discountValue,
    discountAmount: actualDiscount,
    finalPrice,
  };
}

export async function incrementPartnerCodeUsage(code: string): Promise<void> {
  if (!code) return;
  await db.update(partnerCodesTable)
    .set({ usedCount: sql`${partnerCodesTable.usedCount} + 1`, updatedAt: new Date() })
    .where(eq(partnerCodesTable.code, code.toUpperCase().trim()));
}

router.get("/partner/validate/:code", async (req, res) => {
  const code = req.params.code;
  const basePrice = parseInt(String(req.query.basePrice ?? "9800"), 10);
  if (!Number.isFinite(basePrice) || basePrice < MIN_FINAL_PRICE || basePrice > 1_000_000) {
    res.status(400).json({ valid: false, message: "basePrice 無效" });
    return;
  }
  const planCodeRaw = req.query.planCode;
  const planCode = typeof planCodeRaw === "string" && planCodeRaw.trim() !== "" ? planCodeRaw.trim() : null;
  const applied = await validatePartnerCode(code, basePrice, planCode);
  if (!applied) {
    res.json({ valid: false, message: "此優惠碼無效、已失效，或不適用此方案" });
    return;
  }
  res.json({ valid: true, ...applied });
});

export default router;
