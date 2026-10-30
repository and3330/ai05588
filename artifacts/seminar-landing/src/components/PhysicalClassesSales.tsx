// Sales page for /physical-classes (introduction only; no dates/prices —
// cohort data stays backend-driven on /physical-classes/register).
// Left column uses the same clean bordered-card language as Home (AI創業家).
import type { MouseEvent, ReactNode } from "react";
import { Link } from "wouter";
import { ArrowRight, ArrowDown, Check, Bot, Video, Clock, PlayCircle, Briefcase, FileText, Package, Target, Users, ShieldCheck, AlertTriangle, HelpCircle, Laptop, Globe, Sparkles, UserCheck, ChevronDown, Info, Monitor, Flame, CalendarDays } from "lucide-react";
import { registerHref } from "./PhysicalClassesStory";
import { StudentShowcaseSection } from "./StudentShowcaseSection";
import { formatCommunityCount } from "../lib/communityStats";
import { DeferredVimeo } from "./DeferredVimeo";
import { StaffWebinarButton } from "./StaffWebinarButton";
import { NarrativeConfirm, NarrativeDifference, NarrativeSoloOrg, NarrativeValue, NarrativeTransition, NarrativeSales } from "./PhysicalClassesNarrative";
import "./physical-classes.css";

const MUTED = "text-[hsl(240_10%_32%)]";
const CARD = "rounded-2xl border-2 border-border bg-card";

function Pill({ icon: Icon, children }: { icon: typeof Bot; children: ReactNode }) {
  return <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-[11px] font-bold text-primary sm:text-xs">
    <Icon aria-hidden className="h-3.5 w-3.5" />{children}
  </div>;
}

function IconTile({ icon: Icon }: { icon: typeof Bot }) {
  return <div aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-accent shadow-lg shadow-primary/30">
    <Icon className="h-5 w-5 text-white" />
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
  { icon: Bot, k: "工具", v: "GORKBOT" },
  { icon: Video, k: "授課", v: "Zoom 中文直播" },
  { icon: Clock, k: "時間", v: "台北 09:30–16:30" },
  { icon: PlayCircle, k: "回放", v: "學員後台影音" },
];

export function PhysicalClassesHero() {
  return <header className="px-5 pt-6 lg:px-0 lg:pt-10"><div>
    <div className="pc-rise pc-panel-head min-w-0">
      <Pill icon={Sparkles}>AI大學 直播實作課 · GORKBOT</Pill>
      <h1 className="mt-3 text-[2rem] font-black leading-[1.15] sm:text-4xl md:text-5xl">
        AI 超級主理人<span className="block mt-2 text-[0.65em] bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-transparent">｜打造你的第一支 AI 數位軍團</span>
      </h1>
      <p className="mt-3 text-lg font-black leading-snug sm:text-xl">一人指揮 AI 大軍，從埋頭苦幹到帶隊開賺！</p>
      <p className={`mt-3 text-sm leading-relaxed sm:text-base ${MUTED}`}>網站做好了，事情還是全靠自己？用 GORKBOT 建立有職務、有工作說明書的 AI 員工，由你指揮、由你把關。</p>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Link href={registerHref()} data-testid="hero-register" className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 font-black text-primary-foreground transition hover:-translate-y-0.5">
          查看梯次並報名 <ArrowRight aria-hidden className="h-4 w-4" />
        </Link>
        <a href="#outcomes" onClick={e => jumpTo(e, "outcomes")} className="inline-flex items-center gap-1.5 px-2 py-3 text-sm font-bold text-primary">一天帶走什麼 <ArrowDown aria-hidden className="h-4 w-4" /></a>
      </div>
    </div>
    <dl className="pc-info mt-5 grid gap-x-6 sm:grid-cols-2">
      {FACTS.map(f => <div key={f.k} className="flex min-w-0 items-center gap-2.5 py-2 text-sm">
        <f.icon aria-hidden className="h-4 w-4 shrink-0 text-primary" />
        <dt className={`font-bold ${MUTED}`}>{f.k}：</dt>
        <dd className="font-black">{f.v}</dd>
      </div>)}
    </dl>
  </div></header>;
}

const SHIFT = [
  ["客人半夜留言，隔天才回", "AI 客服先回覆，再交給你確認"],
  ["貼文想到才發，一斷兩週", "AI 編輯依排程產草稿，你審核發佈"],
  ["訂單、名單、報表手動整理", "AI 助理彙整，你只看重點"],
];

const OUTCOMES = [
  { icon: Briefcase, t: "了解商業模式", d: "看懂賣什麼、賣給誰、哪一段最卡，才知道該請哪種員工。" },
  { icon: FileText, t: "設定自己員工的工作說明書", d: "寫下職責、產出、語氣，以及哪些事一定交給你審核。" },
  { icon: Package, t: "帶走一套完全可行的員工架設內容", d: "直播中產出你自己的 GORKBOT 職務與流程設定，課後照著架設。" },
  { icon: Target, t: "完成 30 天到 90 天短期目標", d: "課堂訂出 30–90 天目標與每週計畫，課後由你帶著 AI 員工執行。" },
];

