// Sales page for /physical-classes (introduction only; no dates/prices —
// cohort data stays backend-driven on /physical-classes/register).
// Left column uses the same clean bordered-card language as Home (AI創業家).
import type { ReactNode } from "react";
import { ArrowRight, Check, Bot, Video, Clock, PlayCircle, Package, Gift, ShieldCheck, HelpCircle, Laptop, Globe, Sparkles, UserCheck, ChevronDown, Info, Monitor, Flame, CalendarDays } from "lucide-react";
import { StudentShowcaseSection } from "./StudentShowcaseSection";
import { DeferredVimeo } from "./DeferredVimeo";
import { StaffWebinarButton } from "./StaffWebinarButton";
import { StaffWebinarCountdown } from "./StaffWebinarCountdown";
import { LineCtaSection } from "./LineCtaSection";
import { ExpandableImage } from "./ExpandableImage";
import { PhysicalClassesIntro } from "./PhysicalClassesIntro";
import { PhysicalClassesComparison } from "./PhysicalClassesComparison";
import { NarrativeSoloOrg, NarrativeSales } from "./PhysicalClassesNarrative";
import { PHYSICAL_CLASSES_SALES_CONFIG as CFG, STAFF_BONUS_ITEMS, STAFF_WEBINAR_CONFIRMED_REGISTRATIONS, safeEmbedUrl } from "../lib/physicalClassesSalesConfig";
import "./physical-classes.css";

const MUTED = "text-[hsl(240_10%_32%)]";
const CARD = "rounded-2xl border-2 border-border bg-card";
// Owner-confirmed free-course attendance since early 2026; not a live or paid-student count.
const FREE_COURSE_STUDENTS = 10516;
const freeCourseStudentCount = FREE_COURSE_STUDENTS.toLocaleString("en-US");

function Pill({ icon: Icon, children }: { icon: typeof Bot; children: ReactNode }) {
  return <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-[11px] font-bold text-primary sm:text-xs">
    <Icon aria-hidden className="h-3.5 w-3.5" />{children}
  </div>;
}

function SectionHead({ id, pill, icon, title, sub }: { id: string; pill: string; icon: typeof Bot; title: string; sub?: string }) {
  return <div className="pc-panel-head mb-5 sm:mb-6">
    <Pill icon={icon}>{pill}</Pill>
    <h2 id={id} className="mt-3 text-2xl font-black leading-tight sm:text-3xl">{title}</h2>
    {sub && <p className={`mt-2 text-sm leading-relaxed sm:text-base ${MUTED}`}>{sub}</p>}
  </div>;
}

const FACTS = [
  { icon: Bot, k: "工具", v: CFG.toolName },
  { icon: Video, k: "授課方式", v: CFG.heroFacts.mode },
  { icon: Clock, k: "時間", v: CFG.heroFacts.time },
  { icon: PlayCircle, k: "回放", v: CFG.heroFacts.replay },
];

export function PhysicalClassesHero() {
  const videoUrl = safeEmbedUrl(CFG.heroVideoUrl);
  return <header className="px-5 pt-6 lg:px-0 lg:pt-10"><div>
    <div className="pc-rise pc-panel-head min-w-0">
      <Pill icon={Sparkles}>AI大學 直播實作課 · {CFG.toolName}</Pill>
      <h1 className="mt-3 text-[2rem] font-black leading-[1.15] sm:text-4xl md:text-5xl">
        AI 超級主理人<span className="block mt-2 text-[0.65em] bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-transparent">｜打造你的第一支 AI 數位軍團</span>
      </h1>
      <p className="mt-3 text-lg font-black leading-snug sm:text-xl">一人指揮 AI 大軍，從埋頭苦幹到帶隊開賺！</p>
      <p className={`mt-3 text-sm leading-relaxed sm:text-base ${MUTED}`}>網站做好了，事情還是全靠自己？用 {CFG.toolName} 建立有職務、有工作說明書的 AI 員工，由你指揮、由你把關。</p>
      {videoUrl && <div className="mt-5 aspect-video overflow-hidden rounded-2xl bg-[hsl(var(--pc-deep))]">
        <iframe src={videoUrl} title="AI 超級主理人課程介紹影片" allow="autoplay; fullscreen; picture-in-picture" allowFullScreen loading="lazy" referrerPolicy="strict-origin-when-cross-origin" className="h-full w-full" data-testid="iframe-hero-video" />
      </div>}
    </div>
    <dl data-testid="hero-facts" className="pc-info mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
      {FACTS.map(f => <div key={f.k} className={`${CARD} min-w-0 p-3.5`}>
        <f.icon aria-hidden className="h-4 w-4 text-primary" />
        <dt className={`mt-2 text-xs font-bold ${MUTED}`}>{f.k}：</dt>
        <dd className="mt-0.5 text-sm font-black leading-snug">{f.v}</dd>
      </div>)}
    </dl>
  </div></header>;
}

