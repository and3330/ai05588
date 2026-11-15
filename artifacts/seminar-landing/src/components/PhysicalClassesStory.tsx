// Shared helpers for /physical-classes (sales page lives in PhysicalClassesSales.tsx)
// and the compact header for /physical-classes/register. No dates/prices here — all
// cohort data stays backend-driven in PhysicalClassRegister.tsx.
import { Link } from "wouter";

const INK = "text-[hsl(240_20%_12%)]";
const MUTED = "text-[hsl(240_10%_32%)]";
const LINE = "border-[hsl(240_20%_12%/0.12)]";

/**
 * Where "sign up" leads: the shared checkout, with the course named and any incoming
 * tracking query (utm, src) carried along. The course is bought with a class voucher, so a
 * date in the link is no longer used. The monthly-live notice keeps its own page.
 */
export function registerHref() {
  const q = new URLSearchParams(typeof window !== "undefined" ? window.location.search : "");
  if (q.get("offer") === "monthly-live") { q.set("courseSlug", "ai-staff-gorkbot"); return `/physical-classes/checkout?${q.toString()}`; }
  for (const key of ["courseSlug", "cohortId", "course", "plan", "cart", "mode"]) q.delete(key);
  const rest = q.toString();
  return `/checkout?course=ai-staff-gorkbot${rest ? `&${rest}` : ""}`;
}

export const SECTIONS = [
  { id: "shift", label: "轉變" },
  { id: "outcomes", label: "四個成果" },
  { id: "team", label: "AI 員工" },
  { id: "day", label: "課程流程" },
  { id: "prereq", label: "報名條件" },
  { id: "faq", label: "常見問題" },
];

export function RegisterHeader() {
  return <header className={`border-b ${LINE}`}>
    <div className="mx-auto max-w-6xl px-5 pb-10 pt-8 md:pb-14">
      <nav aria-label="網站" className="flex items-center justify-between gap-4">
        <Link href="/physical-classes" className="text-sm font-bold text-primary hover:underline">← 回課程介紹</Link>
        <a href="/" className="text-sm font-bold tracking-wide text-[hsl(240_10%_40%)] hover:underline">AI大學｜AI University</a>
      </nav>
      <p className="mt-10 font-mono text-xs uppercase tracking-[0.22em] text-primary">課程報名 · 直播／實體</p>
      <h1 className={`mt-3 text-3xl font-black leading-tight md:text-5xl ${INK}`}>選擇課程與授課方式。</h1>
      <p className={`mt-3 max-w-2xl text-sm leading-relaxed ${MUTED}`}>各梯次分別標示直播課或實體課，請確認梯次名稱、授課方式與日期後再報名；不是所有梯次都採 Zoom 直播。時間皆為台北時間。原價為一般報名價；學員優惠價需登入驗證。AI 超級主理人開放持有任一後台課程的學員享加購價，其他課程依各自的學員資格認定。</p>
    </div>
  </header>;
}