const ROLES = [
  { r: "客服專員", job: "回覆常見問題、整理詢問", you: "報價、退款、例外" },
  { r: "內容編輯", job: "依品牌語氣產出草稿", you: "審稿、決定發佈" },
  { r: "行銷企劃", job: "拆出活動企劃與素材清單", you: "選方向、控預算" },
  { r: "營運助理", job: "彙整名單、訂單與週報", you: "看重點、做決定" },
];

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
  { q: "課程會串接哪些平台或工具？", a: "頁面角色與流程為直播示範配置，不保證支援特定平台整合。課程以 GORKBOT 員工的角色、工作說明書、任務與目標設定為主。" },
  { q: "在哪裡上課？使用什麼語言？", a: "以中文授課，上課形式（實體課或 Zoom 直播課）依各梯次標示為準，報名時請選擇適合你的梯次。" },
  { q: "上課時間是幾點？老師會陪著做嗎？", a: "台北時間 09:30 至 16:30，老師全天線上陪跑。" },
  { q: "如果沒有跟到即時直播，還能學習嗎？", a: "可以。直播後會轉成學員後台影音課程，可隨時回看。" },
  { q: "我還沒有網站可以來嗎？", a: "本課以你已經做好的網站為材料，不從零建站。建議先完成 1.0 線上課。" },
  { q: "我買過線上課，有優惠嗎？", a: "有。在報名頁登入後，系統確認資格並套用學員優惠價，金額以伺服器確認為準。" },
];

