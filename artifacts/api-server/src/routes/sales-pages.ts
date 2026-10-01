import { Router, type Request, type Response, type NextFunction, type IRouter } from "express";
import { eq, and, gte, sql, inArray, desc } from "drizzle-orm";
import { db } from "@workspace/db";
import {
  salesPagesTable,
  productsTable,
  productPlansTable,
  ordersTable,
  purchasesTable,
  usersTable,
} from "@workspace/db/schema";

const router: IRouter = Router();

async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const userId = req.session.userId;
  if (!userId) { res.status(401).json({ message: "未登入" }); return; }
  const [u] = await db.select({ role: usersTable.role }).from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (!u || u.role !== "admin") { res.status(403).json({ message: "沒有管理員權限" }); return; }
  next();
}

// ---------- Public: resolve a sales-page path -> product + plans ----------
// Used by landing pages to fetch their canonical product/plan mapping from DB.
router.get("/sales-pages/by-path", async (req, res) => {
  const path = String(req.query.path || "").trim();
  if (!path) { res.status(400).json({ message: "缺少 path" }); return; }
  try {
    const [page] = await db.select().from(salesPagesTable).where(eq(salesPagesTable.path, path)).limit(1);
    if (!page || !page.isActive) { res.status(404).json({ message: "Sales page not found" }); return; }
    let product = null as any;
    let plans: any[] = [];
    if (page.productId != null) {
      const [p] = await db.select().from(productsTable).where(eq(productsTable.id, page.productId)).limit(1);
      if (p) {
        product = { id: p.id, slug: p.slug, title: p.title, subtitle: p.subtitle, brandColor: p.brandColor, currency: p.currency };
        const planRows = await db.select().from(productPlansTable).where(eq(productPlansTable.productId, p.id));
        plans = planRows
          .filter((pl) => pl.isActive)
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((pl) => ({
            id: pl.id, code: pl.code, title: pl.title, description: pl.description,
            price: pl.price, originalPrice: pl.originalPrice, badge: pl.badge,
            includesPhysicalClass: pl.includesPhysicalClass,
            allowPhysicalAddon: pl.allowPhysicalAddon,
            grantsCourseCodes: pl.grantsCourseCodes,
            features: pl.features || [], sortOrder: pl.sortOrder,
          }));
      }
    }
    res.json({
      page: { path: page.path, label: page.label, defaultPlanCode: page.defaultPlanCode, notes: page.notes },
      product,
      plans,
    });
  } catch (err) {
    console.error("Sales-page by-path error:", err);
    res.status(500).json({ message: "Failed to fetch sales page" });
  }
});

