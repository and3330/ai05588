import { Router, type Request, type Response, type NextFunction } from "express";
import { eq, and, inArray, count, isNull, like, sql } from "drizzle-orm";
import { db } from "@workspace/db";
import {
  crowdfundingCampaignsTable,
  crowdfundingPlansTable,
  ordersTable,
  purchasesTable,
  usersTable,
} from "@workspace/db/schema";

const router = Router();

async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }
  const [u] = await db.select({ role: usersTable.role }).from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (!u || u.role !== "admin") {
    res.status(403).json({ message: "沒有管理員權限" });
    return;
  }
  next();
}

async function countPaidByPlanCodes(planCodes: string[]): Promise<Record<string, number>> {
  const result: Record<string, number> = {};
  for (const c of planCodes) result[c] = 0;
  if (planCodes.length === 0) return result;

  const [purchaseRows, orderRows] = await Promise.all([
    db
      .select({ code: purchasesTable.crowdfundingPlanCode, value: count() })
      .from(purchasesTable)
      .where(
        and(
          eq(purchasesTable.status, "completed"),
          inArray(purchasesTable.crowdfundingPlanCode, planCodes),
        ),
      )
      .groupBy(purchasesTable.crowdfundingPlanCode),
    db
      .select({ code: ordersTable.crowdfundingPlanCode, value: count() })
      .from(ordersTable)
      .where(
        and(
          eq(ordersTable.status, "paid"),
          inArray(ordersTable.crowdfundingPlanCode, planCodes),
        ),
      )
      .groupBy(ordersTable.crowdfundingPlanCode),
  ]);

  for (const r of purchaseRows) {
    if (r.code) result[r.code] = (result[r.code] || 0) + Number(r.value);
  }
  for (const r of orderRows) {
    if (r.code) result[r.code] = (result[r.code] || 0) + Number(r.value);
  }
  return result;
}

router.get("/crowdfunding/:slug", async (req, res) => {
  const slug = req.params.slug;
  try {
    const [campaign] = await db
      .select()
      .from(crowdfundingCampaignsTable)
      .where(and(eq(crowdfundingCampaignsTable.slug, slug), eq(crowdfundingCampaignsTable.isActive, true)))
      .limit(1);

    if (!campaign) {
      res.status(404).json({ message: "Campaign not found" });
      return;
    }

    // Pull ALL plans (active + inactive) so historical paid orders for
    // soft-deactivated plans are still counted in progress stats.
    const allPlans = await db
      .select()
      .from(crowdfundingPlansTable)
      .where(eq(crowdfundingPlansTable.campaignId, campaign.id));
    const plans = allPlans
      .filter((p) => p.isActive)
      .sort((a, b) => a.sortOrder - b.sortOrder);

    const counts = await countPaidByPlanCodes(allPlans.map((p) => p.code));
    const realCount = Object.values(counts).reduce((a, b) => a + b, 0);
    const currentCount = (campaign.baseCount ?? 0) + realCount;
    const percent = campaign.targetCount > 0 ? Math.round((currentCount / campaign.targetCount) * 100) : 0;

    res.json({
      campaign: {
        id: campaign.id,
        slug: campaign.slug,
        title: campaign.title,
        subtitle: campaign.subtitle,
        targetCount: campaign.targetCount,
        baseCount: campaign.baseCount,
        deadline: campaign.deadline.toISOString(),
        originalPrice: campaign.originalPrice,
        currency: campaign.currency,
      },
      plans: plans.map((p) => ({
        id: p.id,
        code: p.code,
        title: p.title,
        description: p.description,
        price: p.price,
        originalPrice: p.originalPrice ?? null,
        badge: p.badge,
        features: p.features || [],
        sortOrder: p.sortOrder,
      })),
      stats: {
        realCount,
        currentCount,
        percent,
      },
    });
  } catch (err) {
    console.error("Crowdfunding fetch error:", err);
    res.status(500).json({ message: "Failed to fetch campaign" });
  }
});

// ===== Admin endpoints =====