export function PhysicalClassesStory() {
  return <div className="space-y-12 px-5 pb-6 pt-10 sm:space-y-14 lg:px-0">
    <NarrativeConfirm />
    <NarrativeDifference />

    <section id="shift" className="pc-panel" aria-labelledby="shift-h">
      <SectionHead id="shift-h" pill="從自己做，到帶團隊" icon={Users} title="你不缺工具，缺的是替你上班的團隊" sub="先讓 AI 員工接手明確、重複的工作。" />
      <div className="grid gap-3">
        {SHIFT.map(([b, a]) => <div key={b} className={`${CARD} grid gap-2 p-4 sm:grid-cols-[1fr_auto_1fr] sm:items-center sm:gap-4 sm:p-5`}>
          <p className={`text-sm ${MUTED}`}><span className="sr-only">現在：</span>{b}</p>
          <ArrowRight aria-hidden className="hidden h-4 w-4 text-primary sm:block" />
          <p className="flex items-start gap-2 text-sm font-bold"><Check aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><span><span className="sr-only">之後：</span>{a}</span></p>
        </div>)}
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className={`${CARD} p-5`}>
          <p className={`text-xs font-bold ${MUTED}`}>STEP 1.0 · 線上課</p>
          <h3 className="mt-1 text-base font-black">完整系統與網站建置</h3>
          <p className={`mt-1 text-sm ${MUTED}`}>成果：一個屬於你的網站。</p>
        </div>
        <div className="rounded-2xl border-2 border-primary/40 bg-primary/5 p-5">
          <p className="text-xs font-bold text-primary">NEXT · 本頁直播課</p>
          <h3 className="mt-1 text-base font-black">用 GORKBOT 組一支 AI 員工團隊</h3>
          <p className={`mt-1 text-sm ${MUTED}`}>讓網站變成一間有人上班的公司。</p>
        </div>
      </div>
    </section>

    <section id="outcomes" className="pc-panel" aria-labelledby="out-h">
      <SectionHead id="out-h" pill="一日實作 · 4 個具體成果" icon={Target} title="帶著四樣東西下課" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {OUTCOMES.map(o => <div key={o.t} className={`${CARD} p-5 transition hover:-translate-y-1 hover:border-primary/50 sm:p-6`}>
          <IconTile icon={o.icon} />
          <h3 className="mt-3 text-base font-black leading-snug sm:text-lg">{o.t}</h3>
          <p className={`mt-1.5 text-sm leading-relaxed ${MUTED}`}>{o.d}</p>
        </div>)}
      </div>
    </section>

    <section id="team" className="pc-panel" aria-labelledby="team-h">
      <SectionHead id="team-h" pill="直播示範 · GORKBOT 員工" icon={Bot} title="每位員工有職責，也有交給你審的那一步" sub="角色為直播中的示範配置，實際配置依你的網站設計；不代表保證支援特定平台整合。" />
      <div className="mb-3 flex items-center gap-2 rounded-2xl border-2 border-primary/40 bg-primary/5 p-4">
        <UserCheck aria-hidden className="h-5 w-5 text-primary" /><p className="text-sm font-black">你（老闆）：決策與審核</p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {ROLES.map(r => <li key={r.r} className={`${CARD} p-5`}>
          <h3 className="text-base font-black">{r.r}</h3>
          <p className={`mt-2 text-sm ${MUTED}`}>負責：{r.job}</p>
          <p className="mt-1 flex items-center gap-1.5 text-sm font-bold"><ShieldCheck aria-hidden className="h-4 w-4 text-primary" />你審：{r.you}</p>
        </li>)}
      </ul>
      <div data-testid="founder-results" className={`${CARD} mt-6 p-5 sm:p-6`}>
        <Pill icon={Sparkles}>前導課程 · AI創業家學員成果</Pill>
        <p className={`mt-3 text-sm leading-relaxed ${MUTED}`}>以下為 AI創業家（VibeCoding 線上課）學員公開的網站作品，並非「AI 超級主理人」的課程成果。</p>
        <p data-testid="community-count" className="mt-3 text-sm font-bold">
          AI創業家學習社群：已有 <span className="text-primary">{formatCommunityCount()}</span> 人加入學習
          <span className={`block text-xs font-normal ${MUTED}`}>與首頁相同的展示人數，非即時統計、非付費學員數</span>
        </p>
        <div className="-mx-5 sm:-mx-6 [&_section]:!py-6">
          <StudentShowcaseSection className="bg-transparent py-6" headingId="founder-results-title" title="AI創業家學員成果" label="學員作品集" description="來自 AI創業家學員的真實公開作品，點擊卡片前往作品網站。" />
        </div>
      </div>
    </section>

    <InstructorMedia />
    <NarrativeValue />

    <section id="day" className="pc-panel" aria-labelledby="day-h">
      <SectionHead id="day-h" pill="課程流程" icon={Clock} title="09:30–16:30 一天實作" sub="台北時間，Zoom 中文直播，老師全天陪跑。直播後轉為學員後台影音，可回看。" />
      <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {DAY.map((d, i) => <li key={d.t} className={`${CARD} p-4`}>
          <p className="text-xs font-bold text-primary">第 {i + 1} 段</p>
          <h3 className="mt-1 text-sm font-black">{d.t}</h3>
          <p className={`mt-1 text-xs leading-relaxed ${MUTED}`}>{d.d}</p>
        </li>)}
      </ol>
    </section>

    <section id="prereq" className="pc-panel" aria-labelledby="prereq-h">
      <SectionHead id="prereq-h" pill="報名前請確認" icon={Check} title="準備好這些就能上課" />
      <ul className="grid gap-3 sm:grid-cols-3">
        {[
          { icon: Globe, t: "已經做好的網站", d: "以你的網站為材料，不從零建站。" },
          { icon: Laptop, t: "電腦", d: "能使用 Zoom 並登入網站後台。" },
          { icon: Video, t: "穩定網路", d: "留好 09:30–16:30 實作時間。" },
        ].map(p => <li key={p.t} className={`${CARD} p-5`}>
          <p.icon aria-hidden className="h-5 w-5 text-primary" />
          <h3 className="mt-2 text-base font-black">{p.t}</h3>
          <p className={`mt-1 text-sm ${MUTED}`}>{p.d}</p>
        </li>)}
      </ul>
      <div className="mt-4 flex gap-3 rounded-2xl border-2 border-amber-500/40 bg-amber-50 p-5">
        <AlertTriangle aria-hidden className="h-5 w-5 shrink-0 text-amber-600" />
        <div className="text-sm leading-relaxed">
          <p className="font-black">本課不保證收入或獲利，也不是完全無人看管的自動化。</p>
          <p className={`mt-1 ${MUTED}`}>AI 員工執行工作，方向、品質與關鍵決定由你審核。報名頁可能同時列出實體課或其他課程，請確認梯次標示為直播課。</p>
        </div>
      </div>
    </section>

    <NarrativeTransition />
    <NarrativeSales />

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

    <section aria-labelledby="final-h" className="rounded-2xl border-2 border-primary/40 bg-primary/5 p-6 sm:p-8">
      <h2 id="final-h" className="text-xl font-black leading-snug sm:text-2xl">一人指揮 AI 大軍，<span className="text-primary">從埋頭苦幹到帶隊開賺！</span></h2>
      <p className={`mt-2 text-sm ${MUTED}`}>下一頁查看開放梯次、名額與價格，請確認選擇直播課。</p>
      <Link href={registerHref()} data-testid="final-register" className="mt-5 inline-flex w-fit items-center gap-2 rounded-full bg-primary px-7 py-3 font-black text-primary-foreground transition hover:-translate-y-0.5">前往報名頁 <ArrowRight aria-hidden className="h-4 w-4" /></Link>
      <p className={`mt-6 text-xs ${MUTED}`}>© AI大學｜AI University</p>
    </section>
  </div>;
}

