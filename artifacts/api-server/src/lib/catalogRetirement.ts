import { eq, inArray, sql } from "drizzle-orm";
import { db } from "@workspace/db";
import {
  productPlansTable as plans, productPlanCourseAccessLevelsTable as mappings,
} from "@workspace/db/schema";

type Reader = Pick<typeof db, "select">;
export const RETIREMENT_MESSAGE = "此方案已有訂單或權益依賴，不能改寫購買內容。請建立新方案；原方案可封存並保留歷史查詢。";
export const LEGACY_READONLY = {
  code: "LEGACY_MODULE_READ_ONLY",
  message: "舊版募資入口已改為唯讀，請到課程中心或方案與套裝管理新設定。",
  editUrl: "/student-portal/admin/products",
};

/** Dependency counts overlap by design. They are records, never unique buyers. */
export async function getPlanDependencies(reader: Reader = db, ids?: number[]) {
  if (ids?.length === 0) return new Map<number, PlanDependencies>();
  const rows = await reader.select({
    id: plans.id,
    purchaseCount: sql<number>`(SELECT count(*)::int FROM purchases p WHERE p.plan_code = product_plans.code)`,
    orderCount: sql<number>`(SELECT count(*)::int FROM orders o WHERE o.plan_code = product_plans.code
      OR EXISTS (SELECT 1 FROM order_lines l WHERE l.order_id = o.id AND l.product_plan_id = product_plans.id))`,
    bundleCount: sql<number>`(SELECT count(*)::int FROM course_bundles b
      WHERE EXISTS (SELECT 1 FROM jsonb_array_elements(b.items) item WHERE item->>'planCode' = product_plans.code))`,
    registrationCount: sql<number>`(SELECT count(*)::int FROM cohort_registrations r WHERE r.plan_code = product_plans.code)`,
    seatCount: sql<number>`(SELECT count(*)::int FROM course_seat_entitlements s WHERE s.plan_code = product_plans.code)`,
    entitlementCount: sql<number>`(SELECT count(*)::int FROM course_access_entitlements e WHERE e.plan_code = product_plans.code)
      + (SELECT count(*)::int FROM timed_course_access t WHERE t.plan_code = product_plans.code)`,
    pendingCount: sql<number>`(
      (SELECT count(*) FROM purchases p WHERE p.plan_code = product_plans.code AND p.status = 'pending')
      + (SELECT count(*) FROM orders o WHERE o.plan_code = product_plans.code AND o.status = 'pending')
      + (SELECT count(*) FROM cohort_registrations r WHERE r.plan_code = product_plans.code AND r.status = 'held')
      + (SELECT count(*) FROM course_bundles b WHERE b.payment_status = 'pending'
        AND EXISTS (SELECT 1 FROM jsonb_array_elements(b.items) item WHERE item->>'planCode' = product_plans.code))
    )::int`,
    // This is a conservative warning, NOT proof that the historical grant can
    // be reconstructed. Do not synthesize a historical snapshot from today's plan.
    legacyUnsnapshottedCount: sql<number>`(
      (SELECT count(*) FROM purchases p WHERE p.plan_code = product_plans.code)
      + (SELECT count(*) FROM orders o WHERE o.plan_code = product_plans.code
        AND NOT EXISTS (SELECT 1 FROM order_lines l WHERE l.order_id = o.id AND l.course_grant_snapshot IS NOT NULL)
        AND NOT EXISTS (SELECT 1 FROM course_bundles b WHERE b.order_id = o.id))
    )::int`,
  }).from(plans).where(ids ? inArray(plans.id, ids) : undefined);
  return new Map(rows.map(({ id, ...counts }) => {
    const hasReferences = counts.purchaseCount + counts.orderCount + counts.bundleCount
      + counts.registrationCount + counts.seatCount + counts.entitlementCount > 0;
    return [id, { ...counts, hasReferences, rightsLocked: hasReferences }];
  }));
}
export type PlanDependencies = {
  purchaseCount: number; orderCount: number; bundleCount: number; registrationCount: number;
  seatCount: number; entitlementCount: number; pendingCount: number; legacyUnsnapshottedCount: number;
  hasReferences: boolean; rightsLocked: boolean;
};

function setKey(value: unknown) {
  return JSON.stringify(Array.isArray(value) ? [...value].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))) : value);
}
export function changesPurchasedRights(
  old: { grantsCourseCodes: string[]; includesPhysicalClass: boolean; allowPhysicalAddon: boolean; productId: number; seatDeliveryMode?: string | null },
  patch: Record<string, unknown>,
  currentMappings: { courseId: number; accessLevelId: number }[],
) {
  for (const field of ["includesPhysicalClass", "allowPhysicalAddon", "productId", "seatDeliveryMode"] as const) {
    if (patch[field] !== undefined && patch[field] !== old[field]) return true;
  }
  if (patch.grantsCourseCodes !== undefined && setKey(patch.grantsCourseCodes) !== setKey(old.grantsCourseCodes)) return true;
  if (patch.courseAccessLevels !== undefined) {
    const input = patch.courseAccessLevels;
    if (!Array.isArray(input)) return true;
    const normalize = (arr: typeof currentMappings) => arr.map(m => `${m.courseId}:${m.accessLevelId}`).sort();
    if (JSON.stringify(normalize(input)) !== JSON.stringify(normalize(currentMappings))) return true;
  }
  return false;
}

/** Old legacy callbacks still read level definitions: freeze referenced levels. */
export async function levelHasOrderDependencies(levelId: number, reader: Reader = db) {
  const linked = await reader.select({ id: mappings.productPlanId }).from(mappings).where(eq(mappings.accessLevelId, levelId));
  const dependencies = await getPlanDependencies(reader, linked.map(p => p.id));
  return [...dependencies.values()].some(d => d.legacyUnsnapshottedCount > 0);
}
