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
  courseAccessLevelsTable,
  productPlanCourseAccessLevelsTable,
  productPlanServicesTable,
  servicesTable,
} from "@workspace/db/schema";

const router: IRouter = Router();
import { isManagedCatalogWrite, managedCatalogConflict } from "../lib/managedCourseCatalog";
import { getPlanDependencies, changesPurchasedRights, RETIREMENT_MESSAGE, LEGACY_READONLY } from "../lib/catalogRetirement";

// Keep reads/bookmarks working, but never route old writes into the live catalog.
router.all("/admin/crowdfunding{/*legacyPath}", requireAdmin, (req, res, next) => {
  if (req.method === "GET" || req.method === "HEAD") { next(); return; }
  res.status(409).json(LEGACY_READONLY);
});

function guardCourseManagedCatalog(kind: "new-product" | "product" | "new-plan" | "plan") {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const managed = await isManagedCatalogWrite(db, {
        newSlug: kind === "new-product" ? req.body?.slug : undefined,
        newPlanCode: kind === "new-plan" ? req.body?.code : undefined,
        productId: kind === "product" || kind === "new-plan" ? Number(req.params.id) : undefined,
        planId: kind === "plan" ? Number(req.params.id) : undefined,
        destinationProductId: kind === "plan" && typeof req.body?.productId === "number" ? req.body.productId : undefined,
      });
      if (managed) { res.status(409).json(managedCatalogConflict); return; }
      next();
    } catch (error) { next(error); }
  };
}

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

type PlanAccessLevelMapping = { courseId: number; accessLevelId: number };

async function validatePlanAccessLevelMappings(
  mappings: unknown,
  grantsCourseCodes: unknown,
): Promise<PlanAccessLevelMapping[]> {
  if (mappings === undefined) return [];
  if (!Array.isArray(mappings)) throw new Error("courseAccessLevels 必須為陣列");
  const normalized = mappings.map((m) => ({
    courseId: Number(m?.courseId),
    accessLevelId: Number(m?.accessLevelId),
  }));
  if (normalized.some((m) => !Number.isInteger(m.courseId) || !Number.isInteger(m.accessLevelId) || m.courseId <= 0 || m.accessLevelId <= 0)
    || new Set(normalized.map((m) => m.courseId)).size !== normalized.length) {
    throw new Error("每門課程只能設定一個有效權限等級");
  }
  if (normalized.length === 0) return normalized;
  const levelIds = normalized.map((m) => m.accessLevelId);
  const rows = await db.select({
    id: courseAccessLevelsTable.id, courseId: courseAccessLevelsTable.courseId,
    isActive: courseAccessLevelsTable.isActive, archivedAt: courseAccessLevelsTable.archivedAt,
    courseSlug: coursesTable.slug,
  }).from(courseAccessLevelsTable)
    .innerJoin(coursesTable, eq(courseAccessLevelsTable.courseId, coursesTable.id))
    .where(inArray(courseAccessLevelsTable.id, levelIds));
  const grants = Array.isArray(grantsCourseCodes) ? grantsCourseCodes : [];
  if (rows.length !== normalized.length || new Set(grants).size !== grants.length || grants.length !== normalized.length || normalized.some((m) => {
    const level = rows.find((r) => r.id === m.accessLevelId);
    return !level || level.courseId !== m.courseId || !level.isActive || level.archivedAt !== null || !grants.includes(level.courseSlug);
  })) {
    throw new Error("權限等級必須啟用、屬於對應課程，且課程必須列在 grantsCourseCodes");
  }
  return normalized;
}

async function replacePlanAccessLevelMappings(planId: number, mappings: PlanAccessLevelMapping[]) {
  await db.transaction(async (tx) => {
    await tx.delete(productPlanCourseAccessLevelsTable).where(eq(productPlanCourseAccessLevelsTable.productPlanId, planId));
    if (mappings.length) await tx.insert(productPlanCourseAccessLevelsTable).values(
      mappings.map((m) => ({ productPlanId: planId, courseId: m.courseId, accessLevelId: m.accessLevelId })),
    );
  });
}

