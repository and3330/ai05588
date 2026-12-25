import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  GraduationCap,
  LayoutGrid,
  LogIn,
  ShoppingCart,
  Mic,
  Search,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { Navbar } from "../components/Navbar";
import { ClassCalendar } from "../components/ClassCalendar";
import { addToCart, removeFromCart, useCart } from "../lib/cart";
import { Footer } from "../components/Footer";
import { mediaItems } from "../lib/mediaCoverage";
import {
  CATALOG,
  DEPARTMENTS,
  FORMAT_LABEL,
  START_HERE,
  type AcademyFormat,
  type CatalogCourse,
  type PriceSource,
} from "../config/academy";

const base = import.meta.env.BASE_URL.replace(/\/$/, "");
const link = (path: string) => (path.startsWith("http") ? path : `${base}${path}`);
const twd = (value: number) => `NT$${value.toLocaleString("zh-TW")}`;

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`${path} ${res.status}`);
  return res.json() as Promise<T>;
}

type ProductResponse = { plans: { code: string; title: string; price: number }[] };
type StaffResponse = { packages: { planCode: string; title: string; newStudentPriceTwd: number; isActive: boolean }[] };
type StatsResponse = { count: number };
type ShowcaseItem = { id: number; url: string; title: string; description: string | null; screenshotUrl: string | null };

const quiet = { retry: false, staleTime: 5 * 60_000 } as const;

type PlanRow = { key: string; title: string; price: number; href: string };
type Offer = { plans: PlanRow[]; buyHref: string | null };

/**
 * The plans of each course and where to buy them, read from the same endpoints the
 * sales pages use, so a price on this page is always the price at checkout.
 * This page only links to the existing checkout pages; it takes no payment itself.
 */
function useOffers() {
  const vibe = useQuery({ queryKey: ["academy", "product", "vibecoding"], queryFn: () => getJson<ProductResponse>("/api/products/vibecoding"), ...quiet });
  const video = useQuery({ queryKey: ["academy", "product", "ai-video"], queryFn: () => getJson<ProductResponse>("/api/products/ai-video"), ...quiet });
  const starter = useQuery({ queryKey: ["academy", "product", "ai-starter"], queryFn: () => getJson<ProductResponse>("/api/products/ai-starter"), ...quiet });
  const staff = useQuery({ queryKey: ["academy", "staff"], queryFn: () => getJson<StaffResponse>("/api/staff-packages"), ...quiet });
  return (source: PriceSource): Offer => {
    if (source.kind === "product") {
      const data = source.slug === "vibecoding" ? vibe.data : source.slug === "ai-video" ? video.data : source.slug === "ai-starter" ? starter.data : undefined;
      const checkout = `/checkout?course=${source.slug}`;
      const plans = (data?.plans ?? []).filter(plan => plan.price > 0)
        .map(plan => ({ key: plan.code, title: plan.title, price: plan.price, href: `${checkout}&plan=${encodeURIComponent(plan.code)}` }));
      // A course with nothing on sale yet shows no buy button.
      return { plans, buyHref: data && plans.length === 0 ? null : checkout };
    }
    if (source.kind === "staff") {
      // The plan is chosen on that checkout page; it does not take one from the link.
      const checkout = "/checkout?course=ai-staff-gorkbot";
      const plans = (staff.data?.packages ?? []).filter(pack => pack.isActive)
        .map(pack => ({ key: pack.planCode, title: pack.title, price: pack.newStudentPriceTwd, href: checkout }));
      return { plans, buyHref: checkout };
    }
    return { plans: [], buyHref: null };
  };
}

function useStudentCounts() {
  const slugs = DEPARTMENTS.map(dept => dept.courseSlug);
  const results = [
    useQuery({ queryKey: ["academy", "stats", slugs[0]], queryFn: () => getJson<StatsResponse>(`/api/course-stats/${slugs[0]}`), ...quiet }),
    useQuery({ queryKey: ["academy", "stats", slugs[1]], queryFn: () => getJson<StatsResponse>(`/api/course-stats/${slugs[1]}`), ...quiet }),
    useQuery({ queryKey: ["academy", "stats", slugs[2]], queryFn: () => getJson<StatsResponse>(`/api/course-stats/${slugs[2]}`), ...quiet }),
  ];
  const counts: Record<string, number> = {};
  // Only the first three have a course in the system; a later department simply has no count.
  results.forEach((result, index) => { const value = result.data?.count; if (typeof value === "number") counts[slugs[index]] = value; });
  return counts;
}

/** A count is shown on a card only once it is large enough to help rather than hurt. */
const COUNT_FLOOR = 100;

function SectionHead({ eyebrow, title, note, action }: { eyebrow: string; title: string; note?: string; action?: { label: string; href: string } }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3 sm:mb-8">
      <div className="min-w-0">
        <p className="mb-1.5 text-xs font-bold uppercase tracking-[0.18em] text-primary">{eyebrow}</p>
        <h2 className="text-2xl font-black leading-tight sm:text-3xl">{title}</h2>
        {note && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">{note}</p>}
      </div>
      {action && (
        <a href={link(action.href)} className="inline-flex min-h-11 shrink-0 items-center gap-1 text-sm font-bold text-primary hover:underline">
          {action.label}<ArrowRight className="h-4 w-4" />
        </a>
      )}
    </div>
  );
}

/**
 * On a phone two cards share a row, so the card shrinks to cover, name, lowest price and
 * its buttons; the summary and the plan-by-plan list come back from the sm breakpoint up.
 */