/** In-page anchor jump that honours prefers-reduced-motion (global CSS sets html smooth). */
function jumpTo(e: MouseEvent<HTMLAnchorElement>, id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  e.preventDefault();
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: reduce ? "instant" : "smooth", block: "start" });
  history.replaceState(history.state, "", `${location.pathname}${location.search}#${id}`);
}

/** Mobile-only course and student actions. */
export function PhysicalClassesFloatingNav() {
  return <nav aria-label="課程與學員入口" data-testid="floating-nav" className="fixed inset-x-0 bottom-0 z-50 lg:hidden border-t border-border bg-background/95 backdrop-blur shadow-[0_-4px_24px_rgba(0,0,0,0.1)]">
    <div className="mx-auto grid max-w-xl grid-cols-2 gap-3 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <StaffWebinarButton testId="floating-register" label="參加限時免費講座" className="flex items-center justify-center gap-1 rounded-xl bg-primary px-2 py-3.5 text-sm font-bold text-primary-foreground hover:opacity-90" />
      <a href="/student-portal/login" className="flex items-center justify-center rounded-xl border-2 border-blue-500/50 bg-card px-3 py-3.5 text-sm font-bold text-foreground hover:bg-blue-500/10">登入學員系統</a>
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
  return <section id="instructor" className="pc-panel" aria-labelledby="ins-h">
    <SectionHead id="ins-h" pill="授課講師 · AI大學" icon={UserCheck} title="ANDY 小安老師｜我自己就是一人公司" sub="以下照片、採訪影片與媒體報導來自 AI大學｜AI University 講師介紹，非本課程宣傳片或學員成果。" />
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
  </section>;
}

/** Registration info (right column, sticky on desktop). Only verified course facts; dates/prices/seats live on the next page. */
export function PhysicalClassesRegisterCard() {
  const rows = [
    { icon: Bot, t: "工具：GORKBOT AI 員工" },
    { icon: CalendarDays, t: "日期：依報名頁開放梯次" },
    { icon: Clock, t: "時間：台北 09:30–16:30，老師全天線上陪跑" },
    { icon: Monitor, t: "上課方式：Zoom 中文直播（不用到現場）" },
    { icon: PlayCircle, t: "回放：轉為學員後台錄播，付款成功起觀看一年" },
    { icon: Package, t: "加購：每月直播課 NT$3,600 一年，不自動續約" },
    { icon: Globe, t: "條件：已經做好的網站、電腦與穩定網路" },
  ];
  return <div data-testid="register-card" className="pc-card overflow-hidden">
    <div className="pc-card-head p-5">
      <Pill icon={Sparkles}>付費直播實作課</Pill>
      <h2 className="mt-3 text-2xl font-black leading-tight">AI 超級主理人</h2>
      <p className={`mt-1 text-sm ${MUTED}`}>打造你的第一支 AI 數位軍團｜一人指揮 AI 大軍，從埋頭苦幹到帶隊開賺！</p>
      <p data-testid="card-community" className="mt-3 flex items-center gap-1.5 text-sm font-black"><Flame aria-hidden className="h-4 w-4 text-orange-600" />AI創業家社群已有 {formatCommunityCount()} 人加入學習</p>
      <p className={`text-[11px] ${MUTED}`}>前導課社群展示人數，非本課付費學員數</p>
    </div>
    <div className="space-y-4 p-5">
      <div className="pc-inset p-4">
        <p className="flex items-center gap-2 text-sm font-black"><Video aria-hidden className="h-4 w-4 text-primary" />一日直播，帶走你的 AI 員工設定</p>
        <ul className="mt-3 space-y-2.5">
          {rows.map(r => <li key={r.t} className={`flex gap-2.5 text-[13px] leading-snug ${MUTED}`}><r.icon aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><span>{r.t}</span></li>)}
        </ul>
      </div>
      <div role="note" className="flex gap-2.5 rounded-xl border border-amber-500/40 bg-amber-50 p-3.5 text-[13px] leading-relaxed">
        <Info aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
        <p><span className="font-black text-amber-900">先參加 AI 超級主理人課程說明會。</span><span className={`block ${MUTED}`}>了解課程內容與學習方式，再決定適合你的方案。說明會報名即將開放。</span></p>
      </div>
      <StaffWebinarButton testId="card-register" className="pc-cta flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3.5 font-black text-white transition hover:-translate-y-0.5" />
      <p className={`flex items-center gap-1.5 text-[11px] ${MUTED}`}><ShieldCheck aria-hidden className="h-3.5 w-3.5 text-primary" />不保證收入或獲利；AI 員工執行，關鍵決定由你審核。</p>
    </div>
  </div>;
}