const DAY = [
  { t: "商業模式拆解", d: "用自己的網站畫出營收路徑。" },
  { t: "組織設計", d: "決定第一批 AI 員工與交接。" },
  { t: "寫工作說明書", d: "職責、規則、產出與審核點。" },
  { t: "架設與試跑", d: "放進流程，跟著試跑修正。" },
  { t: "30–90 天計畫", d: "目標與每週節奏，帶清單下課。" },
];

const FAQ = [
  { q: "上完一日實作課，30–90 天目標就完成了嗎？", a: "不是。課堂完成的是目標設定、執行計畫與員工架設內容；目標要在接下來 30 到 90 天由你帶著 AI 員工推進。" },
  { q: "AI 員工可以完全不用管、自動幫我賺錢嗎？", a: "不行，我們也不做這種承諾。方向、品質與最後決定仍需要你審核，成效取決於你的生意與執行。" },
  { q: "課程會串接哪些平台或工具？", a: `頁面角色與流程為直播示範配置，不保證支援特定平台整合。課程以 ${CFG.toolName} 員工的角色、工作說明書、任務與目標設定為主。` },
  { q: "可以選線上直播或實體上課嗎？使用什麼語言？", a: "可以。AI 超級主理人以中文授課，你可以選擇在線上參加直播，也可以到現場上實體課；報名時依開放梯次選擇適合你的上課方式即可。" },
  { q: "上課時間是幾點？老師會陪著做嗎？", a: "09:30 至 16:30（課程共 6 小時），老師全天陪跑。" },
  { q: "如果沒有跟到即時直播，還能學習嗎？", a: "可以。課後一年內可於學員後台無限回放，並含新知識更新內容。" },
  { q: "沒有網站或產品，也可以參加嗎？", a: "可以。不需要先有網站或產品，也能從生活或工作中想交給 AI 的任務開始。還沒有方向，可以先整理需求、探索適合的項目；想學網站與系統建置，則可選擇 AI 創業家課程。" },
  { q: "我買過線上課，有優惠嗎？", a: "有。在報名頁登入後，系統確認資格並套用學員優惠價，金額以伺服器確認為準。" },
];

