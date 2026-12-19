import { useState } from "react";
import { ArrowRight, Check, ChevronDown, MapPin, Plus, ShoppingCart, Sparkles } from "lucide-react";
import { isBookable, taipeiDate, useCohorts } from "../lib/cohorts";

export type AddablePlan = {
  code: string; title: string; description?: string | null; price: number;
  includesPhysicalClass?: boolean; seatDeliveryMode?: "physical" | "live" | null; grantsCourseCodes?: string[];
  partySize?: number;
};
export type AddableCourse = { slug: string; label: string; tagline: string; image: string; /** Shown on the card, e.g. how its class date is chosen. */ note?: string; noteHref?: string; noteLink?: string };
export type AddedCourse = { slug: string; label: string; plan: AddablePlan; cohort: { id: number; name: string; place: string } | null };
/** Plans of a course, "loading" until they arrive, "error" when they could not be read. */
export type CoursePlans = AddablePlan[] | "loading" | "error";

const money = (value: number) => `TWD ${value.toLocaleString()}`;

/** The entry course (AI 大學幼幼班): an add-on next to other courses, outside the multi-course tiers. */
export const STARTER_COURSE = "ai-starter";
/** The course sold as packages with a class voucher (AI 超級員工). */
export const VOUCHER_COURSE = "ai-staff-gorkbot";

/**
 * A plan can join a cart when it sells exactly this one course. A plan may carry a class
 * voucher (the date is chosen later in the student portal) or ask for a date now.
 */
export function sellableAlone(plan: AddablePlan, slug: string) {
  const grants = plan.grantsCourseCodes ?? [slug];
  // A party plan (三人同行) is checked out on its own, never added to another order.
  return plan.price > 0 && grants.length === 1 && grants[0] === slug && (plan.partySize ?? 1) <= 1;
}