router.get("/admin/crowdfunding", requireAdmin, async (_req, res) => {
  try {
    const campaigns = await db.select().from(crowdfundingCampaignsTable);
    const allPlans = await db.select().from(crowdfundingPlansTable);
    const counts = await countPaidByPlanCodes(allPlans.map((p) => p.code));

    const payload = campaigns.map((c) => {
      const plans = allPlans
        .filter((p) => p.campaignId === c.id)
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((p) => ({
          ...p,
          paidCount: counts[p.code] || 0,
        }));
      const realCount = plans.reduce((s, p) => s + p.paidCount, 0);
      return {
        ...c,
        deadline: c.deadline.toISOString(),
        plans,
        realCount,
        currentCount: (c.baseCount ?? 0) + realCount,
      };
    });

    res.json(payload);
  } catch (err) {
    console.error("Admin list crowdfunding error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.put("/admin/crowdfunding/campaigns/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    res.status(400).json({ message: "無效的活動 ID" });
    return;
  }
  const body = req.body as Partial<{
    title: string;
    subtitle: string | null;
    targetCount: number;
    baseCount: number;
    deadline: string;
    originalPrice: number;
    currency: string;
    isActive: boolean;
  }>;

  const isNonNegInt = (n: unknown): n is number =>
    typeof n === "number" && Number.isFinite(n) && Number.isInteger(n) && n >= 0;

  const patch: Record<string, any> = { updatedAt: new Date() };
  if (typeof body.title === "string") {
    if (!body.title.trim()) { res.status(400).json({ message: "標題不可為空" }); return; }
    patch.title = body.title;
  }
  if (body.subtitle !== undefined) patch.subtitle = body.subtitle;
  if (body.targetCount !== undefined) {
    if (!isNonNegInt(body.targetCount) || body.targetCount < 1) {
      res.status(400).json({ message: "目標人數必須為大於 0 的整數" }); return;
    }
    patch.targetCount = body.targetCount;
  }
  if (body.baseCount !== undefined) {
    if (!isNonNegInt(body.baseCount)) {
      res.status(400).json({ message: "起始人數必須為非負整數" }); return;
    }
    patch.baseCount = body.baseCount;
  }
  if (typeof body.deadline === "string") {
    const d = new Date(body.deadline);
    if (isNaN(d.getTime())) {
      res.status(400).json({ message: "截止日期格式錯誤" });
      return;
    }
    patch.deadline = d;
  }
  if (body.originalPrice !== undefined) {
    if (!isNonNegInt(body.originalPrice)) {
      res.status(400).json({ message: "原價必須為非負整數" }); return;
    }
    patch.originalPrice = body.originalPrice;
  }
  if (typeof body.currency === "string") patch.currency = body.currency;
  if (typeof body.isActive === "boolean") patch.isActive = body.isActive;

  try {
    const [row] = await db
      .update(crowdfundingCampaignsTable)
      .set(patch)
      .where(eq(crowdfundingCampaignsTable.id, id))
      .returning();
    if (!row) {
      res.status(404).json({ message: "找不到活動" });
      return;
    }
    res.json({ ...row, deadline: row.deadline.toISOString() });
  } catch (err) {
    console.error("Admin update campaign error:", err);
    res.status(500).json({ message: "更新失敗" });
  }
});

router.post("/admin/crowdfunding/campaigns/:id/plans", requireAdmin, async (req, res) => {
  const campaignId = Number(req.params.id);
  if (!Number.isFinite(campaignId)) {
    res.status(400).json({ message: "無效的活動 ID" });
    return;
  }
  const body = req.body as {
    code?: string;
    title?: string;
    description?: string | null;
    price?: number;
    originalPrice?: number | null;
    badge?: string | null;
    features?: string[];
    grantsCourseCodes?: string[];
    sortOrder?: number;
    isActive?: boolean;
  };

  if (!body.code || !/^[a-z0-9-]+$/.test(body.code)) {
    res.status(400).json({ message: "方案代碼必須為小寫英數字與連字號" });
    return;
  }
  if (!body.title || !body.title.trim()) {
    res.status(400).json({ message: "請填寫方案標題" });
    return;
  }
  if (typeof body.price !== "number" || !Number.isFinite(body.price) || !Number.isInteger(body.price) || body.price < 0) {
    res.status(400).json({ message: "價格必須為非負整數" });
    return;
  }
  if (body.sortOrder !== undefined && (!Number.isFinite(body.sortOrder) || !Number.isInteger(body.sortOrder))) {
    res.status(400).json({ message: "排序必須為整數" });
    return;
  }

  try {
    const [exists] = await db
      .select({ id: crowdfundingPlansTable.id })
      .from(crowdfundingPlansTable)
      .where(eq(crowdfundingPlansTable.code, body.code))
      .limit(1);
    if (exists) {
      res.status(409).json({ message: "方案代碼已存在，請改用其他代碼" });
      return;
    }

    const [row] = await db
      .insert(crowdfundingPlansTable)
      .values({
        campaignId,
        code: body.code,
        title: body.title,
        description: body.description ?? null,
        price: body.price,
        originalPrice:
          typeof body.originalPrice === "number" && Number.isFinite(body.originalPrice)
            ? body.originalPrice
            : null,
        badge: body.badge ?? null,
        features: Array.isArray(body.features) ? body.features : [],
        grantsCourseCodes: Array.isArray(body.grantsCourseCodes) ? body.grantsCourseCodes : [],
        sortOrder: typeof body.sortOrder === "number" ? body.sortOrder : 0,
        isActive: body.isActive !== false,
      })
      .returning();
    res.json(row);
  } catch (err) {
    console.error("Admin create plan error:", err);
    res.status(500).json({ message: "建立方案失敗" });
  }
});

router.put("/admin/crowdfunding/plans/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    res.status(400).json({ message: "無效的方案 ID" });
    return;
  }
  const body = req.body as Partial<{
    title: string;
    description: string | null;
    price: number;
    originalPrice: number | null;
    badge: string | null;
    features: string[];
    grantsCourseCodes: string[];
    sortOrder: number;
    isActive: boolean;
  }>;

  const patch: Record<string, any> = { updatedAt: new Date() };
  if (typeof body.title === "string") {
    if (!body.title.trim()) { res.status(400).json({ message: "標題不可為空" }); return; }
    patch.title = body.title;
  }
  if (body.description !== undefined) patch.description = body.description;
  if (body.price !== undefined) {
    if (typeof body.price !== "number" || !Number.isFinite(body.price) || !Number.isInteger(body.price) || body.price < 0) {
      res.status(400).json({ message: "價格必須為非負整數" }); return;
    }
    patch.price = body.price;
  }
  if (body.originalPrice !== undefined) {
    if (body.originalPrice === null) {
      patch.originalPrice = null;
    } else if (
      typeof body.originalPrice !== "number" ||
      !Number.isFinite(body.originalPrice) ||
      !Number.isInteger(body.originalPrice) ||
      body.originalPrice < 0
    ) {
      res.status(400).json({ message: "原價必須為非負整數" }); return;
    } else {
      patch.originalPrice = body.originalPrice;
    }
  }
  if (body.badge !== undefined) patch.badge = body.badge;
  if (Array.isArray(body.features)) patch.features = body.features;
  if (Array.isArray(body.grantsCourseCodes)) patch.grantsCourseCodes = body.grantsCourseCodes;
  if (body.sortOrder !== undefined) {
    if (typeof body.sortOrder !== "number" || !Number.isFinite(body.sortOrder) || !Number.isInteger(body.sortOrder)) {
      res.status(400).json({ message: "排序必須為整數" }); return;
    }
    patch.sortOrder = body.sortOrder;
  }
  if (typeof body.isActive === "boolean") patch.isActive = body.isActive;

  try {
    const [row] = await db
      .update(crowdfundingPlansTable)
      .set(patch)
      .where(eq(crowdfundingPlansTable.id, id))
      .returning();
    if (!row) {
      res.status(404).json({ message: "找不到方案" });
      return;
    }
    res.json(row);
  } catch (err) {
    console.error("Admin update plan error:", err);
    res.status(500).json({ message: "更新方案失敗" });
  }
});