export function PhysicalClassesStory() {
  return <div className="space-y-12 px-5 pb-6 pt-10 sm:space-y-14 lg:px-0">
    <PhysicalClassesIntro />

    <section id="team" className="pc-panel" aria-labelledby="team-h">
      <SectionHead id="team-h" pill="認識帶你實作的人" icon={UserCheck} title="為什麼小安老師做得到？" sub="不只教你使用工具，而是把自己經營事業的經驗，變成你能跟著實作的方法。" />
      <div data-testid="instructor-proof-count" className="mb-6 rounded-2xl border-2 border-primary/30 bg-gradient-to-br from-primary/10 via-card to-accent/10 p-5 sm:p-7">
        <p className="text-sm font-bold">從 2026 年初至今，已經有</p>
        <p data-testid="community-count" className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-4xl font-black tracking-tight text-primary sm:text-5xl">{freeCourseStudentCount}</span>
          <span className="text-base font-bold">位同學上過小安老師的免費課程！</span>
        </p>
      </div>
      <InstructorMedia />
      <div data-testid="founder-results" className="mt-10 min-w-0">
        <StudentShowcaseSection compact className="bg-transparent" headingId="founder-results-title" title="網站已經完成，下一步，讓 AI 員工進駐。" />
      </div>
    </section>

    <PhysicalClassesComparison />

    <section id="day" className="pc-panel" aria-labelledby="day-h">
      <SectionHead id="day-h" pill="09:30–16:30 · 一日實作" icon={Clock} title="一日課程時間怎麼安排？" sub="課程共 6 小時，可選線上直播或實體到場，老師全天陪跑。課後一年內無限回放，含新知識更新。" />
      <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {DAY.map((d, i) => <li key={d.t} className={`${CARD} p-4`}>
          <p className="text-xs font-bold text-primary">第 {i + 1} 段</p>
          <h3 className="mt-1 text-sm font-black">{d.t}</h3>
          <p className={`mt-1 text-xs leading-relaxed ${MUTED}`}>{d.d}</p>
        </li>)}
      </ol>
    </section>

    <section id="prereq" className="pc-panel" aria-labelledby="prereq-h">
      <SectionHead id="prereq-h" pill="上課前請完成" icon={Check} title="先準備好系統與設備，上課直接開始實作" sub="請在上課前完成以下準備；完整的上課前導片，都可以在學員後台觀看。" />
      <ul className="grid gap-3 sm:grid-cols-3">
        {[
          { icon: Globe, t: `1. 註冊 ${CFG.toolName} 並購買基礎方案`, d: "請在上課前完成帳號註冊與基礎方案購買，並確認可以正常登入。" },
          { icon: Laptop, t: "2. 準備筆電或平板", d: "以筆電或平板進行課堂實作，手機作為輔助設備。" },
          { icon: Video, t: "3. 線上直播同學，確認網路順暢", d: "請提前測試上課環境的網路連線，確保直播觀看與實作順暢。" },
        ].map(p => <li key={p.t} className={`${CARD} p-5`}>
          <p.icon aria-hidden className="h-5 w-5 text-primary" />
          <h3 className="mt-2 text-base font-black">{p.t}</h3>
          <p className={`mt-1 text-sm ${MUTED}`}>{p.d}</p>
        </li>)}
      </ul>
    </section>

    <NarrativeSales showDecision={false} />

    <section id="ai-perspective" aria-labelledby="ai-perspective-h" className="rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/5 via-card to-accent/5 p-6 sm:p-8">
      <h2 id="ai-perspective-h" className="text-2xl font-black leading-snug sm:text-3xl">或許，這堂課會改變你思考 AI 的方式。</h2>
      <div className={`mt-6 space-y-5 text-base leading-relaxed ${MUTED}`}>
        <p>學 AI，不是記住更多工具的名字，<br className="hidden sm:block" />而是搞懂底層邏輯：<strong className="font-bold text-foreground">怎麼把想法說清楚，讓 AI 接得住、做得出來。</strong></p>
        <p>你有想做的項目，就讓 AI 陪你拆解、推進。<br className="hidden sm:block" />還沒找到方向，也可以讓它幫你整理想法、探索機會，找到值得開始的第一步。</p>
        <p>當目標清楚、工作流程建立好，你會發現——<br />原來，不必每件事都親手重做。</p>
      </div>
      <p className="mt-6 border-l-4 border-primary pl-4 text-lg font-black leading-relaxed text-primary sm:text-xl">讓 AI 準備，讓 AI 執行。<br />把你的時間，留給判斷與確認。</p>
    </section>

    <section id="bonus-pack" className="pc-panel" aria-labelledby="bonus-pack-h">
      <SectionHead id="bonus-pack-h" pill="超級主理人 · 七大贈品" icon={Package} title="來到這裡，你不用擔心，我們會直接送你超強輔助包" />
      <ExpandableImage
        src="https://gork.b-cdn.net/web/ai-super-owner/bonus-pack-1000x800.png"
        alt={`超級主理人七大贈品：${STAFF_BONUS_ITEMS.join("；")}`}
        title="超級主理人七大贈品"
        width={1000}
        height={800}
      />
    </section>

    <section id="free-webinar" aria-labelledby="final-h" className="overflow-hidden rounded-3xl border-2 border-primary/30 bg-gradient-to-br from-primary/10 via-card to-blue-50 p-6 sm:p-8">
      <p className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-bold text-primary"><Clock aria-hidden className="h-4 w-4" />30 分鐘 · 限時免費體驗課</p>
      <h2 id="final-h" className="mt-5 text-2xl font-black leading-tight sm:text-3xl">一人指揮 AI 大軍，<span className="mt-1 block text-primary">從埋頭苦幹到帶隊開賺！</span></h2>
      <p className={`mt-4 text-base leading-relaxed ${MUTED}`}>先用 30 分鐘，了解怎麼讓 AI 從聊天工具，變成能接手工作的員工。從你的生活與工作開始，找到第一個可以交給 AI 的任務。</p>
      <div className="mt-6 flex items-start gap-3 rounded-2xl border border-primary/20 bg-card p-5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground"><Gift aria-hidden className="h-5 w-5" /></span>
        <div>
          <p className="text-xs font-bold text-primary">報名體驗課，再額外贈送</p>
          <h3 className="mt-1 text-lg font-black leading-snug">{CFG.toolName} 超級生活助理設定懶人包</h3>
          <p className={`mt-2 text-sm leading-relaxed ${MUTED}`}>不只聽懂 AI，更帶走一份可以開始設定的輔助包。</p>
        </div>
      </div>
      <StaffWebinarButton id="experience-register" testId="final-register" label="報名 30 分鐘限時免費體驗課" className="pc-cta mt-6 flex min-h-14 w-full items-center justify-center gap-2 rounded-xl px-4 py-4 text-sm font-black text-white shadow-lg shadow-primary/15 transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary sm:text-base" />
    </section>

    <section id="faq" className="pc-panel" aria-labelledby="faq-h">
      <SectionHead id="faq-h" pill="常見問題" icon={HelpCircle} title="報名前，先把話說清楚" />
      <div className="space-y-2">
        {FAQ.map(f => <details key={f.q} className={`${CARD} group px-4`}>
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-3.5 text-sm font-bold">
            <span>{f.q}</span>
            <ChevronDown aria-hidden className="h-4 w-4 shrink-0 text-primary transition group-open:rotate-180" />
          </summary>
          <p className={`pb-4 text-sm leading-relaxed ${MUTED}`}>{f.a}</p>
        </details>)}
      </div>
    </section>

    <section aria-label="聯絡客服" className="rounded-2xl border border-primary/20 bg-primary/5 p-6 sm:p-8">
      <LineCtaSection compact title="還有什麼疑問嗎？可以直接加入 LINE 或 WhatsApp" />
    </section>

    <p className={`text-xs ${MUTED}`}>© AI大學｜AI University</p>
  </div>;
}