/** One course as a small card: banner on top, its plans and prices under it, add in place. */
function CourseCard({ course, plans, added, addonPrice, onAdd, onRemove }: {
  course: AddableCourse; plans: CoursePlans; added: AddedCourse | undefined;
  /** What a plan of this course costs in this cart, when that is less than its own price. */
  addonPrice?: number;
  onAdd: (added: AddedCourse) => void; onRemove: (slug: string) => void;
}) {
  // A plan with an in-person class asks for the date before it goes in the cart.
  const [picking, setPicking] = useState<AddablePlan | null>(null);
  const cohorts = useCohorts(picking ? [course.slug] : [], "", picking?.code);
  const list = Array.isArray(plans) ? plans.filter((plan) => sellableAlone(plan, course.slug)) : [];
  const choose = (plan: AddablePlan) => {
    if (plan.includesPhysicalClass && !plan.seatDeliveryMode) { setPicking(plan); return; }
    setPicking(null);
    onAdd({ slug: course.slug, label: course.label, plan, cohort: null });
  };

  return (
    <article className={`flex flex-col overflow-hidden rounded-2xl border bg-card transition-colors ${added ? "border-primary" : "border-border"}`} data-testid={`add-course-${course.slug}`}>
      <div className="relative aspect-[16/9] bg-muted">
        <img src={course.image} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
        {added && <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-1 text-xs font-bold text-white shadow"><Check className="h-3.5 w-3.5" />已在購物車</span>}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h4 className="text-base font-black leading-snug">{course.label}</h4>
        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{course.tagline}</p>
        {course.note && (
          <p className="mt-2 rounded-xl bg-muted/50 p-2.5 text-xs leading-relaxed text-muted-foreground">
            {course.note}{course.noteHref && <> <a href={course.noteHref} className="font-bold text-primary underline">{course.noteLink ?? "了解更多"}</a></>}
          </p>
        )}

        <div className="mt-3 flex-1 space-y-2">
          {plans === "loading" && <div className="h-12 animate-pulse rounded-xl bg-muted" role="status" aria-label="載入方案" />}
          {plans === "error" && <p role="alert" className="text-sm text-muted-foreground">方案載入失敗，請重新整理頁面。</p>}
          {Array.isArray(plans) && list.length === 0 && <p className="text-sm text-muted-foreground">這門課目前沒有開放購買的方案。</p>}
          {list.map((plan) => {
            const inCart = added?.plan.code === plan.code;
            return (
              <div key={plan.code} className={`flex items-center gap-2 rounded-xl border p-2.5 ${inCart ? "border-primary bg-primary/5" : "border-border"}`}>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5 text-sm font-bold">{plan.title}{plan.includesPhysicalClass && !plan.seatDeliveryMode && <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold text-primary">含實體課</span>}{plan.seatDeliveryMode && <span className="rounded-full bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold text-sky-800">含{plan.seatDeliveryMode === "live" ? "直播" : "實體"}選課券</span>}</span>
                  {addonPrice !== undefined && addonPrice < plan.price
                    ? <span className="block text-sm font-black text-primary" data-testid={`addon-price-${plan.code}`}><span className="mr-1.5 text-xs font-bold text-muted-foreground line-through">{money(plan.price)}</span>{addonPrice === 0 ? "一起買免費" : `加購價 ${money(addonPrice)}`}</span>
                    : <span className="block text-sm font-black text-primary">{money(plan.price)}</span>}
                </span>
                {inCart
                  ? <button type="button" onClick={() => onRemove(course.slug)} className="inline-flex min-h-9 shrink-0 items-center rounded-lg border border-border px-3 text-xs font-bold text-muted-foreground hover:bg-muted" data-testid={`remove-plan-${plan.code}`}>移除</button>
                  : <button type="button" onClick={() => choose(plan)} className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg bg-primary px-3 text-xs font-bold text-white hover:bg-primary/90" data-testid={`add-plan-${plan.code}`}><Plus className="h-3.5 w-3.5" />{added ? "改選" : "加入"}</button>}
              </div>
            );
          })}
        </div>

        {picking && (
          <div className="mt-3 rounded-xl bg-muted/50 p-3" data-testid={`add-cohort-box-${course.slug}`}>
            <label htmlFor={`add-cohort-${course.slug}`} className="mb-1.5 flex items-center gap-1.5 text-sm font-bold"><MapPin className="h-4 w-4 text-primary" />「{picking.title}」選上課梯次</label>
            {cohorts.loading ? <p className="text-sm text-muted-foreground" role="status">載入梯次…</p>
              : cohorts.error ? <p role="alert" className="text-sm">{cohorts.error} <button type="button" className="font-bold text-primary underline" onClick={cohorts.retry}>重試</button></p>
              : !cohorts.cohorts.some(isBookable) ? <p className="text-sm text-muted-foreground">目前沒有開放報名的梯次，請改選其他方案。</p>
              : (
                <>
                  <select id={`add-cohort-${course.slug}`} value={cohorts.selectedId} onChange={(event) => cohorts.setSelectedId(event.target.value)} className="w-full rounded-lg border border-border bg-background p-2.5 text-sm">
                    <option value="">請選擇梯次</option>
                    {cohorts.cohorts.map((cohort) => (
                      <option key={cohort.id} value={cohort.id} disabled={!isBookable(cohort)}>
                        {cohort.name}・{cohort.sessions[0] ? taipeiDate(cohort.sessions[0].startsAt) : "日期未設定"}・{cohort.location}{isBookable(cohort) ? "" : "（已額滿或截止）"}
                      </option>
                    ))}
                  </select>
                  <button type="button" disabled={!cohorts.selected || !isBookable(cohorts.selected)} data-testid={`add-confirm-${course.slug}`}
                    onClick={() => { const cohort = cohorts.selected!; onAdd({ slug: course.slug, label: course.label, plan: picking, cohort: { id: cohort.id, name: cohort.name, place: cohort.location } }); setPicking(null); }}
                    className="mt-2 inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-bold text-white hover:bg-primary/90 disabled:opacity-50">
                    <ShoppingCart className="h-4 w-4" />加入購物車
                  </button>
                </>
              )}
          </div>
        )}
      </div>
    </article>
  );
}

/**
 * "I want other courses too": a box on the checkout that opens into course cards. Adding
 * happens on the card; the cart above and the total update, and the page stays where it is.
 * `offer` is what buying several courses takes off, shown the moment it becomes relevant.
 */
export function AddCoursesPanel({ courses, plans, added, cartCount, tierCount, starterInCart = false, offer, separate, startOpen = false, onAdd, onRemove }: {
  courses: AddableCourse[];
  plans: Record<string, CoursePlans>;
  added: AddedCourse[];
  /** Courses in the cart right now, counting the one this checkout opened on. */
  cartCount: number;
  /** Courses that count toward the multi-course tiers (幼幼班 does not). Defaults to cartCount. */
  tierCount?: number;
  starterInCart?: boolean;
  offer: { discountTwd: number; tripleDiscountTwd: number; quadDiscountTwd: number; starterAddonPriceTwd?: number; starterFreeFromCourses?: number } | null;
  /** A course that is bought on its own page (AI 超級員工, with its class vouchers). */
  separate?: { label: string; tagline: string; image: string; href: string; note: string };
  startOpen?: boolean;
  onAdd: (added: AddedCourse) => void;
  onRemove: (slug: string) => void;
}) {
  const [open, setOpen] = useState(startOpen);
  if (courses.length === 0 && !separate) return null;

  // What the next course would bring, said in the buyer's terms.
  const saving = (count: number) => (!offer || count < 2 ? 0 : count >= 4 ? offer.quadDiscountTwd : count === 3 ? offer.tripleDiscountTwd : offer.discountTwd);
  const tiers = tierCount ?? cartCount;
  const now = saving(tiers);
  const next = saving(tiers + 1);
  // 幼幼班 as it would cost in this cart: counted as one more course when it is not in yet.
  const starterCount = cartCount + (starterInCart ? 0 : 1);
  const starterAddon = !offer || offer.starterAddonPriceTwd === undefined ? undefined
    : starterCount >= (offer.starterFreeFromCourses ?? 3) ? 0 : offer.starterAddonPriceTwd;
  const canAddMore = added.length < courses.length;
  const completesSet = added.length + 1 === courses.length;
  const nudge = canAddMore && next > now
    ? `${completesSet ? "再加一門就是全套" : "再加一門"}，整筆訂單${now > 0 ? `改折 ${money(next)}` : `折 ${money(next)}`}`
    : now > 0 ? `已套用多門課優惠，整筆折 ${money(now)}` : "";

  return (
    <div className="mt-2 border-t border-border pt-5" data-testid="add-courses-panel">
      <button type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open} data-testid="add-courses-toggle"
        className={`flex w-full items-center gap-3 rounded-2xl border-2 p-4 text-left transition-colors ${open ? "border-primary/50 bg-primary/[0.04]" : "border-dashed border-primary/40 hover:bg-primary/[0.04]"}`}>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"><ShoppingCart className="h-5 w-5" /></span>
        <span className="min-w-0 flex-1">
          <span className="block font-black">我還要加購其他課程</span>
          <span className="block text-xs text-muted-foreground">{nudge || "放進同一個購物車，一次付款"}</span>
        </span>
        <ChevronDown className={`h-5 w-5 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>

      {open && (
        <div className="mt-4" data-testid="add-courses-cards">
          {nudge && <p className="mb-3 flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm font-bold text-emerald-700" data-testid="add-courses-offer"><Sparkles className="h-4 w-4 shrink-0" />{nudge}</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            {courses.map((course) => (
              <CourseCard key={course.slug} course={course} plans={plans[course.slug] ?? "loading"} addonPrice={course.slug === STARTER_COURSE ? starterAddon : undefined} added={added.find((item) => item.slug === course.slug)} onAdd={onAdd} onRemove={onRemove} />
            ))}
            {separate && (
              <article className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card" data-testid="add-course-separate">
                <div className="aspect-[16/9] bg-muted"><img src={separate.image} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" /></div>
                <div className="flex flex-1 flex-col p-4">
                  <h4 className="text-base font-black leading-snug">{separate.label}</h4>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{separate.tagline}</p>
                  <p className="mt-3 flex-1 rounded-xl bg-muted/50 p-2.5 text-xs leading-relaxed text-muted-foreground">{separate.note}</p>
                  <a href={separate.href} className="mt-3 inline-flex min-h-10 items-center justify-center gap-1 rounded-xl border border-primary px-4 text-sm font-bold text-primary hover:bg-primary/10">另外報名<ArrowRight className="h-4 w-4" /></a>
                </div>
              </article>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