function CourseCard({ course, offer, students }: { course: CatalogCourse; offer: Offer; students?: number }) {
  const from = offer.plans.length ? Math.min(...offer.plans.map(plan => plan.price)) : null;
  const dept = DEPARTMENTS.find(item => item.id === course.department)!;
  const intro = link(course.href);
  // Any course with a plan on sale can go in the cart.
  const cart = useCart();
  const cartable = offer.plans.length === 0 ? null : course.price.kind === "product" ? course.price.slug : course.price.kind === "staff" ? "ai-staff-gorkbot" : null;
  const inCart = cartable ? cart.has(cartable) : false;
  const primary = "inline-flex min-h-10 flex-1 items-center justify-center gap-1 rounded-xl bg-gradient-to-r from-primary to-accent px-2 text-xs font-bold sm:min-h-11 sm:px-4 sm:text-sm text-white shadow-md shadow-primary/25 hover:opacity-95";
  const secondary = "inline-flex min-h-10 flex-1 items-center justify-center gap-1 rounded-xl border border-border bg-card px-2 text-xs font-bold sm:min-h-11 sm:px-4 sm:text-sm text-foreground hover:border-primary/50 hover:text-primary";
  return (
    <article data-testid={`academy-course-${course.id}`} className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition-all hover:border-primary/40 hover:shadow-xl hover:shadow-primary/10">
      <a href={intro} tabIndex={-1} aria-hidden="true" className="relative block aspect-[16/9] overflow-hidden bg-muted">
        <img src={course.image} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
        <span className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-bold shadow-sm sm:left-3 sm:top-3 sm:px-2.5 sm:py-1 sm:text-[11px] ${course.format === "free" ? "bg-emerald-500 text-white" : "bg-background/95 text-foreground"}`}>{FORMAT_LABEL[course.format]}</span>
      </a>
      <div className="flex flex-1 flex-col p-3 sm:p-5">
        <p className="mb-1 truncate text-[11px] font-bold text-primary sm:mb-1.5 sm:text-xs">{dept.name}</p>
        <h3 className="mb-2 line-clamp-3 text-sm font-black leading-snug sm:line-clamp-none sm:text-lg"><a href={intro} className="hover:text-primary">{course.title}</a></h3>
        <p className="mb-3 hidden text-sm leading-relaxed text-muted-foreground sm:line-clamp-2">{course.summary}</p>
        <div className="mb-4 hidden flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground sm:flex">
          <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{course.length}</span>
          {students != null && students >= COUNT_FLOOR && <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" />{students.toLocaleString("zh-TW")} 位學員</span>}
        </div>

        {offer.plans.length > 0 && (
          <ul className="mb-4 hidden divide-y divide-border/70 rounded-xl border border-border/70 bg-muted/30 sm:block" aria-label="方案與價格" data-testid={`academy-plans-${course.id}`}>
            {offer.plans.map(plan => (
              <li key={plan.key} className="flex items-center gap-3 px-3 py-2">
                <span className="min-w-0 flex-1 text-sm font-medium leading-snug">{plan.title}</span>
                <span className="shrink-0 text-sm font-black">{twd(plan.price)}</span>
                <a href={link(plan.href)} aria-label={`購買 ${plan.title}`} className="inline-flex min-h-9 shrink-0 items-center rounded-lg bg-foreground px-3 text-xs font-bold text-background hover:opacity-90">購買</a>
              </li>
            ))}
          </ul>
        )}

        {from != null && <p className="mb-2 text-base font-black sm:hidden">{twd(from)}<span className="ml-0.5 text-[11px] font-bold text-muted-foreground">起</span></p>}

        <div className="mt-auto flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          {course.price.kind === "free" ? (
            <>
              <p className="text-base font-black text-emerald-600 sm:mr-auto sm:text-xl">免費</p>
              <a href={intro} className={`${primary} sm:flex-none`}>立即報名<ArrowRight className="h-4 w-4" /></a>
            </>
          ) : course.price.kind === "see" ? (
            <a href={intro} className={primary}>{course.price.label}<ArrowRight className="h-4 w-4" /></a>
          ) : (
            <>
              <a href={intro} className={secondary}>看課程介紹</a>
              {/* Buy, with the cart as a small square beside it. */}
              <div className="flex flex-1 gap-2">
                {offer.buyHref && <a href={link(offer.buyHref)} className={primary} data-testid={`academy-buy-${course.id}`}>購買課程<ArrowRight className="h-4 w-4" /></a>}
                {cartable && (
                  <button type="button" aria-pressed={inCart} aria-label={inCart ? "已在購物車，點一下移除" : "加入購物車"} title={inCart ? "已在購物車，點一下移除" : "加入購物車"}
                    onClick={() => (inCart ? removeFromCart(cartable) : addToCart({ course: cartable }))} data-testid={`academy-cart-${course.id}`}
                    className={`relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border sm:h-11 sm:w-11 ${inCart ? "border-primary bg-primary text-white" : "border-border bg-card text-foreground hover:border-primary/50 hover:text-primary"}`}>
                    <ShoppingCart className="h-4 w-4 sm:h-5 sm:w-5" />
                    {inCart && <Check className="absolute -right-1 -top-1 h-4 w-4 rounded-full bg-emerald-500 p-0.5 text-white" aria-hidden="true" />}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </article>
  );
}

const BANNER_INTERVAL_MS = 6000;

/**
 * The academy's own key visual, drawn in code rather than shipped as an image: it stays
 * sharp at any size, and the wording can change without a designer. Every size inside
 * is in container-width units, so it scales with the banner.
 * Below 32rem wide (a phone) it drops the small print and enlarges the rest.
 */
function BrandSlide({ className = "" }: { className?: string }) {
  const [first, second, third] = DEPARTMENTS;
  const shot = "absolute overflow-hidden rounded-[1.4cqw] border border-white/25 bg-black/30 shadow-[0_2cqw_5cqw_rgba(0,0,0,0.55)]";
  return (
    <div aria-hidden="true" className={`@container relative overflow-hidden bg-[#120a2e] text-white ${className}`}>
      <div className="absolute inset-0" style={{ background: "radial-gradient(60% 90% at 12% 20%, rgba(124,58,237,0.75), transparent 62%), radial-gradient(55% 80% at 88% 85%, rgba(14,165,233,0.55), transparent 60%), linear-gradient(120deg, #150b36 0%, #1a1147 55%, #0b1d3f 100%)" }} />
      <div className="absolute inset-0 opacity-[0.16]" style={{ backgroundImage: "linear-gradient(rgba(255,255,255,0.7) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.7) 1px, transparent 1px)", backgroundSize: "6cqw 6cqw", maskImage: "radial-gradient(70% 70% at 70% 45%, black, transparent)", WebkitMaskImage: "radial-gradient(70% 70% at 70% 45%, black, transparent)" }} />

      <div className="absolute inset-y-0 left-[5cqw] flex w-[50cqw] flex-col justify-center @lg:left-[6cqw]">
        <p className="mb-[1.6cqw] hidden w-fit items-center @lg:inline-flex gap-[0.8cqw] rounded-full border border-white/25 bg-white/10 px-[1.6cqw] py-[0.6cqw] text-[1.5cqw] font-bold tracking-[0.25em] text-white/90">
          <GraduationCap className="h-[1.9cqw] w-[1.9cqw]" />AI UNIVERSITY
        </p>
        <p className="text-[12cqw] font-black leading-none tracking-tight @lg:text-[9cqw]">AI 大學</p>
        <p className="mt-[1.2cqw] bg-gradient-to-r from-violet-300 via-sky-300 to-cyan-200 bg-clip-text text-[5cqw] font-black leading-tight text-transparent @lg:text-[3.5cqw]">全齡華人的<br className="@lg:hidden" /> AI 商業教育學院</p>
        <p className="mt-[1.6cqw] hidden text-[1.75cqw] font-medium leading-relaxed text-white/75 @lg:block">創業・AI 團隊・商業影音，整所學院只教 AI。<br />學完不只會用工具，還有整套系統可以開工。</p>
        <p className="mt-[3cqw] inline-flex w-fit items-center gap-[0.6cqw] rounded-[1.6cqw] bg-white px-[3cqw] py-[1.6cqw] text-[3.4cqw] font-black @lg:mt-[2.4cqw] @lg:rounded-[1.1cqw] @lg:px-[2.2cqw] @lg:py-[1cqw] @lg:text-[1.7cqw] text-[#3b1d9a] shadow-[0_1cqw_3cqw_rgba(124,58,237,0.6)]">
          探索全部課程<ArrowRight className="h-[3.4cqw] w-[3.4cqw] @lg:h-[1.8cqw] @lg:w-[1.8cqw]" />
        </p>
      </div>

      <div className={`${shot} right-[4cqw] top-[9cqw] w-[30cqw] rotate-[5deg]`}><img src={second.image} alt="" loading="lazy" decoding="async" className="block aspect-[16/9] w-full object-cover" /></div>
      <div className={`${shot} bottom-[5cqw] right-[15cqw] w-[30cqw] -rotate-[6deg]`}><img src={third.image} alt="" loading="lazy" decoding="async" className="block aspect-[16/9] w-full object-cover" /></div>
      <div className={`${shot} right-[9cqw] top-[18cqw] w-[34cqw] -rotate-[2deg]`}><img src={first.image} alt="" decoding="async" className="block aspect-[16/9] w-full object-cover" /></div>
    </div>
  );
}

type Slide = { id: string; name: string; label: string; href: string; image: string | null };

const SLIDES: Slide[] = [
  { id: "brand", name: "AI 大學", label: "AI 大學：全齡華人的 AI 商業教育學院，探索全部課程", href: "#catalog", image: null },
  ...DEPARTMENTS.map(item => ({ id: item.id, name: item.name, label: `${item.name}：${item.tagline}`, href: item.href, image: item.image })),
];

/**
 * The banner on top of the page: the academy's key visual first, then one slide per
 * department, swiped natively on a phone. It spans the full content width and keeps
 * each banner's own 16:9 shape, so nothing drawn on a banner is ever cropped.
 */
function BannerCarousel() {
  const track = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = SLIDES.length;

  const go = useCallback((index: number) => {
    const el = track.current;
    if (!el) return;
    const next = (index + count) % count;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: next * el.clientWidth, behavior: reduce ? "auto" : "smooth" });
  }, [count]);

  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => go(current + 1), BANNER_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [current, paused, go]);

  // A slide is as wide as the track, so a rotated phone or resized window must land on a whole slide again.
  useEffect(() => {
    const realign = () => { const el = track.current; if (el) el.scrollTo({ left: current * el.clientWidth, behavior: "auto" }); };
    window.addEventListener("resize", realign);
    return () => window.removeEventListener("resize", realign);
  }, [current]);

  return (
    <div data-testid="academy-banner"
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocusCapture={() => setPaused(true)} onBlurCapture={() => setPaused(false)}>
      <div className="relative overflow-hidden rounded-2xl border border-border bg-muted shadow-xl shadow-primary/10 sm:rounded-3xl" role="region" aria-roledescription="輪播" aria-label="主打課程">
        <div ref={track} onScroll={event => { const el = event.currentTarget; if (el.clientWidth) setCurrent(Math.round(el.scrollLeft / el.clientWidth) % count); }}
          className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {SLIDES.map((slide, index) => (
            <a key={slide.id} href={slide.href.startsWith("#") ? slide.href : link(slide.href)} aria-label={slide.label} className="block w-full shrink-0 snap-start" data-testid={`academy-banner-slide-${slide.id}`}>
              {slide.image
                ? <img src={slide.image} alt={slide.name} width={1024} height={576} decoding="async" loading={index <= 1 ? "eager" : "lazy"} className="block aspect-[16/9] w-full object-cover" />
                : <BrandSlide className="aspect-[16/9] w-full" />}
            </a>
          ))}
        </div>
        <button type="button" onClick={() => go(current - 1)} aria-label="上一張" className="absolute left-2 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-background/85 text-foreground shadow-md backdrop-blur hover:bg-background sm:flex"><ChevronLeft className="h-5 w-5" /></button>
        <button type="button" onClick={() => go(current + 1)} aria-label="下一張" className="absolute right-2 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-background/85 text-foreground shadow-md backdrop-blur hover:bg-background sm:flex"><ChevronRight className="h-5 w-5" /></button>
        <div className="absolute inset-x-0 bottom-1 flex justify-center gap-1 sm:bottom-2">
          {SLIDES.map((slide, index) => (
            <button key={slide.id} type="button" onClick={() => go(index)} aria-label={`第 ${index + 1} 張：${slide.name}`} aria-current={index === current ? "true" : undefined} className="flex h-8 w-8 items-center justify-center">
              <span className={`block h-2 rounded-full transition-all ${index === current ? "w-6 bg-white shadow" : "w-2 bg-white/60"}`} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Enough cards to cover a very wide screen, so the loop never shows a gap. */
const ROW_MIN_CARDS = 8;

/**
 * One row of student work that drifts to the right without stopping. The list is laid
 * out twice and the track slides by exactly half its width, so the loop has no seam.
 * It stops while a card is hovered or focused; with reduced motion it becomes an
 * ordinary row the visitor scrolls by hand.
 */
function WorkRow({ works, seconds }: { works: ShowcaseItem[]; seconds: number }) {
  const filled = useMemo(() => {
    if (works.length === 0) return [];
    const out: ShowcaseItem[] = [];
    while (out.length < ROW_MIN_CARDS) out.push(...works);
    return out;
  }, [works]);
  const card = (work: ShowcaseItem, key: string, hidden: boolean) => (
    <a key={key} href={work.url} target="_blank" rel="noopener noreferrer" aria-hidden={hidden || undefined} tabIndex={hidden ? -1 : undefined}
      className="group mr-4 block w-[240px] shrink-0 overflow-hidden rounded-2xl border border-border bg-card transition-colors hover:border-primary/40 sm:mr-5 sm:w-[300px]">
      <div className="aspect-[16/10] overflow-hidden bg-muted">
        {work.screenshotUrl && <img src={work.screenshotUrl} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover object-top" />}
      </div>
      <p className="truncate px-4 py-3 text-sm font-black sm:text-base">{work.title}</p>
    </a>
  );
  return (
    <div className="overflow-hidden motion-reduce:overflow-x-auto" style={{ maskImage: "linear-gradient(90deg, transparent, black 6%, black 94%, transparent)", WebkitMaskImage: "linear-gradient(90deg, transparent, black 6%, black 94%, transparent)" }}>
      <div className="flex w-max animate-scroll-reverse hover:[animation-play-state:paused] focus-within:[animation-play-state:paused] motion-reduce:animate-none" style={{ animationDuration: `${seconds}s` }} data-testid="academy-work-row">
        {filled.map((work, index) => card(work, `a-${index}`, index >= works.length))}
        {filled.map((work, index) => card(work, `b-${index}`, true))}
      </div>
    </div>
  );
}

/**
 * The way into the student portal from the academy home: register for free or sign in,
 * or go straight to my courses when already signed in. On a phone only the register
 * button fits; its page links to sign-in.
 */
function AccountEntry() {
  const me = useQuery({ queryKey: ["academy", "me"], queryFn: () => getJson<{ name: string }>("/api/auth/me"), retry: false, staleTime: 60_000 });
  const cls = "min-h-10 items-center gap-1.5 rounded-xl px-3.5 text-sm font-bold sm:px-4";
  if (me.data) return <a href="/student-portal/my-courses" className={`${cls} inline-flex bg-gradient-to-r from-primary to-accent text-white shadow-md shadow-primary/25`} data-testid="academy-my-courses"><BookOpen className="h-4 w-4" />我的課程</a>;
  return (
    <>
      <a href="/student-portal/login" className={`${cls} hidden border border-border bg-card text-foreground hover:border-primary/50 hover:text-primary sm:inline-flex`} data-testid="academy-login"><LogIn className="h-4 w-4" />登入</a>
      <a href="/student-portal/register" className={`${cls} inline-flex shrink-0 whitespace-nowrap bg-gradient-to-r from-primary to-accent text-white shadow-md shadow-primary/25`} data-testid="academy-register">免費註冊</a>
    </>
  );
}

/**
 * Course search, kept out of the way: a magnifier in the top bar that opens the search box
 * just under the bar. Searching jumps to the catalogue, which filters as you type.
 */
function HeaderSearch({ keyword, onKeyword, onSearch }: { keyword: string; onKeyword: (value: string) => void; onSearch: () => void }) {
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") { setOpen(false); toggle.current?.focus(); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <>
      <button ref={toggle} type="button" onClick={() => setOpen(value => !value)} aria-label={open ? "關閉搜尋" : "搜尋課程"} aria-expanded={open} aria-controls="academy-search-panel" data-testid="academy-search-toggle"
        className="relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-foreground hover:bg-muted">
        {open ? <X className="h-5 w-5" /> : <Search className="h-5 w-5" />}
        {!open && keyword.trim() && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-primary" aria-hidden="true" />}
      </button>
      {open && (
        <div id="academy-search-panel" className="absolute inset-x-0 top-full border-b border-border bg-background/95 px-4 py-3 shadow-lg backdrop-blur-md sm:px-6">
          <form role="search" onSubmit={event => { event.preventDefault(); setOpen(false); onSearch(); }}
            className="mx-auto flex max-w-2xl items-center gap-2 rounded-2xl border border-border bg-card p-1.5 shadow-lg shadow-primary/5">
            <Search className="ml-3 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <input ref={input} value={keyword} onChange={event => onKeyword(event.target.value)} type="search" aria-label="搜尋課程" placeholder="想學什麼？例如：影片、AI 員工"
              className="min-w-0 flex-1 bg-transparent px-1 py-2.5 text-base outline-none placeholder:text-muted-foreground/70" data-testid="academy-search" />
            <button type="submit" className="shrink-0 rounded-xl bg-gradient-to-r from-primary to-accent px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-primary/30 sm:px-6">探索課程</button>
          </form>
        </div>
      )}
    </>
  );
}

/**
 * Questions that apply across courses. The answers repeat what the course pages already
 * say; anything that differs per course (refunds, access) points to that course's contract.
 */
const ACADEMY_FAQS: { q: string; a: string }[] = [
  { q: "我該從哪一門課開始？", a: "看你現在在哪一步。AI 還不太會用，頂多問問問題：從「AI 大學幼幼班」開始，先會用。工具買了一堆，還沒做出屬於自己的東西：上「AI 創業家」，把它做出來。已經有網站或系統，想讓 AI 接手每天的工作：上「AI 超級員工」，把工作交出去。想靠影片接案或做內容，另外有「AI 商業影音課」。" },
  { q: "我不會寫程式，也沒有技術背景，可以學嗎？", a: "可以。課程全程用中文，不用寫程式，只要會打字、會上網就能跟著做。" },
  { q: "我怕跟不上怎麼辦？", a: "那就從「AI 大學幼幼班」開始，一階一階往上走。幼幼班全年齡都能上，用手機就能學。" },
  { q: "我很忙，沒有時間學。", a: "正因為沒時間，才需要 AI。每天投入 1 個小時就好，持續做，成果才會慢慢出來。" },
  { q: "除了學費，AI 工具還要另外付錢嗎？", a: "要，這點不騙你，有些 AI 工具需要自己訂閱。不過很多工具一開始都有免費額度，建議先想清楚要拿 AI 做什麼，再去買工具；還沒想清楚之前，用免費的就好。" },
  { q: "上完課可以賺多少錢？", a: "AI 不是印鈔機，我們不保證你上完課會賺多少錢。能保證的是做得出成果：幼幼班上完會用 AI、手上有自己的作品；AI 創業家上完一定能架出屬於你的網站；AI 超級員工上完一定會畫出你的組織圖，建好至少一位能上工的 AI 員工。" },
  { q: "可以先看看再決定嗎？", a: "可以。免費註冊後就能試看課程、讀教學文章、逛學員討論區，準備好了再買課。" },
  { q: "買了之後多久可以開始上課？", a: "線上課完成付款後立即開通，你會收到 Email 通知，登入學員後台就能開始看。實體與直播課依該梯次的開課日期。" },
  { q: "付款方式有哪些？", a: "支援信用卡（Visa／Master／JCB／American Express）、Apple Pay、Google Pay、PAY4U、ATM 轉帳等多種方式，海外學員也可以付款。" },
  { q: "可以退費嗎？", a: "退費條件依各課程的購課合約，購買前在該課程頁面都看得到。以「AI 創業家」線上課為例：契約訂立後 7 天內，且僅觀看第一堂教材、尚未開通第二堂、亦未使用任何諮詢服務者，可申請退還全部款項。" },
  { q: "課程由誰提供？", a: "由 KIDVEST ACADEMY LIMITED 越富教育科技事業有限公司（香港）旗下的 AI大學|AI University 提供，台灣地區由育邦文化教育科技股份有限公司代理營運。" },
];

const COVER_TINTS = [
  "linear-gradient(135deg, #3b1d9a 0%, #7c3aed 55%, #0ea5e9 100%)",
  "linear-gradient(135deg, #0b1d3f 0%, #0b6fa8 55%, #22d3ee 100%)",
  "linear-gradient(135deg, #1a1147 0%, #9333ea 55%, #f59e0b 100%)",
];

/** The article's own first picture; an article without one gets a drawn cover so every card has an image. */
function ArticleCover({ image, index }: { image: string | null; index: number }) {
  const [broken, setBroken] = useState(false);
  if (image && !broken) {
    return <div className="aspect-[16/9] overflow-hidden bg-muted"><img src={image} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" /></div>;
  }
  return (
    <div aria-hidden="true" className="relative flex aspect-[16/9] items-center justify-center overflow-hidden text-white" style={{ background: COVER_TINTS[index % COVER_TINTS.length] }}>
      <div className="absolute inset-0 opacity-20" style={{ backgroundImage: "linear-gradient(rgba(255,255,255,0.7) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.7) 1px, transparent 1px)", backgroundSize: "28px 28px" }} />
      <div className="relative flex flex-col items-center gap-2">
        <BookOpen className="h-10 w-10" />
        <span className="text-sm font-black tracking-[0.3em]">AI 知識</span>
      </div>
    </div>
  );
}

type Teacher = { name: string; role: string; bio: string; photo: string; links: { label: string; href: string }[] };

/** Who teaches here. Wording and photos are the ones each course page already uses. */
const FACULTY: Teacher[] = [
  {
    name: "ANDY 小安老師",
    role: "AI 大學創辦人・AI 創業家、AI 超級員工主講",
    bio: "真正走過創業現場，才懂你卡在哪裡。從商業模式到系統上線，帶你把 AI 用在會賺錢的地方。",
    photo: `${import.meta.env.BASE_URL}images/instructor.jpg?v=2`,
    links: mediaItems.map(item => ({ label: `${item.name} 報導`, href: item.url })),
  },
  {
    name: "黃宏瑞",
    role: "AI 商業影音實戰主講",
    bio: "愛奇藝萬人 AI 影音生成大賽，評選為亞洲區前十強商用影音選手。親自拆解得獎作品與企業案例，從報價、交付到客戶溝通都教。",
    photo: "https://ictapro.b-cdn.net/2024_01%20(1).jpg",
    links: [
      { label: "老師作品集", href: "https://studio.hallucination28.com/works/" },
      { label: "看這門課", href: "/course/ai-video" },
    ],
  },
];

const FILTERS: { id: "all" | AcademyFormat; label: string }[] = [
  { id: "all", label: "全部" },
  { id: "online", label: FORMAT_LABEL.online },
  { id: "live", label: FORMAT_LABEL.live },
];

export default function Academy() {
  const offerOf = useOffers();
  const counts = useStudentCounts();
  const showcase = useQuery({ queryKey: ["academy", "showcase"], queryFn: () => getJson<ShowcaseItem[]>("/api/showcase-websites/public?type=student"), ...quiet });
  const articles = useQuery({ queryKey: ["academy", "articles"], queryFn: () => getJson<{ title: string; slug: string; excerpt: string; image: string | null; createdAt: string }[]>("/api/public/articles?limit=3"), ...quiet });
  const [filter, setFilter] = useState<"all" | AcademyFormat>("all");
  const [dept, setDept] = useState<"all" | CatalogCourse["department"]>("all");
  const [keyword, setKeyword] = useState("");

  useEffect(() => { document.title = "AI 大學｜全齡華人的 AI 商業教育學院"; }, []);
  // Arriving from another page's menu with #faq (or #catalog): go there once the page is laid out.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (!id) return;
    const timer = window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: "start" }), 300);
    return () => window.clearTimeout(timer);
  }, []);

  const visible = useMemo(() => {
    const term = keyword.trim().toLowerCase();
    return CATALOG.filter(course =>
      (filter === "all" || course.format === filter) &&
      (dept === "all" || course.department === dept) &&
      (!term || `${course.title}${course.summary}`.toLowerCase().includes(term)));
  }, [filter, dept, keyword]);

  const works = showcase.data ?? [];
  // Popular courses: most students first. Until the counts arrive the written order stands.
  const popular = [...DEPARTMENTS].sort((a, b) => (counts[b.courseSlug] ?? -1) - (counts[a.courseSlug] ?? -1));

  const popularRow = useRef<HTMLDivElement>(null);
  const slidePopular = (direction: number) => {
    const row = popularRow.current;
    const card = row?.firstElementChild as HTMLElement | null;
    if (row && card) row.scrollBy({ left: direction * (card.offsetWidth + 20), behavior: "smooth" });
  };

  const toCatalog = (next: CatalogCourse["department"] | "all") => {
    setDept(next);
    setFilter("all");
    document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/30">
      <Navbar shortBrandOnPhone actions={<><HeaderSearch keyword={keyword} onKeyword={setKeyword} onSearch={() => toCatalog("all")} /><AccountEntry /></>} />
      <main>
        <section className="relative overflow-hidden pt-24 sm:pt-28">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-gradient-to-b from-primary/10 via-background to-background" />
          <div className="container relative mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8">
            <BannerCarousel />

            <div className="mt-8 sm:mt-10">
              <div className="min-w-0">
                <p className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3.5 py-1.5 text-xs font-bold text-primary">
                  <GraduationCap className="h-3.5 w-3.5" />整所學院，只教 AI
                </p>
                <h1 className="text-[28px] font-black leading-[1.2] tracking-tight sm:text-4xl lg:text-[44px]">
                  AI 大學
                  <span className="block bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-xl leading-snug text-transparent sm:text-3xl">全齡華人的 AI 商業教育學院</span>
                </h1>
                <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                  從零基礎入門、創業、帶 AI 團隊到商業影音，每一門課都用 AI 做出能上線的成果。學完不只是會用工具，還有整套系統可以直接開工。
                </p>
              </div>
            </div>

          </div>
        </section>

        {/* Popular courses, ranked by enrolled students */}
        <section className="py-12 sm:py-16">
          <div className="container mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8">
            <SectionHead eyebrow="Popular" title="熱門課程" note="依學員人數排序。每一門都對應一種靠 AI 賺錢的能力，可以單修，也可以一路修完。" />
            {/* One row at every size, moved sideways by swipe, wheel or the arrows; the next card peeks in to show there is more. */}
            <div className="relative">
            <button type="button" onClick={() => slidePopular(-1)} aria-label="上一門課" className="absolute -left-4 top-[30%] z-10 hidden h-11 w-11 items-center justify-center rounded-full border border-border bg-background text-foreground shadow-lg hover:border-primary/50 hover:text-primary lg:flex"><ChevronLeft className="h-5 w-5" /></button>
            <button type="button" onClick={() => slidePopular(1)} aria-label="下一門課" className="absolute -right-4 top-[30%] z-10 hidden h-11 w-11 items-center justify-center rounded-full border border-border bg-background text-foreground shadow-lg hover:border-primary/50 hover:text-primary lg:flex"><ChevronRight className="h-5 w-5" /></button>
            <div ref={popularRow} className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-4 px-4 pb-2 [scrollbar-width:none] sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:mx-0 lg:scroll-px-0 lg:gap-5 lg:px-0 [&::-webkit-scrollbar]:hidden" data-testid="academy-popular">
              {popular.map((item, index) => (
                <article key={item.id} className="group relative flex w-[84%] shrink-0 snap-start flex-col overflow-hidden rounded-3xl border border-border bg-card sm:w-[46%] lg:w-[calc((100%-2.5rem)/2.4)] xl:w-[calc((100%-2.5rem)/3.2)]">
                  <div className="relative aspect-[16/9] overflow-hidden bg-muted">
                    <img src={item.image} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                    <span className="absolute left-3 top-3 flex h-9 min-w-9 items-center justify-center rounded-full bg-gradient-to-br from-primary to-accent px-2.5 text-sm font-black text-white shadow-lg shadow-black/30">{index + 1}</span>
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3">
                      <h3 className="text-xl font-black sm:text-2xl">{item.name}</h3>
                      {(counts[item.courseSlug] ?? 0) >= COUNT_FLOOR && <p className="inline-flex items-center gap-1 text-xs font-bold text-muted-foreground"><Users className="h-3.5 w-3.5" />{counts[item.courseSlug].toLocaleString("zh-TW")} 位學員</p>}
                    </div>
                    <p className="mb-1 text-base font-bold">{item.tagline}</p>
                    <p className="mb-4 text-sm leading-relaxed text-muted-foreground">適合：{item.forWho}</p>
                    <ul className="mb-5 flex flex-wrap gap-2">
                      {item.outcomes.map(outcome => <li key={outcome} className="rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">{outcome}</li>)}
                    </ul>
                    <div className="mt-auto flex flex-wrap gap-2">
                      <a href={link(item.href)} className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-foreground px-4 py-2.5 text-sm font-bold text-background hover:opacity-90">看課程介紹<ArrowRight className="h-4 w-4" /></a>
                      <button type="button" onClick={() => toCatalog(item.id)} className="inline-flex items-center justify-center rounded-xl border border-border px-4 py-2.5 text-sm font-bold hover:border-primary/50 hover:text-primary">相關課程</button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
            </div>
          </div>
        </section>

        {/* When the in-person and live classes run */}
        <section id="schedule" className="scroll-mt-24 pb-12 sm:pb-16" data-testid="academy-schedule">
          <div className="container mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8">
            <SectionHead eyebrow="Schedule" title="開班行事曆" note="實體班與線上直播班的上課日期。點日期看當天的課、剩幾個位子，可以直接報名。" />
            {!import.meta.env.SSR && <ClassCalendar />}
          </div>
        </section>

        {/* Catalog */}
        {/* Where to start: one situation per course */}
        <section className="pb-12 sm:pb-16" data-testid="academy-start-here">
          <div className="container mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8">
            <SectionHead eyebrow="Start here" title="我該從哪一門開始？" note="會用 → 做出來 → 交出去，三階是同一條路。找到最像你現在的那一句，就是你的下一步。" />
            <ol className="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
              {START_HERE.map(item => {
                const course = DEPARTMENTS.find(dept => dept.id === item.department)!;
                return (
                  <li key={item.department}>
                    <a href={link(course.href)} className="group flex h-full flex-col rounded-2xl border border-border bg-card p-5 transition-all hover:border-primary/50 hover:shadow-lg hover:shadow-primary/10">
                      <span className="mb-3 w-fit rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">{item.stage}</span>
                      <span className="flex-1 text-base font-bold leading-relaxed">「{item.situation}」</span>
                      <span className="mt-4 inline-flex items-center gap-1 border-t border-border/70 pt-3 text-sm font-black text-primary">{course.name}<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" /></span>
                    </a>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>

        <section id="catalog" className="scroll-mt-24 border-y border-border/60 bg-muted/30 py-12 sm:py-16">
          <div className="container mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8">
            <SectionHead eyebrow="Courses" title="全部課程" note="每門課的方案與價格都列在卡片上，可以直接購買；想先了解內容，就看課程介紹。" />
            <div className="mb-6 flex flex-wrap items-center gap-2">
              <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0" aria-label="課程形式">
                {FILTERS.map(item => (
                  <button key={item.id} type="button" aria-pressed={filter === item.id} onClick={() => setFilter(item.id)} data-testid={`academy-filter-${item.id}`}
                    className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold transition-colors ${filter === item.id ? "bg-primary text-primary-foreground" : "border border-border bg-card text-muted-foreground hover:text-foreground"}`}>{item.label}</button>
                ))}
              </div>
              {keyword.trim() && (
                <button type="button" onClick={() => setKeyword("")} data-testid="academy-keyword-chip"
                  className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3.5 py-2 text-sm font-bold text-primary">
                  <span className="truncate">搜尋：{keyword.trim()}</span><X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /><span className="sr-only">清除搜尋</span>
                </button>
              )}
              <label className="ml-auto flex items-center gap-2 text-sm text-muted-foreground">
                <LayoutGrid className="h-4 w-4" aria-hidden="true" />
                <span className="sr-only">課程類別</span>
                <select value={dept} onChange={event => setDept(event.target.value as typeof dept)} className="rounded-xl border border-border bg-card px-3 py-2 text-sm font-bold text-foreground">
                  <option value="all">所有類別</option>
                  {DEPARTMENTS.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </label>
            </div>
            {visible.length > 0 ? (
              <div className="grid grid-cols-2 gap-3 sm:gap-5" data-testid="academy-catalog">
                {visible.map(course => <CourseCard key={course.id} course={course} offer={offerOf(course.price)} students={course.statsSlug ? counts[course.statsSlug] : undefined} />)}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center">
                <p className="font-bold">沒有符合條件的課程</p>
                <button type="button" onClick={() => { setFilter("all"); setDept("all"); setKeyword(""); }} className="mt-2 inline-flex min-h-11 items-center text-sm font-bold text-primary hover:underline">清除篩選，看全部課程</button>
              </div>
            )}
          </div>
        </section>

        {/* Instructors */}

        <section className="border-y border-border/60 bg-muted/30 py-12 sm:py-16">
          <div className="container mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8">
            <SectionHead eyebrow="Faculty" title="講師" />
            <div className="grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3" data-testid="academy-faculty">
              {FACULTY.map(person => (
                <article key={person.name} className="flex flex-col overflow-hidden rounded-3xl border border-border bg-card">
                  <div className="aspect-[4/3] overflow-hidden bg-gradient-to-b from-primary/15 to-accent/5">
                    <img src={person.photo} alt={person.name} loading="lazy" decoding="async" className="h-full w-full object-cover object-top" />
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <p className="mb-1 text-xs font-bold text-primary">{person.role}</p>
                    <h3 className="text-2xl font-black">{person.name}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{person.bio}</p>
                    <ul className="mt-auto flex flex-wrap gap-2 pt-4">
                      {person.links.map(item => <li key={item.label}><a href={link(item.href)} {...(item.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})} className="inline-flex min-h-10 items-center rounded-full border border-border px-3.5 text-xs font-bold text-muted-foreground hover:border-primary/40 hover:text-foreground">{item.label}</a></li>)}
                    </ul>
                  </div>
                </article>
              ))}
              <article className="flex flex-col justify-center rounded-3xl border border-dashed border-primary/40 bg-primary/5 p-6 sm:col-span-2 lg:col-span-1">
                <Mic className="mb-3 h-7 w-7 text-primary" aria-hidden="true" />
                <h3 className="text-xl font-black">講師招募中</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">你在某個領域把 AI 用出了成果？AI 大學即將開放外部講師開課，歡迎先與我們聯絡。</p>
                <a href="https://lin.ee/xTi1XBz" target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex min-h-11 items-center gap-1 text-sm font-bold text-primary hover:underline">用 LINE 聯絡我們<ArrowRight className="h-4 w-4" /></a>
              </article>
            </div>
          </div>
        </section>

        {/* Student work: two rows drifting to the right */}
        {works.length > 0 && (
          <section className="overflow-hidden py-12 sm:py-16">
            <div className="container mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8">
              <SectionHead eyebrow="Student work" title="學員做出來的東西" note="這些都是學員自己上線、正在營運的網站。" action={{ label: "看全部作品", href: "/showcase" }} />
            </div>
            <div className="space-y-4 sm:space-y-5" data-testid="academy-showcase">
              <WorkRow works={works.filter((_, index) => index % 2 === 0)} seconds={70} />
              {works.length > 1 && <WorkRow works={works.filter((_, index) => index % 2 === 1)} seconds={90} />}
            </div>
          </section>
        )}

        {/* FAQ + closing */}
        {/* Newest knowledge articles; the section is left out when there are none */}
        {(articles.data?.length ?? 0) > 0 && (
          <section className="border-t border-border/60 py-12 sm:py-16" data-testid="academy-articles">
            <div className="container mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8">
              <SectionHead eyebrow="Knowledge" title="最新知識" note="免費的教學文章，先看看 AI 現在能替你做到哪些事。" action={{ label: "看全部文章", href: "/articles" }} />
              <div className="grid gap-4 md:grid-cols-3">
                {articles.data!.map((item, index) => (
                  <a key={item.slug} href={`/articles/${encodeURIComponent(item.slug)}`} className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition-all hover:border-primary/50 hover:shadow-lg hover:shadow-primary/10">
                    <ArticleCover image={item.image} index={index} />
                    <div className="flex flex-1 flex-col p-5">
                    <time dateTime={item.createdAt.slice(0, 10)} className="text-xs font-bold text-muted-foreground">{new Date(item.createdAt).toLocaleDateString("zh-TW", { year: "numeric", month: "long", day: "numeric" })}</time>
                    <h3 className="mt-2 line-clamp-2 text-lg font-black leading-snug group-hover:text-primary">{item.title}</h3>
                    <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-muted-foreground">{item.excerpt}</p>
                    <span className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-primary">閱讀全文<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" /></span>
                    </div>
                  </a>
                ))}
              </div>
            </div>
          </section>
        )}

        <section id="faq" className="scroll-mt-24 border-t border-border/60 py-12 sm:py-16">
          <div className="container mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
            <SectionHead eyebrow="FAQ" title="常見問題" />
            <div className="space-y-3" data-testid="academy-faq">
              {ACADEMY_FAQS.map(item => (
                <details key={item.q} className="group rounded-2xl border border-border bg-card open:border-primary/30">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 font-bold [&::-webkit-details-marker]:hidden">
                    {item.q}
                    <ChevronDown className="h-5 w-5 shrink-0 text-muted-foreground group-open:rotate-180 group-open:text-primary" aria-hidden="true" />
                  </summary>
                  <p className="px-5 pb-5 text-sm leading-relaxed text-muted-foreground">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="pb-14 pt-2 sm:pb-20">
          <div className="container mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8">
            <div className="rounded-3xl bg-gradient-to-br from-primary to-accent p-6 text-white sm:p-8">
              <Sparkles className="mb-3 h-7 w-7" aria-hidden="true" />
              <h2 className="text-xl font-black sm:text-2xl">不知道從哪一門開始？</h2>
              <p className="mt-2 text-sm leading-relaxed text-white/85 sm:text-base">先免費參加 75 分鐘線上說明會，看完再決定要上哪一門課。</p>
              <a href={link("/seminar")} className="mt-4 inline-flex items-center gap-1 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-primary hover:bg-white/90">報名免費說明會<ArrowRight className="h-4 w-4" /></a>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
