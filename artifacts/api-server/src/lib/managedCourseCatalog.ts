import { and, eq, inArray } from "drizzle-orm";
import { productsTable, productPlansTable } from "@workspace/db/schema";
import type { DbExecutor } from "./userEvents";

export const COURSE_MANAGED_PRODUCTS = ["ai-staff-packages", "ai-monthly-live"];
export const COURSE_MANAGED_PLANS = ["ai-staff-package-physical", "ai-staff-package-live", "ai-staff-package-live-standard", "ai-staff-monthly-live-year"];
export const COURSE_CATALOG_EDITOR = "/student-portal/admin/courses?course=ai-staff-gorkbot&tab=sales";
export const managedCatalogConflict = {
  code: "COURSE_MANAGED_CATALOG",
  message: "此方案由課程中心統一管理，請到「AI 超級主理人 → 販售方案」調整，避免覆蓋套裝價格與權益設定。",
  editUrl: COURSE_CATALOG_EDITOR,
};

/** Catalog overview must not become a second writer for dedicated course offers. */
export async function isManagedCatalogWrite(reader: DbExecutor, input: {
  productId?: number; planId?: number; newSlug?: unknown; newPlanCode?: unknown; destinationProductId?: number;
}): Promise<boolean> {
  if (typeof input.newSlug === "string" && COURSE_MANAGED_PRODUCTS.includes(input.newSlug)) return true;
  if (typeof input.newPlanCode === "string" && COURSE_MANAGED_PLANS.includes(input.newPlanCode)) return true;
  const productIds = new Set<number>();
  for (const id of [input.productId, input.destinationProductId]) {
    if (Number.isSafeInteger(id) && id! > 0) productIds.add(id!);
  }
  if (Number.isSafeInteger(input.planId) && input.planId! > 0) {
    const [plan] = await reader.select({ productId: productPlansTable.productId, code: productPlansTable.code })
      .from(productPlansTable).where(eq(productPlansTable.id, input.planId!)).limit(1);
    if (plan) {
      if (COURSE_MANAGED_PLANS.includes(plan.code)) return true;
      productIds.add(plan.productId);
    }
  }
  if (!productIds.size) return false;
  const [managedParent] = await reader.select({ id: productsTable.id }).from(productsTable)
    .where(and(inArray(productsTable.id, [...productIds]), inArray(productsTable.slug, COURSE_MANAGED_PRODUCTS))).limit(1);
  if (managedParent) return true;
  // Protect reserved offers even if older data placed them under a different parent.
  const [managedChild] = await reader.select({ id: productPlansTable.id }).from(productPlansTable)
    .where(and(inArray(productPlansTable.productId, [...productIds]), inArray(productPlansTable.code, COURSE_MANAGED_PLANS))).limit(1);
  return !!managedChild;
}
