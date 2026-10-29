import React from "react";
import { Link } from "wouter";
import { AlertTriangle, ArrowUpRight, LockKeyhole, RefreshCw } from "lucide-react";
import { STAFF_COURSE_SLUG, STAFF_SALES_HREF, isManagedPlanCode, productsHref } from "@/lib/course-center";
import { formatPlanPrice, type Plan } from "@/components/products/plan-editor";

type Product = { id: number; slug: string; title: string; currency: string; isActive: boolean; plans: Plan[] };
type Row = { product: Product; plan: Plan };

/** Read-only summary of offers that grant this course. Editing lives only on /admin/products. */
export function CourseSalesOverview({ courseSlug, courseTitle }: { courseSlug: string; courseTitle: string }) {
  const [rows, setRows] = React.useState<Row[] | null>(null);
  const [titles, setTitles] = React.useState<Record<string, string>>({});
  const [err, setErr] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setErr(null); setRows(null);
    try {
      const [r, cr] = await Promise.all([
        fetch("/api/admin/products", { credentials: "include" }),
        fetch("/api/admin/courses", { credentials: "include" }),
      ]);
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.message || "讀取銷售方案失敗");
      const cd = await cr.json().catch(() => []);
      if (cr.ok && Array.isArray(cd)) setTitles(Object.fromEntries(cd.map((c: { slug: string; title: string }) => [c.slug, c.title])));
      const list: Row[] = [];
      for (const p of (Array.isArray(data) ? data : []) as Product[]) {
        for (const pl of p.plans || []) if ((pl.grantsCourseCodes || []).includes(courseSlug)) list.push({ product: p, plan: pl });
      }
      list.sort((a, b) => Number(b.plan.isActive) - Number(a.plan.isActive) || a.plan.sortOrder - b.plan.sortOrder);
      setRows(list);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "讀取銷售方案失敗");
    }
  }, [courseSlug]);
  React.useEffect(() => { void load(); }, [load]);

  const editHref = productsHref(courseSlug);
  const active = rows?.filter((r) => r.plan.isActive && r.product.isActive).length ?? 0;

  return (
    <section aria-labelledby="course-plans-h" className="space-y-4" data-testid="panel-course-sales-overview">
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-primary/20 bg-primary/[0.04] p-4">
        <div className="min-w-0">
          <h2 id="course-plans-h" className="text-lg font-display font-bold">包含「{courseTitle}」的銷售方案</h2>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">這裡是唯讀摘要。售價、包含課程、選課券與加購都只在「銷售方案」頁編輯，避免兩處設定不一致。</p>
        </div>
        <Link href={editHref} className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2" data-testid="link-products-overview">
          到銷售方案編輯<ArrowUpRight className="h-4 w-4" />
        </Link>
      </div>

      {courseSlug === STAFF_COURSE_SLUG && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900" data-testid="section-staff-managed-link">
          <span className="flex items-center gap-1.5"><LockKeyhole className="h-4 w-4" aria-hidden />AI 超級主理人固定方案的售價與內容範圍，在銷售方案頁的專屬設定編輯。</span>
          <Link href={STAFF_SALES_HREF} className="font-bold text-primary underline-offset-2 hover:underline" data-testid="link-staff-managed-editor">開啟專屬設定</Link>
        </div>
      )}

      {err && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <span className="flex items-center gap-2"><AlertTriangle className="h-4 w-4" />{err}</span>
          <button type="button" onClick={() => void load()} className="inline-flex items-center gap-1 font-bold underline" data-testid="button-retry-course-sales"><RefreshCw className="h-3.5 w-3.5" />重試</button>
        </div>
      )}
      {!rows && !err && <div className="space-y-2" aria-label="讀取中">{[0, 1].map((i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-muted" />)}</div>}
      {rows && rows.length === 0 && (
        <div className="rounded-2xl border border-dashed border-border py-10 text-center text-sm text-muted-foreground" data-testid="text-course-sales-empty">
          目前沒有方案包含這門課。<Link href={editHref} className="ml-1 font-bold text-primary hover:underline">到銷售方案新增</Link>
        </div>
      )}
      {rows && rows.length > 0 && (
        <>
          <p className="text-xs text-muted-foreground">{rows.length} 個方案，其中 {active} 個正在販售。</p>
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
            {rows.map(({ product, plan }) => {
              const others = (plan.grantsCourseCodes || []).filter((c) => c !== courseSlug);
              const selling = plan.isActive && product.isActive;
              return (
                <li key={plan.id} className="flex flex-wrap items-start gap-x-4 gap-y-1 px-4 py-3" data-testid={`row-course-sale-${plan.code}`}>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{plan.title}</p>
                    <p className="text-xs text-muted-foreground">銷售專區：{product.title}{others.length > 0 && <>・套裝另含 {others.map((c) => titles[c] || c).join("、")}</>}</p>
                    <div className="mt-1 flex flex-wrap gap-1 text-[11px]">
                      {plan.seatDeliveryMode && <span className="rounded bg-sky-100 px-1.5 py-0.5 text-sky-900">含{plan.seatDeliveryMode === "live" ? "直播" : "實體"}選課券（一年）</span>}
                      {!plan.seatDeliveryMode && plan.includesPhysicalClass && <span className="rounded bg-sky-100 px-1.5 py-0.5 text-sky-900">含實體課</span>}
                      {plan.courseAccessLevels?.length ? <span className="rounded bg-muted px-1.5 py-0.5">指定觀看等級</span> : <span className="rounded bg-muted px-1.5 py-0.5">整門課程</span>}
                      {plan.dependencies?.rightsLocked && <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-900">權益已鎖定</span>}
                      {isManagedPlanCode(plan.code) && <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-900">專屬設定管理</span>}
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-bold tabular-nums">{formatPlanPrice(plan.price, product.currency)}</p>
                    <p className={`text-xs font-bold ${selling ? "text-emerald-700" : "text-muted-foreground"}`}>{selling ? "販售中" : !plan.isActive ? "已停用" : "專區停用"}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