/** Mobile-only countdown and free experience registration. */
export function PhysicalClassesFloatingNav() {
  return <nav aria-label="免費體驗課報名入口" data-testid="floating-nav" className="fixed inset-x-0 bottom-0 z-50 lg:hidden border-t border-white/20 bg-violet-700 text-white shadow-[0_-4px_24px_rgba(109,40,217,0.25)]">
    <div className="mx-auto grid max-w-xl grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] items-center gap-2 px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
      <StaffWebinarCountdown compact />
      <a href="#experience-register" data-testid="floating-register" onClick={event => {
        const target = document.getElementById("experience-register");
        if (!target) return;
        event.preventDefault();
        target.focus({ preventScroll: true });
        target.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "center" });
      }} className="flex min-h-11 items-center justify-center gap-1 rounded-xl bg-white px-2 py-3 text-sm font-bold text-violet-700 hover:bg-violet-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">立即免費體驗課 <ArrowRight aria-hidden className="h-4 w-4 shrink-0" /></a>
    </div>
  </nav>;
}

/** Spacer so the fixed nav never covers the end of the page. */
export function FloatingNavSpacer() {
  return <div aria-hidden className="h-[calc(5.5rem+env(safe-area-inset-bottom))] lg:hidden" />;
}

const INTERVIEWS = [
  { id: "1227000902", title: "關於小安老師" },
  { id: "1227000904", title: "AI 軟體怎麼選擇" },
];

/** Genuine instructor photo + interviews, re-used from Home with explicit attribution. */
function InstructorMedia() {
  return <div id="instructor" aria-labelledby="ins-h">
    <h3 id="ins-h" className="text-xl font-black leading-snug sm:text-2xl">ANDY 小安老師｜我自己就是一人公司</h3>
    <div className={`${CARD} my-5 space-y-3 p-5 sm:p-6`}>
      <p className="text-base font-bold">真正走過創業現場，才懂你卡在哪裡。</p>
      <p className={`text-sm leading-relaxed ${MUTED}`}>從教育、餐飲、清潔，到行銷與電商，小安老師走過不同產業的創業現場。不只是研究工具，而是親自面對找客戶、做產品、經營團隊與建立流程的每一步。</p>
      <p className={`text-sm leading-relaxed ${MUTED}`}>他把走過的經驗與實際經營的事業系統，整理成能一步步實作的課程，陪你從想法走向落地。</p>
      <p className="border-l-2 border-primary pl-3 text-sm font-bold text-primary">先理解生意，再讓 AI 成為你的助力。</p>
    </div>
    <div className="grid gap-6 sm:grid-cols-[200px_1fr] sm:items-start">
      <figure className="mx-auto w-full max-w-[220px]">
        <div className="overflow-hidden rounded-2xl bg-gradient-to-b from-primary/15 to-accent/5 px-3 pt-3">
          <img src={`${import.meta.env.BASE_URL}images/instructor.jpg?v=2`} alt="AI大學講師 ANDY 小安老師（Andy Cheng）半身照" loading="lazy" decoding="async" className="mx-auto block h-auto w-full max-w-[200px]" />
        </div>
        <figcaption className={`mt-2 text-center text-xs ${MUTED}`}>ANDY 小安老師 · 照片來源：AI大學</figcaption>
      </figure>
      <div data-testid="pc-instructor-videos" className="grid min-w-0 grid-cols-2 gap-3">
        {INTERVIEWS.map(v => <figure key={v.id} className="min-w-0">
          <div className="overflow-hidden rounded-xl bg-[hsl(var(--pc-deep))]">
            <DeferredVimeo videoId={v.id} title={`小安老師採訪：${v.title}（AI大學）`} posterUrl={`${import.meta.env.BASE_URL}images/vimeo-${v.id}.jpg`} aspectRatio="portrait" />
          </div>
          <figcaption className="mt-2 text-xs font-bold leading-snug">{v.title}<span className={`block font-normal ${MUTED}`}>講師採訪 · AI大學</span></figcaption>
        </figure>)}
      </div>
    </div>
    <NarrativeSoloOrg />
  </div>;
}

