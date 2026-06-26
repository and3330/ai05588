import { Router, type Request, type Response, type NextFunction, type IRouter } from "express";
import { eq, and, inArray, count, isNull, sql } from "drizzle-orm";
import { db } from "@workspace/db";
import {
  productsTable,
  productPlansTable,
  ordersTable,
  purchasesTable,
  usersTable,
  coursesTable,
  courseEnrollmentsTable,
} from "@workspace/db/schema";

const router: IRouter = Router();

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

async function requireAdminOrSubAdmin(req: Request, res: Response, next: NextFunction) {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }
  const [u] = await db.select({ role: usersTable.role }).from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (!u || (u.role !== "admin" && u.role !== "sub_admin")) {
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
      .select({ code: purchasesTable.planCode, value: count() })
      .from(purchasesTable)
      .where(and(eq(purchasesTable.status, "completed"), inArray(purchasesTable.planCode, planCodes)))
      .groupBy(purchasesTable.planCode),
    db
      .select({ code: ordersTable.planCode, value: count() })
      .from(ordersTable)
      .where(and(eq(ordersTable.status, "paid"), inArray(ordersTable.planCode, planCodes)))
      .groupBy(ordersTable.planCode),
  ]);

  for (const r of purchaseRows) {
    if (r.code) result[r.code] = (result[r.code] || 0) + Number(r.value);
  }
  for (const r of orderRows) {
    if (r.code) result[r.code] = (result[r.code] || 0) + Number(r.value);
  }
  return result;
}

// ---------- Public: product + plans by slug ----------
router.get("/products/:slug", async (req, res) => {
  const slug = req.params.slug;
  try {
    const [product] = await db
      .select()
      .from(productsTable)
      .where(and(eq(productsTable.slug, slug), eq(productsTable.isActive, true)))
      .limit(1);
    if (!product) {
      res.status(404).json({ message: "Product not found" });
      return;
    }

    const allPlans = await db
      .select()
      .from(productPlansTable)
      .where(eq(productPlansTable.productId, product.id));
    const plans = allPlans.filter((p) => p.isActive).sort((a, b) => a.sortOrder - b.sortOrder);

    const counts = await countPaidByPlanCodes(allPlans.map((p) => p.code));
    const realCount = Object.values(counts).reduce((a, b) => a + b, 0);
    const currentCount = (product.baseCount ?? 0) + realCount;
    const percent = product.targetCount > 0 ? Math.round((currentCount / product.targetCount) * 100) : 0;

    const productPayload = {
      id: product.id,
      slug: product.slug,
      title: product.title,
      subtitle: product.subtitle,
      brandColor: product.brandColor,
      targetCount: product.targetCount,
      baseCount: product.baseCount,
      deadline: product.deadline.toISOString(),
      originalPrice: product.originalPrice,
      currency: product.currency,
    };
    res.json({
      product: productPayload,
      campaign: productPayload,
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
      stats: { realCount, currentCount, percent },
    });
  } catch (err) {
    console.error("Product fetch error:", err);
    res.status(500).json({ message: "Failed to fetch product" });
  }
});

// ---------- Public: enrolled-student count for a course (real buyers) ----------
router.get("/course-stats/:slug", async (req, res) => {
  const slug = req.params.slug;
  try {
    const [course] = await db
      .select({ id: coursesTable.id })
      .from(coursesTable)
      .where(eq(coursesTable.slug, slug))
      .limit(1);
    if (!course) {
      res.status(404).json({ message: "Course not found" });
      return;
    }
    const [row] = await db
      .select({ value: count() })
      .from(courseEnrollmentsTable)
      .where(eq(courseEnrollmentsTable.courseId, course.id));
    res.json({ slug, count: Number(row?.value ?? 0) });
  } catch (err) {
    console.error("Course stats error:", err);
    res.status(500).json({ message: "Failed to fetch course stats" });
  }
});

// Backward-compat alias for old /api/crowdfunding/:slug consumers.
router.get("/crowdfunding/:slug", (req, res, next) => {
  req.url = `/products/${req.params.slug}`;
  (router as any).handle(req, res, next);
});

