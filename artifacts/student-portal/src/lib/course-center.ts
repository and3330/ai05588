/** Shared constants for the course-centered admin (phase 1 consolidation). */
export const STAFF_COURSE_SLUG = "ai-staff-gorkbot";

/** Plans whose price/title/status are owned by the AI 超級主理人 course sale settings. */
export const MANAGED_PLAN_CODES = [
  "ai-staff-package-physical",
  "ai-staff-package-live",
  "ai-staff-package-live-standard",
  "ai-staff-monthly-live-year",
] as const;

/** Plans whose price/isActive are owned by the central commerce pricing (統一價格管理). */
export const CENTRAL_PRICED_PLAN_CODES = [...MANAGED_PLAN_CODES, "seminar", "vibe02", "vibe-01", "vibecoding-single", "vibecoding-starter-six"] as const;
export function isCentralPricedPlanCode(code: string | null | undefined) {
  return !!code && (CENTRAL_PRICED_PLAN_CODES as readonly string[]).includes(code);
}
export const CENTRAL_PRICING_HREF = "/admin/products#commerce-pricing";

/** Parent products whose generic edit/create-child actions are guarded by the API. */
export const MANAGED_PRODUCT_SLUGS = ["ai-staff-packages", "ai-monthly-live"] as const;

export const MONTHLY_LIVE_SALE_PATH = `/physical-classes/register?courseSlug=${STAFF_COURSE_SLUG}&offer=monthly-live`;

export type CourseTab = "basic" | "lessons" | "sales" | "cohorts" | "students";
export const COURSE_TABS: Array<{ id: CourseTab; label: string }> = [
  { id: "basic", label: "基本設定" },
  { id: "lessons", label: "課程單元" },
  { id: "sales", label: "銷售方案" },
  { id: "cohorts", label: "梯次與報名" },
  { id: "students", label: "學員與權益" },
];
export function courseTabsForRole(role: string | null | undefined) {
  return role === "admin" ? COURSE_TABS
    : role === "sub_admin" ? COURSE_TABS.filter(t => t.id === "cohorts" || t.id === "students") : [];
}

export function courseWorkspaceHref(courseSlug: string, tab: CourseTab = "basic") {
  return `/admin/courses?course=${encodeURIComponent(courseSlug)}&tab=${tab}`;
}

/** Products page is the single editor for sale plans, including the staff special config. */
export function productsHref(courseSlug?: string) {
  return `/admin/products${courseSlug ? `?course=${encodeURIComponent(courseSlug)}` : ""}`;
}
export const STAFF_SALES_HREF = productsHref(STAFF_COURSE_SLUG);

export function isManagedPlanCode(code: string | null | undefined) {
  return !!code && (MANAGED_PLAN_CODES as readonly string[]).includes(code);
}
export function isManagedProductSlug(slug: string | null | undefined) {
  return !!slug && (MANAGED_PRODUCT_SLUGS as readonly string[]).includes(slug);
}
