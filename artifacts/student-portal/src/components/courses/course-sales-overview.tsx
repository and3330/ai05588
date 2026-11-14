import React from "react";
import { Link } from "wouter";
import { AlertTriangle, ArrowUpRight, Copy, LockKeyhole, Plus, RefreshCw } from "lucide-react";
import { STAFF_COURSE_SLUG, STAFF_SALES_HREF, isCentralPricedPlanCode, isManagedPlanCode, isManagedProductSlug, productsHref } from "@/lib/course-center";
import { PlanEditorDialog, formatPlanPrice, type CourseOption, type Plan, type ServiceOption, type TmplOption } from "@/components/products/plan-editor";

type Product = { id: number; slug: string; title: string; currency: string; isActive: boolean; plans: Plan[] };
type Row = { product: Product; plan: Plan };
type Editor = { mode: "create" | "edit"; product: Product; plan: Plan | null; key: number };

/**
 * The plans that sell this course, edited right here: add one, change price and contents,
 * switch it on or off. It writes through the same admin endpoints as the cross-course
 * overview (/admin/products), so the two can never disagree. Plans whose price is managed
 * elsewhere (the fixed AI 超級主理人 packages, the centrally priced founder plans) stay
 * locked here and link to their own editor.
 */
export function CourseSalesOverview({ courseSlug, courseTitle }: { courseSlug: string; courseTitle: string }) {
  const [products, setProducts] = React.useState<Product[] | null>(null);
  const [courses, setCourses] = React.useState<CourseOption[]>([]);
  const [services, setServices] = React.useState<ServiceOption[]>([]);
  const [servicesLoading, setServicesLoading] = React.useState(true);
  const [templates, setTemplates] = React.useState<TmplOption[]>([]);
  const [err, setErr] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [busyId, setBusyId] = React.useState<number | "zone" | null>(null);
  const [editor, setEditor] = React.useState<Editor | null>(null);

  const load = React.useCallback(async () => {
    setErr(null);
    try {
      const [r, cr] = await Promise.all([
        fetch("/api/admin/products", { credentials: "include" }),
        fetch("/api/admin/courses", { credentials: "include" }),
      ]);
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.message || "讀取銷售方案失敗");
      const cd = await cr.json().catch(() => []);
      if (cr.ok && Array.isArray(cd)) setCourses(cd.map((c: CourseOption) => ({ id: c.id, slug: c.slug, title: c.title })));
      setProducts(Array.isArray(data) ? data : []);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "讀取銷售方案失敗");
    }
  }, []);
  React.useEffect(() => { setProducts(null); void load(); }, [load, courseSlug]);

  // What the plan editor needs: add-on services and welcome mail templates.
  React.useEffect(() => {
    let alive = true;
    fetch("/api/admin/services", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : { services: [] }))
      .then((d) => { if (alive) setServices(Array.isArray(d.services) ? d.services : []); })
      .catch(() => {})
      .finally(() => { if (alive) setServicesLoading(false); });
    fetch("/api/admin/email-templates", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : { templates: [] }))
      .then((d) => { if (alive) setTemplates((d.templates || []).map((t: TmplOption) => ({ code: t.code, name: t.name, isActive: t.isActive }))); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  const titles = React.useMemo(() => Object.fromEntries(courses.map((c) => [c.slug, c.title])), [courses]);
  const rows: Row[] | null = React.useMemo(() => {
    if (!products) return null;
    const list: Row[] = [];
    for (const p of products) for (const pl of p.plans || []) if ((pl.grantsCourseCodes || []).includes(courseSlug)) list.push({ product: p, plan: pl });
    return list.sort((a, b) => Number(b.plan.isActive) - Number(a.plan.isActive) || a.plan.sortOrder - b.plan.sortOrder);
  }, [products, courseSlug]);
  // New plans go into the course's own sale zone: the product carrying the same code as the course.
  const zone = products?.find((p) => p.slug === courseSlug) ?? null;
  // AI 超級主理人 is sold through its fixed packages, which have their own editor.
  const zoneLocked = courseSlug === STAFF_COURSE_SLUG || isManagedProductSlug(courseSlug);
  const active = rows?.filter((r) => r.plan.isActive && r.product.isActive).length ?? 0;
  const overviewHref = productsHref(courseSlug);

  async function createZoneAndPlan() {
    setBusyId("zone"); setErr(null); setNotice(null);
    try {
      let target = zone;
      if (!target) {
        const res = await fetch("/api/admin/products", {
          method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slug: courseSlug, title: courseTitle, currency: "TWD", isActive: true }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || "建立銷售專區失敗");
        target = { id: data.id, slug: data.slug, title: data.title, currency: data.currency, isActive: data.isActive, plans: [] };
        await load();
      }
      setEditor({ mode: "create", product: target, plan: null, key: Date.now() });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "建立銷售專區失敗");
    } finally { setBusyId(null); }
  }

  async function toggleActive(plan: Plan) {
    setBusyId(plan.id); setErr(null); setNotice(null);
    // The endpoint replaces the plan, so every field it owns is sent back unchanged.
    const body: Record<string, unknown> = {
      code: plan.code, title: plan.title, description: plan.description, price: plan.price,
      originalPrice: plan.originalPrice, badge: plan.badge, features: plan.features,
      grantsCourseCodes: plan.grantsCourseCodes, welcomeEmailTemplateCode: plan.welcomeEmailTemplateCode,
      sortOrder: plan.sortOrder, isActive: !plan.isActive,
      includesPhysicalClass: !!plan.includesPhysicalClass,
      allowPhysicalAddon: plan.allowPhysicalAddon ?? true,
    };
    if (plan.courseAccessLevels) body.courseAccessLevels = plan.courseAccessLevels;
    try {
      const res = await fetch(`/api/admin/plans/${plan.id}`, { method: "PUT", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || "更新方案狀態失敗");
      setNotice(plan.isActive ? `「${plan.title}」已下架。` : `「${plan.title}」已上架，可以購買了。`);
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "更新方案狀態失敗");
    } finally { setBusyId(null); }
  }

  async function copyLink(productSlug: string, planCode: string) {
    const path = `/course/${productSlug}/checkout?plan=${encodeURIComponent(planCode)}`;
    // Without a configured public address the relative path is copied rather than a guessed domain.
    const baseUrl = import.meta.env.VITE_SITE_BASE_URL?.trim().replace(/\/+$/, "");
    try { await navigator.clipboard.writeText(baseUrl ? `${baseUrl}${path}` : path); setNotice("結帳連結已複製。"); }
    catch { setNotice(`結帳連結：${path}`); }
  }

  const btn = "inline-flex min-h-9 items-center gap-1 rounded-lg border border-border px-3 text-xs font-bold hover:bg-muted disabled:opacity-50";

  return (
    <section aria-labelledby="course-plans-h" className="space-y-4" data-testid="panel-course-sales-overview">
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-primary/20 bg-primary/[0.04] p-4">
        <div className="min-w-0">
          <h2 id="course-plans-h" className="text-lg font-display font-bold">「{courseTitle}」的銷售方案</h2>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">在這裡直接新增方案、改價格和內容、上架或下架。學員點購買後，會到這門課的結帳頁選這些方案。</p>
        </div>
        {!zoneLocked && (
          <button type="button" onClick={() => void createZoneAndPlan()} disabled={busyId === "zone" || !products} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-bold text-white hover:bg-primary/90 disabled:opacity-60" data-testid="button-add-course-plan">
            <Plus className="h-4 w-4" />{busyId === "zone" ? "準備中…" : "新增方案"}
          </button>
        )}
      </div>

      {courseSlug === STAFF_COURSE_SLUG && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900" data-testid="section-staff-managed-link">
          <span className="flex items-center gap-1.5"><LockKeyhole className="h-4 w-4" aria-hidden />AI 超級主理人固定方案的售價與內容範圍，在銷售方案頁的專屬設定編輯。</span>
          <Link href={STAFF_SALES_HREF} className="font-bold text-primary underline-offset-2 hover:underline" data-testid="link-staff-managed-editor">開啟專屬設定</Link>
        </div>
      )}

      {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800" data-testid="text-course-sales-notice">{notice}</p>}
      {err && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <span className="flex items-center gap-2"><AlertTriangle className="h-4 w-4" />{err}</span>
          <button type="button" onClick={() => void load()} className="inline-flex items-center gap-1 font-bold underline" data-testid="button-retry-course-sales"><RefreshCw className="h-3.5 w-3.5" />重試</button>
        </div>
      )}
      {!rows && !err && <div className="space-y-2" aria-label="讀取中">{[0, 1].map((i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-muted" />)}</div>}
      {rows && rows.length === 0 && (
        <div className="rounded-2xl border border-dashed border-border py-10 text-center text-sm text-muted-foreground" data-testid="text-course-sales-empty">
          這門課還沒有銷售方案。{zoneLocked ? "請到方案總覽設定。" : "按右上角「新增方案」建立第一個。"}
        </div>
      )}
      {rows && rows.length > 0 && (
        <>
          <p className="text-xs text-muted-foreground">{rows.length} 個方案，其中 {active} 個正在販售。</p>
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
            {rows.map(({ product, plan }) => {
              const others = (plan.grantsCourseCodes || []).filter((c) => c !== courseSlug);
              const selling = plan.isActive && product.isActive;
              const managed = isManagedProductSlug(product.slug) || isManagedPlanCode(plan.code);
              const centralPrice = isCentralPricedPlanCode(plan.code);
              return (
                <li key={plan.id} className="flex flex-wrap items-start gap-x-4 gap-y-2 px-4 py-3" data-testid={`row-course-sale-${plan.code}`}>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{plan.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {product.slug === courseSlug ? "這門課自己的方案" : `銷售專區：${product.title}`}
                      {others.length > 0 && <>・套裝另含 {others.map((c) => titles[c] || c).join("、")}</>}
                    </p>
                    <div className="mt-1 flex flex-wrap gap-1 text-[11px]">
                      {plan.seatDeliveryMode && <span className="rounded bg-sky-100 px-1.5 py-0.5 text-sky-900">含{plan.seatDeliveryMode === "live" ? "直播" : "實體"}選課券（一年）</span>}
                      {!plan.seatDeliveryMode && plan.includesPhysicalClass && <span className="rounded bg-sky-100 px-1.5 py-0.5 text-sky-900">含實體課</span>}
                      {plan.courseAccessLevels?.length ? <span className="rounded bg-muted px-1.5 py-0.5">指定觀看等級</span> : <span className="rounded bg-muted px-1.5 py-0.5">整門課程</span>}
                      {plan.dependencies?.rightsLocked && <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-900">權益已鎖定</span>}
                      {managed && <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-900">專屬設定管理</span>}
                      {!managed && centralPrice && <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-900">售價由統一定價管理</span>}
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-bold tabular-nums">{formatPlanPrice(plan.price, product.currency)}</p>
                    <p className={`text-xs font-bold ${selling ? "text-emerald-700" : "text-muted-foreground"}`}>{selling ? "販售中" : !plan.isActive ? "未上架" : "專區停用"}</p>
                  </div>
                  <div className="flex w-full flex-wrap justify-end gap-2 sm:w-auto" data-testid={`cell-course-sale-actions-${plan.code}`}>
                    {managed ? (
                      <Link href={overviewHref} className={btn}><LockKeyhole className="h-3.5 w-3.5" />到專屬設定</Link>
                    ) : (
                      <>
                        {centralPrice
                          ? <Link href={overviewHref} className={btn}><LockKeyhole className="h-3.5 w-3.5" />改價</Link>
                          : <button type="button" disabled={busyId === plan.id} onClick={() => void toggleActive(plan)} className={`${btn} ${plan.isActive ? "" : "border-primary bg-primary text-white hover:bg-primary/90"}`} data-testid={`button-toggle-course-plan-${plan.code}`}>{busyId === plan.id ? "處理中…" : plan.isActive ? "下架" : "上架"}</button>}
                        <button type="button" onClick={() => setEditor({ mode: "edit", product, plan: { ...plan, includesPhysicalClass: plan.includesPhysicalClass ?? false, allowPhysicalAddon: plan.allowPhysicalAddon ?? true }, key: Date.now() })} className={btn} data-testid={`button-edit-course-plan-${plan.code}`}>編輯</button>
                        {selling && <button type="button" onClick={() => void copyLink(product.slug, plan.code)} className={btn} data-testid={`button-copy-course-plan-${plan.code}`}><Copy className="h-3.5 w-3.5" />結帳連結</button>}
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <p className="text-xs text-muted-foreground">
        要一次看所有課程的方案、加購服務和統一定價：
        <Link href={overviewHref} className="ml-1 inline-flex items-center gap-0.5 font-bold text-primary hover:underline" data-testid="link-products-overview">方案總覽<ArrowUpRight className="h-3.5 w-3.5" /></Link>
      </p>

      {editor && (
        <PlanEditorDialog
          key={editor.key}
          mode={editor.mode}
          product={{ id: editor.product.id, slug: editor.product.slug, title: editor.product.title, currency: editor.product.currency }}
          plan={editor.plan}
          scopeCourseSlug={courseSlug}
          courses={courses}
          services={services}
          servicesLoading={servicesLoading}
          templates={templates}
          takenCodes={(products ?? []).flatMap((p) => p.plans.map((pl) => pl.code))}
          onClose={() => setEditor(null)}
          onSaved={() => { setEditor(null); setNotice("方案已儲存。"); void load(); }}
        />
      )}
    </section>
  );
}