// ---------- Admin: list all products with their plans + paid counts ----------
router.get("/admin/products", requireAdmin, async (_req, res) => {
  try {
    const products = await db.select().from(productsTable);
    const allPlans = await db.select().from(productPlansTable);
    const counts = await countPaidByPlanCodes(allPlans.map((p) => p.code));

    const payload = products.map((p) => {
      const plans = allPlans
        .filter((pl) => pl.productId === p.id)
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((pl) => ({ ...pl, paidCount: counts[pl.code] || 0 }));
      const realCount = plans.reduce((s, x) => s + x.paidCount, 0);
      return {
        ...p,
        deadline: p.deadline.toISOString(),
        plans,
        realCount,
        currentCount: (p.baseCount ?? 0) + realCount,
      };
    });
    res.json(payload);
  } catch (err) {
    console.error("Admin list products error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

// Lightweight list used by other admin pages (orders / users) for the plan code picker.
router.get("/admin/products/plans-list", requireAdminOrSubAdmin, async (_req, res) => {
  try {
    const rows = await db
      .select({
        code: productPlansTable.code,
        title: productPlansTable.title,
        price: productPlansTable.price,
        productSlug: productsTable.slug,
        productTitle: productsTable.title,
        campaignSlug: productsTable.slug,
        campaignTitle: productsTable.title,
        isActive: productPlansTable.isActive,
      })
      .from(productPlansTable)
      .leftJoin(productsTable, eq(productPlansTable.productId, productsTable.id))
      .orderBy(productPlansTable.sortOrder);
    res.json(rows);
  } catch (err) {
    console.error("Admin plans-list error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

// ---------- Admin: create / update / delete product ----------
router.post("/admin/products", requireAdmin, async (req, res) => {
  const b = req.body as Partial<{
    slug: string;
    title: string;
    subtitle: string | null;
    brandColor: string | null;
    targetCount: number;
    baseCount: number;
    deadline: string;
    originalPrice: number;
    currency: string;
    isActive: boolean;
  }>;
  if (!b.slug || !/^[a-z0-9-]+$/.test(b.slug)) {
    res.status(400).json({ message: "產品代碼必須為小寫英數字" }); return;
  }
  if (!b.title?.trim()) { res.status(400).json({ message: "請填寫產品名稱" }); return; }
  try {
    const [row] = await db
      .insert(productsTable)
      .values({
        slug: b.slug,
        title: b.title,
        subtitle: b.subtitle ?? null,
        brandColor: b.brandColor ?? null,
        targetCount: typeof b.targetCount === "number" ? b.targetCount : 100,
        baseCount: typeof b.baseCount === "number" ? b.baseCount : 0,
        deadline: b.deadline ? new Date(b.deadline) : new Date("2099-12-31"),
        originalPrice: typeof b.originalPrice === "number" ? b.originalPrice : 0,
        currency: b.currency ?? "TWD",
        isActive: b.isActive !== false,
      })
      .returning();
    res.json({ ...row, deadline: row.deadline.toISOString() });
  } catch (err: any) {
    if (err?.code === "23505") { res.status(409).json({ message: "產品代碼已存在" }); return; }
    console.error("Admin create product error:", err);
    res.status(500).json({ message: "建立失敗" });
  }
});

router.put("/admin/products/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) { res.status(400).json({ message: "無效的產品 ID" }); return; }
  const b = req.body as Partial<{
    title: string; subtitle: string | null; brandColor: string | null;
    targetCount: number; baseCount: number; deadline: string;
    originalPrice: number; currency: string; isActive: boolean;
  }>;
  const patch: Record<string, any> = { updatedAt: new Date() };
  if (typeof b.title === "string" && b.title.trim()) patch.title = b.title;
  if (b.subtitle !== undefined) patch.subtitle = b.subtitle;
  if (b.brandColor !== undefined) patch.brandColor = b.brandColor;
  if (typeof b.targetCount === "number") patch.targetCount = b.targetCount;
  if (typeof b.baseCount === "number") patch.baseCount = b.baseCount;
  if (typeof b.deadline === "string") {
    const d = new Date(b.deadline);
    if (!isNaN(d.getTime())) patch.deadline = d;
  }
  if (typeof b.originalPrice === "number") patch.originalPrice = b.originalPrice;
  if (typeof b.currency === "string") patch.currency = b.currency;
  if (typeof b.isActive === "boolean") patch.isActive = b.isActive;
  try {
    const [row] = await db.update(productsTable).set(patch).where(eq(productsTable.id, id)).returning();
    if (!row) { res.status(404).json({ message: "找不到產品" }); return; }
    res.json({ ...row, deadline: row.deadline.toISOString() });
  } catch (err) {
    console.error("Admin update product error:", err);
    res.status(500).json({ message: "更新失敗" });
  }
});

// ---------- Admin: plan CRUD ----------
router.post("/admin/products/:id/plans", requireAdmin, async (req, res) => {
  const productId = Number(req.params.id);
  if (!Number.isFinite(productId)) { res.status(400).json({ message: "無效的產品 ID" }); return; }
  const b = req.body as any;
  if (!b.code || !/^[a-z0-9-]+$/.test(b.code)) { res.status(400).json({ message: "方案代碼必須為小寫英數字與連字號" }); return; }
  if (!b.title?.trim()) { res.status(400).json({ message: "請填寫方案標題" }); return; }
  if (typeof b.price !== "number" || b.price < 0) { res.status(400).json({ message: "價格必須為非負數字" }); return; }
  try {
    const [exists] = await db.select({ id: productPlansTable.id }).from(productPlansTable).where(eq(productPlansTable.code, b.code)).limit(1);
    if (exists) { res.status(409).json({ message: "方案代碼已存在" }); return; }
    const [row] = await db.insert(productPlansTable).values({
      productId,
      code: b.code,
      title: b.title,
      description: b.description ?? null,
      price: b.price,
      originalPrice: typeof b.originalPrice === "number" ? b.originalPrice : null,
      badge: b.badge ?? null,
      features: Array.isArray(b.features) ? b.features : [],
      grantsCourseCodes: Array.isArray(b.grantsCourseCodes) ? b.grantsCourseCodes : [],
      welcomeEmailTemplateCode: typeof b.welcomeEmailTemplateCode === "string" && b.welcomeEmailTemplateCode.trim() ? b.welcomeEmailTemplateCode : null,
      sortOrder: typeof b.sortOrder === "number" ? b.sortOrder : 0,
      isActive: b.isActive !== false,
    }).returning();
    res.json(row);
  } catch (err) {
    console.error("Admin create plan error:", err);
    res.status(500).json({ message: "建立方案失敗" });
  }
});

router.put("/admin/plans/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) { res.status(400).json({ message: "無效的方案 ID" }); return; }
  const b = req.body as any;
  const patch: Record<string, any> = { updatedAt: new Date() };
  if (typeof b.title === "string" && b.title.trim()) patch.title = b.title;
  if (b.description !== undefined) patch.description = b.description;
  if (typeof b.price === "number" && b.price >= 0) patch.price = b.price;
  if (b.originalPrice !== undefined) patch.originalPrice = b.originalPrice === null ? null : Number(b.originalPrice);
  if (b.badge !== undefined) patch.badge = b.badge;
  if (Array.isArray(b.features)) patch.features = b.features;
  if (Array.isArray(b.grantsCourseCodes)) patch.grantsCourseCodes = b.grantsCourseCodes;
  if (b.welcomeEmailTemplateCode !== undefined) {
    patch.welcomeEmailTemplateCode = b.welcomeEmailTemplateCode === "" || b.welcomeEmailTemplateCode === null
      ? null
      : String(b.welcomeEmailTemplateCode);
  }
  if (typeof b.sortOrder === "number") patch.sortOrder = b.sortOrder;
  if (typeof b.isActive === "boolean") patch.isActive = b.isActive;
  if (typeof b.productId === "number") patch.productId = b.productId;
  try {
    const [row] = await db.update(productPlansTable).set(patch).where(eq(productPlansTable.id, id)).returning();
    if (!row) { res.status(404).json({ message: "找不到方案" }); return; }
    res.json(row);
  } catch (err) {
    console.error("Admin update plan error:", err);
    res.status(500).json({ message: "更新方案失敗" });
  }
});

router.delete("/admin/plans/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) { res.status(400).json({ message: "無效的方案 ID" }); return; }
  try {
    const [plan] = await db.select().from(productPlansTable).where(eq(productPlansTable.id, id)).limit(1);
    if (!plan) { res.status(404).json({ message: "找不到方案" }); return; }
    const counts = await countPaidByPlanCodes([plan.code]);
    if ((counts[plan.code] || 0) > 0) {
      const [row] = await db.update(productPlansTable).set({ isActive: false, updatedAt: new Date() }).where(eq(productPlansTable.id, id)).returning();
      res.json({ deactivated: true, plan: row });
      return;
    }
    await db.delete(productPlansTable).where(eq(productPlansTable.id, id));
    res.json({ deleted: true });
  } catch (err) {
    console.error("Admin delete plan error:", err);
    res.status(500).json({ message: "刪除方案失敗" });
  }
});

// ---------- Admin: backwards-compat aliases that admin-crowdfunding.tsx still calls ----------
// Keep the old admin-crowdfunding page partly functional (read-only history)
router.get("/admin/crowdfunding", requireAdmin, async (req, res, next) => {
  req.url = "/admin/products";
  (router as any).handle(req, res, next);
});

// Missing plan-code check (legacy backfill utility)
router.get("/admin/products/missing-plan-code", requireAdmin, async (_req, res) => {
  try {
    const productLike = sql`(${ordersTable.productName} ILIKE ${"%AI 影音%"} OR ${ordersTable.productName} ILIKE ${"%ai-video%"})`;
    const orphanOrders = await db
      .select({ id: ordersTable.id, orderNumber: ordersTable.orderNumber, productName: ordersTable.productName, amount: ordersTable.amount, createdAt: ordersTable.createdAt })
      .from(ordersTable)
      .where(and(eq(ordersTable.status, "paid"), isNull(ordersTable.planCode), productLike));
    const purchaseLike = sql`(${purchasesTable.productName} ILIKE ${"%AI 影音%"} OR ${purchasesTable.productName} ILIKE ${"%ai-video%"})`;
    const orphanPurchases = await db
      .select({ id: purchasesTable.id, productName: purchasesTable.productName, amount: purchasesTable.amount, createdAt: purchasesTable.createdAt })
      .from(purchasesTable)
      .where(and(eq(purchasesTable.status, "completed"), isNull(purchasesTable.planCode), purchaseLike));
    res.json({ orders: orphanOrders, purchases: orphanPurchases, totalMissing: orphanOrders.length + orphanPurchases.length });
  } catch (err) {
    console.error("Missing plan-code check error:", err);
    res.status(500).json({ message: "查詢失敗" });
  }
});

export default router;