router.delete("/admin/crowdfunding/plans/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    res.status(400).json({ message: "無效的方案 ID" });
    return;
  }
  try {
    const [plan] = await db
      .select()
      .from(crowdfundingPlansTable)
      .where(eq(crowdfundingPlansTable.id, id))
      .limit(1);
    if (!plan) {
      res.status(404).json({ message: "找不到方案" });
      return;
    }

    const counts = await countPaidByPlanCodes([plan.code]);
    if ((counts[plan.code] || 0) > 0) {
      // Soft-deactivate to preserve order history integrity.
      const [row] = await db
        .update(crowdfundingPlansTable)
        .set({ isActive: false, updatedAt: new Date() })
        .where(eq(crowdfundingPlansTable.id, id))
        .returning();
      res.json({ deactivated: true, plan: row });
      return;
    }

    await db.delete(crowdfundingPlansTable).where(eq(crowdfundingPlansTable.id, id));
    res.json({ deleted: true });
  } catch (err) {
    console.error("Admin delete plan error:", err);
    res.status(500).json({ message: "刪除方案失敗" });
  }
});

// Consistency check: list paid AI-video orders/purchases that are missing
// a crowdfunding_plan_code. Useful for backfilling legacy rows after the
// migration. Matches by product_name heuristics (AI 影音 / ai-video).
router.get("/admin/crowdfunding/missing-plan-code", requireAdmin, async (_req, res) => {
  try {
    const productLike = sql`(${ordersTable.productName} ILIKE ${"%AI 影音%"} OR ${ordersTable.productName} ILIKE ${"%ai-video%"})`;
    const orphanOrders = await db
      .select({
        id: ordersTable.id,
        orderNumber: ordersTable.orderNumber,
        productName: ordersTable.productName,
        amount: ordersTable.amount,
        createdAt: ordersTable.createdAt,
      })
      .from(ordersTable)
      .where(and(eq(ordersTable.status, "paid"), isNull(ordersTable.crowdfundingPlanCode), productLike));

    const purchaseLike = sql`(${purchasesTable.productName} ILIKE ${"%AI 影音%"} OR ${purchasesTable.productName} ILIKE ${"%ai-video%"})`;
    const orphanPurchases = await db
      .select({
        id: purchasesTable.id,
        productName: purchasesTable.productName,
        amount: purchasesTable.amount,
        createdAt: purchasesTable.createdAt,
      })
      .from(purchasesTable)
      .where(and(eq(purchasesTable.status, "completed"), isNull(purchasesTable.crowdfundingPlanCode), purchaseLike));

    res.json({
      orders: orphanOrders,
      purchases: orphanPurchases,
      totalMissing: orphanOrders.length + orphanPurchases.length,
    });
  } catch (err) {
    console.error("Missing plan-code check error:", err);
    res.status(500).json({ message: "查詢失敗" });
  }
});

export default router;