// ---------- Admin: overview with 30d order aggregation ----------
router.get("/admin/sales-pages", requireAdmin, async (_req, res) => {
  try {
    const pages = await db
      .select({
        id: salesPagesTable.id,
        path: salesPagesTable.path,
        label: salesPagesTable.label,
        productId: salesPagesTable.productId,
        defaultPlanCode: salesPagesTable.defaultPlanCode,
        matchPlanCodes: salesPagesTable.matchPlanCodes,
        notes: salesPagesTable.notes,
        isActive: salesPagesTable.isActive,
        productSlug: productsTable.slug,
        productTitle: productsTable.title,
      })
      .from(salesPagesTable)
      .leftJoin(productsTable, eq(salesPagesTable.productId, productsTable.id))
      .orderBy(salesPagesTable.path);

    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    // Pre-fetch product_id -> plan codes map so pages with no defaultPlanCode can aggregate by product.
    const allPlans = await db.select({ code: productPlansTable.code, productId: productPlansTable.productId }).from(productPlansTable);
    const productPlanCodes = new Map<number, string[]>();
    for (const p of allPlans) {
      if (!productPlanCodes.has(p.productId)) productPlanCodes.set(p.productId, []);
      productPlanCodes.get(p.productId)!.push(p.code);
    }

    const result = await Promise.all(pages.map(async (page) => {
      // Determine which plan_codes to aggregate by.
      let codes: string[] = [];
      const explicitCodes = (page.matchPlanCodes || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (explicitCodes.length > 0) codes = explicitCodes;
      else if (page.defaultPlanCode) codes = [page.defaultPlanCode];
      else if (page.productId != null) codes = productPlanCodes.get(page.productId) || [];

      let orders30d = 0;
      let revenue30d = 0;
      let lastOrderAt: Date | null = null;

      if (codes.length > 0) {
        const [purchaseAgg, orderAgg, lastPurchase, lastOrder] = await Promise.all([
          db.select({ c: sql<number>`count(*)::int`, sum: sql<number>`coalesce(sum(${purchasesTable.amount}),0)::int` })
            .from(purchasesTable)
            .where(and(eq(purchasesTable.status, "completed"), inArray(purchasesTable.planCode, codes), gte(purchasesTable.createdAt, thirtyDaysAgo))),
          db.select({ c: sql<number>`count(*)::int`, sum: sql<number>`coalesce(sum(${ordersTable.amount}),0)::int` })
            .from(ordersTable)
            .where(and(eq(ordersTable.status, "paid"), inArray(ordersTable.planCode, codes), gte(ordersTable.createdAt, thirtyDaysAgo))),
          db.select({ at: purchasesTable.createdAt })
            .from(purchasesTable)
            .where(and(eq(purchasesTable.status, "completed"), inArray(purchasesTable.planCode, codes)))
            .orderBy(desc(purchasesTable.createdAt)).limit(1),
          db.select({ at: ordersTable.createdAt })
            .from(ordersTable)
            .where(and(eq(ordersTable.status, "paid"), inArray(ordersTable.planCode, codes)))
            .orderBy(desc(ordersTable.createdAt)).limit(1),
        ]);
        orders30d = (purchaseAgg[0]?.c || 0) + (orderAgg[0]?.c || 0);
        // purchases.amount is in cents/smallest unit; orders.amount is TWD direct.
        // For a rough comparable revenue number, just sum both as-is and let the UI label clarify.
        revenue30d = (purchaseAgg[0]?.sum || 0) + (orderAgg[0]?.sum || 0);
        const candidates = [lastPurchase[0]?.at, lastOrder[0]?.at].filter(Boolean) as Date[];
        if (candidates.length > 0) lastOrderAt = new Date(Math.max(...candidates.map((d) => new Date(d).getTime())));
      }

      return {
        ...page,
        orders30d,
        revenue30d,
        lastOrderAt: lastOrderAt ? lastOrderAt.toISOString() : null,
        aggregatedPlanCodes: codes,
      };
    }));

    res.json(result);
  } catch (err) {
    console.error("Admin sales-pages list error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/admin/sales-pages", requireAdmin, async (req, res) => {
  const b = req.body as any;
  if (!b.path?.trim()) { res.status(400).json({ message: "請填寫路徑" }); return; }
  if (!b.label?.trim()) { res.status(400).json({ message: "請填寫名稱" }); return; }
  try {
    const [row] = await db.insert(salesPagesTable).values({
      path: b.path.trim(),
      label: b.label.trim(),
      productId: typeof b.productId === "number" ? b.productId : null,
      defaultPlanCode: b.defaultPlanCode || null,
      matchPlanCodes: b.matchPlanCodes || null,
      notes: b.notes || null,
      isActive: b.isActive !== false,
    }).returning();
    res.json(row);
  } catch (err: any) {
    if (err?.code === "23505") { res.status(409).json({ message: "此路徑已存在" }); return; }
    console.error("Create sales-page error:", err);
    res.status(500).json({ message: "建立失敗" });
  }
});

router.put("/admin/sales-pages/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) { res.status(400).json({ message: "無效的 ID" }); return; }
  const b = req.body as any;
  const patch: Record<string, any> = { updatedAt: new Date() };
  if (typeof b.label === "string" && b.label.trim()) patch.label = b.label.trim();
  if (b.productId !== undefined) patch.productId = b.productId === null ? null : Number(b.productId);
  if (b.defaultPlanCode !== undefined) patch.defaultPlanCode = b.defaultPlanCode || null;
  if (b.matchPlanCodes !== undefined) patch.matchPlanCodes = b.matchPlanCodes || null;
  if (b.notes !== undefined) patch.notes = b.notes || null;
  if (typeof b.isActive === "boolean") patch.isActive = b.isActive;
  try {
    const [row] = await db.update(salesPagesTable).set(patch).where(eq(salesPagesTable.id, id)).returning();
    if (!row) { res.status(404).json({ message: "找不到此銷售頁" }); return; }
    res.json(row);
  } catch (err) {
    console.error("Update sales-page error:", err);
    res.status(500).json({ message: "更新失敗" });
  }
});

router.delete("/admin/sales-pages/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) { res.status(400).json({ message: "無效的 ID" }); return; }
  try {
    await db.delete(salesPagesTable).where(eq(salesPagesTable.id, id));
    res.json({ deleted: true });
  } catch (err) {
    console.error("Delete sales-page error:", err);
    res.status(500).json({ message: "刪除失敗" });
  }
});

export default router;
