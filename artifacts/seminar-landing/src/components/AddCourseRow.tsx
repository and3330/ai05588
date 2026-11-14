import { useEffect, useState } from "react";
import { Check, Loader2, MapPin, Plus, ShoppingCart, X } from "lucide-react";
import { isBookable, taipeiDate, useCohorts, type Cohort } from "../lib/cohorts";

export type AddablePlan = {
  code: string; title: string; description?: string | null; price: number;
  includesPhysicalClass?: boolean; seatDeliveryMode?: "physical" | "live" | null; grantsCourseCodes?: string[];
};
export type AddedCourse = { slug: string; label: string; plan: AddablePlan; cohort: Cohort | null };

const money = (value: number) => `TWD ${value.toLocaleString()}`;

/**
 * One "add this course too" row of the cart. Pressing 加入 opens its options right under
 * the row, in place: the plans of that course, and for a plan with an in-person class the
 * dates to choose from. Choosing puts the course in the cart; nothing else on the page moves.
 * Only plans that sell exactly this one course are offered, which is what an order of two
 * courses accepts.
 */
export function AddCourseRow({ slug, label, startOpen = false, onAdd }: {
  slug: string; label: string; startOpen?: boolean; onAdd: (added: AddedCourse) => void;
}) {
  const [open, setOpen] = useState(startOpen);
  const [plans, setPlans] = useState<AddablePlan[] | null>(null);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [picked, setPicked] = useState<AddablePlan | null>(null);
  // Dates are only asked for when the chosen plan includes the class.
  const cohorts = useCohorts(picked?.includesPhysicalClass ? [slug] : [], "", picked?.code);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setPlans(null); setError("");
    fetch(`/api/products/${encodeURIComponent(slug)}`, { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !Array.isArray(data.plans)) throw new Error(data.message || "無法載入方案");
        const sellable = (data.plans as AddablePlan[]).filter((plan) =>
          plan.price > 0 && !plan.seatDeliveryMode && (plan.grantsCourseCodes ?? [slug]).length === 1 && (plan.grantsCourseCodes ?? [slug])[0] === slug);
        setPlans(sellable);
      })
      .catch((loadError) => { if (!controller.signal.aborted) setError(loadError instanceof Error ? loadError.message : "無法載入方案"); });
    return () => controller.abort();
  }, [open, slug, reload]);

  const from = plans && plans.length > 0 ? Math.min(...plans.map((plan) => plan.price)) : null;
  const choose = (plan: AddablePlan) => {
    if (plan.includesPhysicalClass) { setPicked(plan); return; }
    onAdd({ slug, label, plan, cohort: null });
  };

  return (
    <li className={`rounded-xl border p-3 transition-colors ${open ? "border-primary/50 bg-primary/[0.03]" : "border-dashed border-border"}`} data-testid={`add-course-${slug}`}>
      <div className="flex items-center gap-3">
        <span className="min-w-0 flex-1">
          <span className="block font-bold">{label}</span>
          <span className="block text-xs text-muted-foreground">{from != null ? `${money(from)} 起，放進同一張訂單一次付款` : "放進同一張訂單，一次付款"}</span>
        </span>
        {open
          ? <button type="button" onClick={() => { setOpen(false); setPicked(null); }} aria-label={`收起 ${label} 的方案`} className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted"><X className="h-4 w-4" /></button>
          : <button type="button" onClick={() => setOpen(true)} data-testid={`purchase-mode-${slug}`} className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-xl border border-primary px-4 text-sm font-bold text-primary hover:bg-primary/10"><ShoppingCart className="h-4 w-4" />加入</button>}
      </div>

      {open && (
        <div className="mt-3 border-t border-border/70 pt-3" data-testid={`add-course-options-${slug}`}>
          {error ? (
            <p role="alert" className="text-sm">{error} <button type="button" className="font-bold text-primary underline" onClick={() => setReload((value) => value + 1)}>重試</button></p>
          ) : !plans ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status"><Loader2 className="h-4 w-4 animate-spin" />載入方案…</p>
          ) : plans.length === 0 ? (
            <p className="text-sm text-muted-foreground">這門課目前沒有可以一起買的方案。</p>
          ) : (
            <>
              <p className="mb-2 text-sm font-bold">選一個方案，就會加進購物車</p>
              <ul className="space-y-2">
                {plans.map((plan) => {
                  const active = picked?.code === plan.code;
                  return (
                    <li key={plan.code}>
                      <button type="button" onClick={() => choose(plan)} aria-pressed={active} data-testid={`add-plan-${plan.code}`}
                        className={`flex w-full items-center gap-3 rounded-xl border-2 p-3 text-left transition-colors ${active ? "border-primary bg-primary/5" : "border-border bg-card hover:border-primary/50"}`}>
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-2 font-bold">{plan.title}{plan.includesPhysicalClass && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary">含實體課</span>}</span>
                          {plan.description && <span className="mt-0.5 block text-xs text-muted-foreground">{plan.description}</span>}
                        </span>
                        <span className="shrink-0 text-base font-black text-primary">{money(plan.price)}</span>
                        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-white" aria-hidden="true">{active ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>

              {picked?.includesPhysicalClass && (
                <div className="mt-3 rounded-xl bg-muted/40 p-3">
                  <label htmlFor={`add-cohort-${slug}`} className="mb-1.5 flex items-center gap-1.5 text-sm font-bold"><MapPin className="h-4 w-4 text-primary" />選上課梯次</label>
                  {cohorts.loading ? (
                    <p className="text-sm text-muted-foreground" role="status">載入梯次…</p>
                  ) : cohorts.error ? (
                    <p role="alert" className="text-sm">{cohorts.error} <button type="button" className="font-bold text-primary underline" onClick={cohorts.retry}>重試</button></p>
                  ) : !cohorts.cohorts.some(isBookable) ? (
                    <p className="text-sm text-muted-foreground">目前沒有開放報名的梯次，請改選其他方案。</p>
                  ) : (
                    <>
                      <select id={`add-cohort-${slug}`} value={cohorts.selectedId} onChange={(event) => cohorts.setSelectedId(event.target.value)} className="w-full rounded-lg border border-border bg-background p-3 text-sm">
                        <option value="">請選擇梯次</option>
                        {cohorts.cohorts.map((cohort) => (
                          <option key={cohort.id} value={cohort.id} disabled={!isBookable(cohort)}>
                            {cohort.name}・{cohort.sessions[0] ? taipeiDate(cohort.sessions[0].startsAt) : "日期未設定"}・{cohort.location}{isBookable(cohort) ? "" : "（已額滿或截止）"}
                          </option>
                        ))}
                      </select>
                      <button type="button" disabled={!cohorts.selected || !isBookable(cohorts.selected)} onClick={() => onAdd({ slug, label, plan: picked, cohort: cohorts.selected ?? null })}
                        className="mt-2 inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-bold text-white hover:bg-primary/90 disabled:opacity-50" data-testid={`add-confirm-${slug}`}>
                        <ShoppingCart className="h-4 w-4" />加入購物車
                      </button>
                    </>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </li>
  );
}