/** Free webinar information (right column, sticky on desktop). */
export function PhysicalClassesRegisterCard() {
  const rows = [
    { icon: Clock, t: "時間：30 分鐘" },
    { icon: Monitor, t: "方式：線上直播，中文講解" },
    { icon: Bot, t: `主題：認識 ${CFG.toolName}，讓 AI 接手工作` },
  ];
  return <div data-testid="register-card" className="pc-card overflow-hidden">
    <div className="pc-card-head px-4 py-3">
      <h2 className="text-lg font-black leading-tight">報名 AI 超級主理人</h2>
      <div className="mt-2" data-testid="staff-registration-count">
        <p className={`text-xs font-bold leading-normal ${MUTED}`}>
          已有 <strong className="mx-0.5 text-lg font-black tabular-nums text-primary">{STAFF_WEBINAR_CONFIRMED_REGISTRATIONS.toLocaleString("zh-TW")}</strong> 人報名本次體驗課
        </p>
        <div aria-hidden className="mt-1.5 h-1 overflow-hidden rounded-full bg-primary/10">
          <div className="h-full w-full rounded-full bg-gradient-to-r from-primary to-blue-500" />
        </div>
      </div>
    </div>
    <div className="space-y-4 p-5">
      <div className="pc-inset p-4">
        <p className="flex items-center gap-2 text-sm font-black"><Video aria-hidden className="h-4 w-4 text-primary" />30 分鐘，了解你的 AI 員工怎麼開始</p>
        <ul className="mt-3 space-y-2.5">
          {rows.map(r => <li key={r.t} className={`flex gap-2.5 text-[13px] leading-snug ${MUTED}`}><r.icon aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><span>{r.t}</span></li>)}
        </ul>
      </div>
      <div role="note" className="flex gap-2.5 rounded-xl border border-primary/25 bg-primary/5 p-3.5 text-[13px] leading-relaxed">
        <Info aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p className="font-black text-[hsl(var(--pc-deep))]">報名直播即送 {CFG.toolName} 個人助理懶人包！</p>
      </div>
      <StaffWebinarCountdown />
      <div data-testid="staff-webinar-price" className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div>
          <p className={`text-xs font-bold ${MUTED}`}>體驗課費用</p>
          <p className="mt-1 flex items-baseline gap-2">
            <span className="text-sm text-muted-foreground"><span className="sr-only">體驗課原價</span><s>NT$1,500</s></span>
            <span className="text-3xl font-black tracking-tight text-primary"><span className="sr-only">現在免費</span>NT$0</span>
          </p>
        </div>
        <span className="rounded-md bg-primary/10 px-2.5 py-1.5 text-xs font-black text-primary">限時免費</span>
      </div>
      <StaffWebinarButton testId="card-register" label="報名免費體驗課" className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-primary to-cyan-500 px-4 py-3 font-black text-white shadow-lg shadow-primary/20 transition hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" />
      <p className={`flex items-center gap-1.5 text-[11px] ${MUTED}`}><ShieldCheck aria-hidden className="h-3.5 w-3.5 text-primary" />不保證收入或獲利；AI 員工執行，關鍵決定由你審核。</p>
    </div>
  </div>;
}