async function getPlanAccessLevelMappings(planIds: number[]) {
  if (!planIds.length) return new Map<number, PlanAccessLevelMapping[]>();
  const rows = await db.select({
    productPlanId: productPlanCourseAccessLevelsTable.productPlanId,
    courseId: productPlanCourseAccessLevelsTable.courseId,
    accessLevelId: productPlanCourseAccessLevelsTable.accessLevelId,
  }).from(productPlanCourseAccessLevelsTable)
    .where(inArray(productPlanCourseAccessLevelsTable.productPlanId, planIds));
  const result = new Map<number, PlanAccessLevelMapping[]>();
  for (const row of rows) result.set(row.productPlanId, [...(result.get(row.productPlanId) ?? []), { courseId: row.courseId, accessLevelId: row.accessLevelId }]);
  return result;
}

async function getPlanServiceIds(planIds: number[], activeOnly = false) {
  if (!planIds.length) return new Map<number, number[]>();
  const rows = await db.select({
    productPlanId: productPlanServicesTable.productPlanId,
    serviceId: productPlanServicesTable.serviceId,
  }).from(productPlanServicesTable)
    .innerJoin(servicesTable, eq(productPlanServicesTable.serviceId, servicesTable.id))
    .where(activeOnly
      ? and(inArray(productPlanServicesTable.productPlanId, planIds), eq(servicesTable.isActive, true))
      : inArray(productPlanServicesTable.productPlanId, planIds));
  const result = new Map<number, number[]>();
  for (const row of rows) result.set(row.productPlanId, [...(result.get(row.productPlanId) ?? []), row.serviceId]);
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

    const [counts, planServices] = await Promise.all([
      countPaidByPlanCodes(allPlans.map((p) => p.code)),
      getPlanServiceIds(plans.map((p) => p.id), true),
    ]);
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
        includesPhysicalClass: p.includesPhysicalClass,
        seatDeliveryMode: p.seatDeliveryMode,
        partySize: p.partySize,
        allowPhysicalAddon: p.allowPhysicalAddon,
        grantsCourseCodes: p.grantsCourseCodes,
        originalPrice: p.originalPrice ?? null,
        badge: p.badge,
        features: p.features || [],
        sortOrder: p.sortOrder,
        allowedServiceIds: planServices.get(p.id) ?? [],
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
    const levels = await db.select({ id: courseAccessLevelsTable.id })
      .from(courseAccessLevelsTable)
      .where(and(eq(courseAccessLevelsTable.courseId, course.id), eq(courseAccessLevelsTable.isActive, true)));
    res.json({ slug, count: Number(row?.value ?? 0), activeAccessLevelCount: levels.length });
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
    const [accessMappings, planServices, counts, dependencies] = await Promise.all([
      getPlanAccessLevelMappings(allPlans.map((plan) => plan.id)),
      getPlanServiceIds(allPlans.map((plan) => plan.id)),
      countPaidByPlanCodes(allPlans.map((p) => p.code)),
      getPlanDependencies(db, allPlans.map(p => p.id)),
    ]);

    const payload = products.map((p) => {
      const plans = allPlans
        .filter((pl) => pl.productId === p.id)
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((pl) => ({ ...pl, courseAccessLevels: accessMappings.get(pl.id) ?? [], allowedServiceIds: planServices.get(pl.id) ?? [], paidCount: counts[pl.code] || 0, dependencies: dependencies.get(pl.id) }));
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
        includesPhysicalClass: productPlansTable.includesPhysicalClass,
        allowPhysicalAddon: productPlansTable.allowPhysicalAddon,
        productSlug: productsTable.slug,
        productTitle: productsTable.title,
        campaignSlug: productsTable.slug,
        campaignTitle: productsTable.title,
        isActive: productPlansTable.isActive,
      })
      .from(productPlansTable)
      .leftJoin(productsTable, eq(productPlansTable.productId, productsTable.id))
      .orderBy(productPlansTable.sortOrder);
    const {readCommercePricing}=await import("../lib/commercePricing");
    const pricing=await readCommercePricing();
    res.json([...rows,...(["live","physical"] as const).map(mode=>({
      code:`entrepreneur-staff-${mode}`,title:`創業家＋超級員工合購（${mode==="live"?"直播":"實體"}）`,
      price:pricing.bundle.priceTwd ?? 0,productSlug:"staff-bundle",productTitle:"雙課合購",isActive:pricing.bundle.enabled,
    }))]);
  } catch (err) {
    console.error("Admin plans-list error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

// ---------- Admin: create / update / delete product ----------
router.post("/admin/products", requireAdmin, guardCourseManagedCatalog("new-product"), async (req, res) => {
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

router.put("/admin/products/:id", requireAdmin, guardCourseManagedCatalog("product"), async (req, res) => {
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
    if (typeof b.currency === "string" && b.currency.toUpperCase() !== "TWD") {
      const [included] = await db.select({ id: productPlansTable.id }).from(productPlansTable)
        .where(and(eq(productPlansTable.productId, id), eq(productPlansTable.includesPhysicalClass, true))).limit(1);
      if (included) { res.status(400).json({ message: "包含實體課的方案僅支援 TWD，請先取消方案的包含實體課設定" }); return; }
    }
    const [row] = await db.update(productsTable).set(patch).where(eq(productsTable.id, id)).returning();
    if (!row) { res.status(404).json({ message: "找不到產品" }); return; }
    res.json({ ...row, deadline: row.deadline.toISOString() });
  } catch (err) {
    console.error("Admin update product error:", err);
    res.status(500).json({ message: "更新失敗" });
  }
});

// ---------- Admin: plan CRUD ----------
router.post("/admin/products/:id/plans", requireAdmin, guardCourseManagedCatalog("new-plan"), async (req, res) => {
  const productId = Number(req.params.id);
  if (!Number.isFinite(productId)) { res.status(400).json({ message: "無效的產品 ID" }); return; }
  const b = req.body as any;
  if (!b.code || !/^[a-z0-9-]+$/.test(b.code)) { res.status(400).json({ message: "方案代碼必須為小寫英數字與連字號" }); return; }
  if (!b.title?.trim()) { res.status(400).json({ message: "請填寫方案標題" }); return; }
  if (typeof b.price !== "number" || b.price < 0) { res.status(400).json({ message: "價格必須為非負數字" }); return; }
  if (b.includesPhysicalClass !== undefined && typeof b.includesPhysicalClass !== "boolean") {
    res.status(400).json({ message: "includesPhysicalClass 必須為布林值" }); return;
  }
  if (b.allowPhysicalAddon !== undefined && typeof b.allowPhysicalAddon !== "boolean") {
    res.status(400).json({ message: "allowPhysicalAddon 必須為布林值" }); return;
  }
  try {
    const [product] = await db.select().from(productsTable).where(eq(productsTable.id, productId)).limit(1);
    if (!product) { res.status(404).json({ message: "找不到產品" }); return; }
    if (b.seatDeliveryMode != null && (!["physical", "live"].includes(b.seatDeliveryMode) || b.includesPhysicalClass !== true ||
      !Array.isArray(b.grantsCourseCodes) || b.grantsCourseCodes.length !== 1 || product.currency.toUpperCase() !== "TWD")) {
      res.status(400).json({ message: "選課券須為 TWD、包含上課資格，並對應單一課程及授課方式" }); return;
    }
    if (b.includesPhysicalClass === true && product.currency.toUpperCase() !== "TWD") {
      res.status(400).json({ message: "包含實體課的方案僅支援 TWD" }); return;
    }
    const partyError = partySizeError(b.partySize ?? 1, { includesPhysicalClass: b.includesPhysicalClass ?? false, seatDeliveryMode: b.seatDeliveryMode ?? null,
      grantsCourseCodes: Array.isArray(b.grantsCourseCodes) ? b.grantsCourseCodes : [], currency: product.currency });
    if (partyError) { res.status(400).json({ message: partyError }); return; }
    const mappings = await validatePlanAccessLevelMappings(b.courseAccessLevels, Array.isArray(b.grantsCourseCodes) ? b.grantsCourseCodes : []);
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
      includesPhysicalClass: b.includesPhysicalClass ?? false,
      seatDeliveryMode: b.seatDeliveryMode ?? null,
      allowPhysicalAddon: b.allowPhysicalAddon ?? true,
      partySize: b.partySize ?? 1,
      welcomeEmailTemplateCode: typeof b.welcomeEmailTemplateCode === "string" && b.welcomeEmailTemplateCode.trim() ? b.welcomeEmailTemplateCode : null,
      sortOrder: typeof b.sortOrder === "number" ? b.sortOrder : 0,
      isActive: b.isActive !== false,
    }).returning();
    if (b.courseAccessLevels !== undefined) await replacePlanAccessLevelMappings(row.id, mappings);
    res.json({ ...row, courseAccessLevels: mappings });
  } catch (err) {
    console.error("Admin create plan error:", err);
    res.status(500).json({ message: "建立方案失敗" });
  }
});

/**
 * Why a plan cannot cover this many people, or null. A party plan sells one course in TWD;
 * if it includes a class, each person gets a class voucher rather than a date picked now.
 */
function partySizeError(size: unknown, plan: { includesPhysicalClass: boolean; seatDeliveryMode: string | null; grantsCourseCodes: string[]; currency: string }) {
  if (!Number.isSafeInteger(size) || (size as number) < 1 || (size as number) > 10) return "同行人數須為 1 到 10 的整數";
  if (size === 1) return null;
  if (plan.grantsCourseCodes.length !== 1 || plan.currency.toUpperCase() !== "TWD") return "同行方案須為 TWD，且只對應一門課";
  if (plan.includesPhysicalClass && !plan.seatDeliveryMode) return "含實體課的同行方案須用選課券（每人一張，付款後各自選日期）";
  return null;
}

router.put("/admin/plans/:id", requireAdmin, guardCourseManagedCatalog("plan"), async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) { res.status(400).json({ message: "無效的方案 ID" }); return; }
  const b = req.body as any;
  const { PRICING_CODES } = await import("../lib/commercePricing");
  const [pricedPlan] = await db.select().from(productPlansTable).where(eq(productPlansTable.id,id));
  if (pricedPlan && Object.values(PRICING_CODES).some(c=>c===pricedPlan.code) &&
    ((b.price !== undefined && b.price !== pricedPlan.price) || (b.isActive !== undefined && b.isActive !== pricedPlan.isActive))) {
    res.status(409).json({message:"此方案的售價與上架狀態請至統一價格管理設定"}); return;
  }
  if (b.includesPhysicalClass !== undefined && typeof b.includesPhysicalClass !== "boolean") {
    res.status(400).json({ message: "includesPhysicalClass 必須為布林值" }); return;
  }
  if (b.allowPhysicalAddon !== undefined && typeof b.allowPhysicalAddon !== "boolean") {
    res.status(400).json({ message: "allowPhysicalAddon 必須為布林值" }); return;
  }
  const patch: Record<string, any> = { updatedAt: new Date() };
  if (b.seatDeliveryMode !== undefined) patch.seatDeliveryMode = b.seatDeliveryMode;
  if (typeof b.includesPhysicalClass === "boolean") patch.includesPhysicalClass = b.includesPhysicalClass;
  if (typeof b.allowPhysicalAddon === "boolean") patch.allowPhysicalAddon = b.allowPhysicalAddon;
  if (b.partySize !== undefined) patch.partySize = b.partySize;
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
  if (pricedPlan && Object.values(PRICING_CODES).some(c=>c===pricedPlan.code)) {
    delete patch.price;
    delete patch.isActive;
  }
  try {
    const [existing] = await db.select().from(productPlansTable).where(eq(productPlansTable.id, id)).limit(1);
    if (!existing) { res.status(404).json({ message: "找不到方案" }); return; }
    const mode = b.seatDeliveryMode !== undefined ? b.seatDeliveryMode : existing.seatDeliveryMode;
    if (mode != null && (!["physical", "live"].includes(mode) ||
      !(b.includesPhysicalClass ?? existing.includesPhysicalClass) ||
      !Array.isArray(b.grantsCourseCodes ?? existing.grantsCourseCodes) ||
      (b.grantsCourseCodes ?? existing.grantsCourseCodes).length !== 1)) {
      res.status(400).json({ message: "選課券須包含上課資格，並對應單一課程及授課方式" }); return;
    }
    {
      const [product] = await db.select().from(productsTable).where(eq(productsTable.id, patch.productId ?? existing.productId)).limit(1);
      const partyError = partySizeError(b.partySize ?? existing.partySize, {
        includesPhysicalClass: b.includesPhysicalClass ?? existing.includesPhysicalClass, seatDeliveryMode: mode ?? null,
        grantsCourseCodes: Array.isArray(b.grantsCourseCodes) ? b.grantsCourseCodes : existing.grantsCourseCodes, currency: product?.currency ?? "" });
      if (partyError) { res.status(400).json({ message: partyError }); return; }
    }
    const dependencies = (await getPlanDependencies(db, [id])).get(id);
    const currentMappings = (await getPlanAccessLevelMappings([id])).get(id) ?? [];
    if (dependencies?.rightsLocked && changesPurchasedRights(existing, b, currentMappings)) {
      res.status(409).json({ code: "PURCHASED_RIGHTS_LOCKED", message: RETIREMENT_MESSAGE, dependencies });
      return;
    }
    if (b.includesPhysicalClass ?? existing.includesPhysicalClass) {
      const [product] = await db.select().from(productsTable)
        .where(eq(productsTable.id, patch.productId ?? existing.productId)).limit(1);
      if (!product || product.currency.toUpperCase() !== "TWD") {
        res.status(400).json({ message: "包含實體課的方案僅支援 TWD" }); return;
      }
    }
    const finalGrants = Array.isArray(b.grantsCourseCodes) ? b.grantsCourseCodes : existing.grantsCourseCodes;
    const mappings = b.courseAccessLevels === undefined
      ? undefined
      : await validatePlanAccessLevelMappings(b.courseAccessLevels, finalGrants);
    if (mappings !== undefined) {
      const currentMappings = (await getPlanAccessLevelMappings([id])).get(id) ?? [];
      // Do not silently convert an already-sold legacy plan into scoped
      // fulfillment. New scoped mappings start on an unsold plan; once opted
      // in, later mapping edits affect future immutable snapshots only.
      if (currentMappings.length === 0 && mappings.length > 0) {
        const paid = await countPaidByPlanCodes([existing.code]);
        if ((paid[existing.code] ?? 0) > 0) {
          res.status(400).json({ message: "已有成交紀錄的舊方案不可改為範圍權限；請建立新方案" });
          return;
        }
      }
    }
    const [row] = await db.update(productPlansTable).set(patch).where(eq(productPlansTable.id, id)).returning();
    if (mappings !== undefined) await replacePlanAccessLevelMappings(row.id, mappings);
    res.json({ ...row, courseAccessLevels: mappings ?? (await getPlanAccessLevelMappings([row.id])).get(row.id) ?? [] });
  } catch (err) {
    console.error("Admin update plan error:", err);
    res.status(500).json({ message: "更新方案失敗" });
  }
});

router.delete("/admin/plans/:id", requireAdmin, guardCourseManagedCatalog("plan"), async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) { res.status(400).json({ message: "無效的方案 ID" }); return; }
  try {
    const [plan] = await db.select().from(productPlansTable).where(eq(productPlansTable.id, id)).limit(1);
    if (!plan) { res.status(404).json({ message: "找不到方案" }); return; }
    // Never physically delete catalog identities: pending callbacks and older
    // order rows can reference them even when paidCount is still zero.
    const [row] = await db.update(productPlansTable).set({ isActive: false, updatedAt: new Date() }).where(eq(productPlansTable.id, id)).returning();
    res.json({ deactivated: true, plan: row });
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
