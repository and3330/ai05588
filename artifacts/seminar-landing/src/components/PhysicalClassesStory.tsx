// Presentational narrative for /physical-classes (introduction only) and the
// compact header for /physical-classes/register. No dates/prices here — all
// cohort data stays backend-driven in PhysicalClassRegister.tsx.
import { Link } from "wouter";

const INK = "text-[hsl(240_20%_12%)]";
const MUTED = "text-[hsl(240_10%_32%)]";
const DARK = "bg-[hsl(240_20%_12%)] text-[hsl(36_40%_96%)]";
const LINE = "border-[hsl(240_20%_12%/0.12)]";

/** Registration route, preserving any incoming query (e.g. ?cohortId=). */
export function registerHref() {
  const q = typeof window !== "undefined" ? window.location.search : "";
  return `/physical-classes/register${q}`;
}

export const SECTIONS = [
  { id: "shift", label: "轉變" },
  { id: "outcomes", label: "四個成果" },
  { id: "team", label: "AI 員工" },
  { id: "day", label: "課程流程" },
  { id: "prereq", label: "報名條件" },
  { id: "faq", label: "常見問題" },
];

function Eyebrow({ children, light }: { children: React.ReactNode; light?: boolean }) {
  return <p className={`font-mono text-xs uppercase tracking-[0.22em] ${light ? "text-primary-foreground/70" : "text-primary"}`}>{children}</p>;
}

export function PhysicalClassesHero() {
  return <header className={`relative overflow-hidden border-b ${LINE}`}>
    <div aria-hidden className="pointer-events-none absolute -right-40 -top-40 h-[32rem] w-[32rem] rounded-full bg-primary/15 blur-3xl" />
    <div className="relative mx-auto max-w-6xl px-5 pb-16 pt-8 md:pb-24 md:pt-12">
      <nav aria-label="網站" className="flex items-center justify-between gap-4">
        <a href="/" className="text-sm font-bold tracking-wide text-primary hover:underline">AI大學｜AI University</a>
        <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[hsl(240_10%_40%)]">Live Class · GORKBOT</span>
      </nav>
      <div className="mt-12 grid gap-12 md:mt-16 md:grid-cols-[1.35fr_1fr] md:items-center">
        <div>
          <Eyebrow>Zoom 中文直播 · 一日陪跑實作 · GORKBOT</Eyebrow>
          <h1 className={`mt-5 text-[2.3rem] font-black leading-[1.1] md:text-[4.1rem] ${INK}`}>
            <span className="text-primary">AI員工印鈔機</span>
          </h1>
          <p className={`mt-5 text-xl font-black md:text-2xl ${INK}`}>一人指揮 AI 大軍，從埋頭苦幹到帶隊開賺！</p>
          <p className={`mt-5 max-w-xl text-base leading-relaxed md:text-lg ${MUTED}`}>
            網站已經蓋好，但每一則詢問、每一篇貼文、每一筆訂單還是你自己處理？這堂課用 GORKBOT 帶你建立真正獨立工作的 AI 員工：
            每位員工有自己的職務、工作說明書、任務與目標，由你指揮、由你把關。
          </p>
          <dl className={`mt-6 grid gap-3 rounded-2xl border ${LINE} bg-white/60 p-4 text-sm sm:grid-cols-2`}>
            <div><dt className={MUTED}>上課時間（台北時間）</dt><dd className="mt-1 font-bold">09:30–16:30，老師線上全天陪跑</dd></div>
            <div><dt className={MUTED}>授課方式</dt><dd className="mt-1 font-bold">Zoom 線上直播・中文教學</dd></div>
            <div className="sm:col-span-2"><dt className={MUTED}>錯過直播也能學</dt><dd className="mt-1 leading-relaxed">直播課程後續會轉成學員後台的影音課程，沒跟到即時直播，也能回到後台學習。</dd></div>
          </dl>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href={registerHref()} className="rounded-2xl bg-primary px-6 py-3.5 font-black text-primary-foreground transition hover:-translate-y-0.5">立即報名</Link>
            <a href="#outcomes" className={`rounded-2xl border-2 border-[hsl(240_20%_12%)] px-6 py-3.5 font-bold ${INK}`}>一天帶走什麼</a>
          </div>
        </div>
        <figure aria-label="組織示意" className={`rounded-3xl p-6 md:p-7 ${DARK}`}>
          <p className="font-mono text-xs uppercase tracking-[0.2em] opacity-60">org chart · GORKBOT team</p>
          <div className="mt-5 rounded-2xl border border-white/20 p-4 text-center">
            <p className="text-xs opacity-60">決策與審核</p>
            <p className="text-lg font-black">你（老闆）</p>
          </div>
          <div aria-hidden className="mx-auto h-6 w-px bg-white/30" />
          <ul className="grid grid-cols-2 gap-2 text-sm">
            {["客服專員", "內容編輯", "行銷企劃", "營運助理"].map(r => <li key={r} className="rounded-xl bg-white/[0.07] px-3 py-3 text-center">
              <span className="block font-mono text-[10px] uppercase tracking-widest text-primary">GORKBOT</span>
              <span className="font-bold">{r}</span>
            </li>)}
          </ul>
          <figcaption className="mt-5 border-t border-white/15 pt-4 text-xs leading-relaxed opacity-75">角色為直播示範範例，實際配置依你的商業模式設計。</figcaption>
        </figure>
      </div>
    </div>
  </header>;
}

const BEFORE = ["客人半夜留言，隔天才回", "貼文想到才發，一斷就是兩週", "訂單、名單、報表全靠手動整理", "想請人，但薪水與教育成本壓不下來"];
const AFTER = ["AI 客服先依你寫好的工作說明書回覆，再交給你確認", "AI 內容編輯依排程產出草稿，你審核後發佈", "AI 營運助理彙整資料，你只看重點", "先用 AI 員工跑通流程，再決定哪裡要請真人"];

const OUTCOMES = [
  { n: "01", t: "了解商業模式", d: "把你的網站拆開：賣什麼、賣給誰、錢從哪裡進來、哪一段最卡。先看懂生意，才知道該請哪種員工。" },
  { n: "02", t: "設定自己員工的工作說明書", d: "像真的在招人一樣，為每個 AI 員工寫下職責、輸入、產出、語氣、禁區，以及哪些事一定要交給你審核。" },
  { n: "03", t: "帶走一套完全可行的員工架設內容", d: "直播中產出的 GORKBOT 員工職務設定、任務與流程文件都是你自己的版本，課後可以直接照著架設，不是抄一份通用範本。" },
  { n: "04", t: "完成 30 天到 90 天短期目標", d: "課程中訂出 30–90 天的目標與每週推進計畫；目標本身是在課後的日子裡，由你帶著 AI 員工逐步執行完成。" },
];

const ROLES = [
  { r: "GORKBOT 客服專員", job: "回答常見問題、整理詢問、把需要判斷的案件轉給你", you: "確認報價、退款與例外情況" },
  { r: "GORKBOT 內容編輯", job: "依品牌語氣產出文章、貼文與電子報草稿", you: "審稿、決定發佈與否" },
  { r: "GORKBOT 行銷企劃", job: "依 30–90 天目標拆出活動企劃與素材清單", you: "選方向、控預算" },
  { r: "GORKBOT 營運助理", job: "彙整名單、訂單與週報，標出異常", you: "看重點、做決定" },
];

const FLOW = [
  { t: "訪客在網站留言詢問", who: "觸發" },
  { t: "AI 客服依工作說明書回覆常見問題", who: "AI" },
  { t: "超出規則的問題標記並轉交", who: "AI" },
  { t: "你檢查、補充、拍板", who: "你" },
  { t: "AI 營運助理把結果寫進週報", who: "AI" },
];

const DAY = [
  { h: "第 1 段", t: "商業模式拆解", d: "用你自己的網站當教材，畫出營收路徑與瓶頸。" },
  { h: "第 2 段", t: "組織設計", d: "決定第一批要上線的 AI 員工與彼此的交接方式。" },
  { h: "第 3 段", t: "寫工作說明書", d: "逐一完成職責、規則、產出格式與審核點。" },
  { h: "第 4 段", t: "架設與試跑", d: "把員工設定實際放進你的流程，直播中跟著試跑、修正。" },
  { h: "第 5 段", t: "30–90 天計畫", d: "訂下 30–90 天短期目標與每週節奏，帶著行動清單下課。" },
];

const FAQ = [
  { q: "上完一日實作課，30–90 天目標就完成了嗎？", a: "不是。課堂上完成的是目標設定與執行計畫，以及可以照著做的員工架設內容；目標是在接下來的 30 到 90 天，由你帶著 AI 員工實際推進完成。" },
  { q: "AI 員工可以完全不用管、自動幫我賺錢嗎？", a: "不行，我們也不做這種承諾。AI 員工能接手大量重複工作，但方向、品質與最後決定仍需要你審核，成效也取決於你的生意與執行。" },
  { q: "課程會串接哪些平台或工具？", a: "頁面上的角色與流程是示範範例，不代表保證支援特定平台的整合。課程以 GORKBOT 員工的角色、工作說明書、任務與目標設定為主，不額外承諾其他工具整合。" },
  { q: "在哪裡上課？使用什麼語言？", a: "本課透過 Zoom 線上直播，以中文授課，不需要到現場。請準備好電腦與穩定網路，跟著老師在線上實作。" },
  { q: "上課時間是幾點？老師會陪著做嗎？", a: "上課時段為台北時間早上 09:30 至下午 16:30。老師會在線上陪跑，帶你用一整天集中完成課程實作內容。" },
  { q: "如果沒有跟到即時直播，還能學習嗎？", a: "可以。直播課程後續都會轉成學員後台的影音課程；沒跟到即時直播，或想再次複習，都可以到後台學習。" },
  { q: "我還沒有網站可以來嗎？", a: "這堂課以你已經做好的網站為材料，課程中不從零建站。若還沒有網站，建議先完成 1.0 線上課。" },
  { q: "我買過線上課，有優惠嗎？", a: "有。在報名頁登入後，系統會確認你是否為同課程學員並套用學員優惠價，金額以伺服器確認為準。" },
];

export function PhysicalClassesStory() {
  return <div className={INK}>
    {/* Shift: before / after */}
    <section id="shift" aria-labelledby="shift-h" className="scroll-mt-6 mx-auto max-w-6xl px-5 py-16 md:py-24">
      <Eyebrow>從自己做，到帶團隊</Eyebrow>
      <h2 id="shift-h" className="mt-3 max-w-3xl text-3xl font-black leading-tight md:text-5xl">你不缺工具，<br />你缺的是一支替你上班的團隊。</h2>
      <p className={`mt-5 max-w-2xl leading-relaxed ${MUTED}`}>大多數網站主卡在同一個地方：網站在，但所有事情都還壓在自己身上。請真人員工成本高、教育時間長；而 AI 員工可以先從明確、重複的工作開始接手。</p>
      <div className="mt-10 grid gap-4 md:grid-cols-2">
        <article className={`rounded-3xl border ${LINE} bg-[hsl(36_50%_99%)] p-6 md:p-8`}>
          <p className="font-mono text-sm font-bold text-[hsl(240_10%_40%)]">現在 · 什麼都自己來</p>
          <ul className="mt-5 space-y-3">{BEFORE.map(b => <li key={b} className={`flex gap-3 text-sm leading-relaxed ${MUTED}`}><span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[hsl(240_10%_55%)]" />{b}</li>)}</ul>
        </article>
        <article className="rounded-3xl bg-primary p-6 text-primary-foreground md:p-8">
          <p className="font-mono text-sm font-bold opacity-90">之後 · AI 員工做，你把關</p>
          <ul className="mt-5 space-y-3">{AFTER.map(b => <li key={b} className="flex gap-3 text-sm leading-relaxed"><span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary-foreground" />{b}</li>)}</ul>
        </article>
      </div>
      <div className="mt-14 grid gap-4 md:grid-cols-[1fr_1.25fr]">
        <article className={`rounded-3xl border ${LINE} p-6 md:p-8`}>
          <p className="font-mono text-sm font-bold">1.0 · 線上課</p>
          <h3 className="mt-2 text-xl font-black">完整系統與網站建置</h3>
          <p className={`mt-3 text-sm leading-relaxed ${MUTED}`}>錄播課程依自己進度學習，問題透過社群提問。學完的成果：一個屬於你的網站。</p>
        </article>
        <article className={`rounded-3xl p-6 md:p-8 ${DARK}`}>
          <p className="font-mono text-sm font-bold text-primary">AI員工印鈔機 · 直播課（本頁）</p>
          <h3 className="mt-2 text-2xl font-black">用 GORKBOT 組一支獨立上工的 AI 員工團隊</h3>
          <p className="mt-3 text-sm leading-relaxed opacity-80">準備好網站、電腦與網路，在 Zoom 跟著老師中文直播實作，把網站從「一個頁面」變成「一間有人上班的公司」。老師線上陪跑，不用一個人摸索。</p>
        </article>
      </div>
    </section>

    {/* Outcomes */}
    <section id="outcomes" aria-labelledby="out-h" className={`scroll-mt-6 ${DARK}`}>
      <div className="mx-auto max-w-6xl px-5 py-16 md:py-24">
        <p className="font-mono text-xs uppercase tracking-[0.22em] text-primary">一日實作 · 四個具體成果</p>
        <h2 id="out-h" className="mt-3 max-w-3xl text-3xl font-black leading-tight md:text-5xl">不是聽完一堆概念，<br />是帶著四樣東西下課。</h2>
        <ol className="mt-12 grid gap-px overflow-hidden rounded-3xl bg-white/15 md:grid-cols-2">
          {OUTCOMES.map(o => <li key={o.n} className="bg-[hsl(240_20%_12%)] p-6 md:p-9">
            <span className="font-mono text-5xl font-black text-primary">{o.n}</span>
            <h3 className="mt-4 text-xl font-black md:text-2xl">{o.t}</h3>
            <p className="mt-3 text-sm leading-relaxed opacity-75">{o.d}</p>
          </li>)}
        </ol>
      </div>
    </section>

    {/* Team roles + workflow */}
    <section id="team" aria-labelledby="team-h" className="scroll-mt-6 mx-auto max-w-6xl px-5 py-16 md:py-24">
      <Eyebrow>示範範例 · 你的第一批 GORKBOT 員工</Eyebrow>
      <h2 id="team-h" className="mt-3 max-w-3xl text-3xl font-black leading-tight md:text-5xl">每個員工都有職責，<br />也都有要交給你的那一步。</h2>
      <p className={`mt-4 max-w-2xl text-sm ${MUTED}`}>以下為直播示範用的 GORKBOT 員工角色與流程範例；每位員工能獨立執行被交辦的任務，但仍由你審核關鍵決定，不代表保證支援特定平台整合；實際配置依你的網站與商業模式設計。</p>
      <div className={`mt-10 overflow-hidden rounded-3xl border ${LINE}`}>
        {ROLES.map((r, i) => <div key={r.r} className={`grid gap-2 p-5 md:grid-cols-[200px_1fr_1fr] md:gap-6 md:p-6 ${i ? `border-t ${LINE}` : ""} bg-[hsl(36_50%_99%)]`}>
          <p className="font-black">{r.r}</p>
          <p className={`text-sm ${MUTED}`}><span className="mr-2 font-mono text-[10px] uppercase tracking-widest text-primary">做</span>{r.job}</p>
          <p className="text-sm"><span className="mr-2 font-mono text-[10px] uppercase tracking-widest text-[hsl(240_10%_40%)]">你審</span>{r.you}</p>
        </div>)}
      </div>
      <h3 className="mt-14 text-xl font-black md:text-2xl">一個流程範例：網站詢問</h3>
      <ol className="mt-6 grid gap-3 md:grid-cols-5">
        {FLOW.map((f, i) => <li key={f.t} className={`rounded-2xl p-4 ${f.who === "你" ? "bg-primary text-primary-foreground" : f.who === "AI" ? DARK : `border ${LINE}`}`}>
          <p className="font-mono text-[11px] uppercase tracking-widest opacity-70">{String(i + 1).padStart(2, "0")} · {f.who}</p>
          <p className="mt-2 text-sm font-bold leading-snug">{f.t}</p>
        </li>)}
      </ol>
    </section>

    {/* Day timeline */}
    <section id="day" aria-labelledby="day-h" className={`scroll-mt-6 border-y ${LINE} bg-[hsl(36_50%_99%)]`}>
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 md:grid-cols-[1fr_1.4fr] md:py-24">
        <div>
          <Eyebrow>課程流程</Eyebrow>
          <h2 id="day-h" className="mt-3 text-3xl font-black leading-tight md:text-4xl">先想清楚公司怎麼跑，再讓員工上工。</h2>
          <p className={`mt-4 text-sm leading-relaxed ${MUTED}`}>台北時間 09:30–16:30，透過 Zoom 由老師以中文線上陪跑。留一整天專注實作，在自己的電腦上完成網站與 AI 員工的課程內容；各段順序與時間分配依直播進度調整。</p>
          <p className={`mt-4 text-sm leading-relaxed ${MUTED}`}>直播結束後，課程會轉成學員後台的影音課程。錯過即時直播，或實作時想再看一次，都能回到後台接續學習。</p>
        </div>
        <ol className="relative space-y-6 border-l-2 border-primary/40 pl-6">
          {DAY.map(d => <li key={d.t} className="relative">
            <span aria-hidden className="absolute -left-[31px] top-1.5 h-3 w-3 rounded-full bg-primary" />
            <p className="font-mono text-xs text-primary">{d.h}</p>
            <p className="text-lg font-black">{d.t}</p>
            <p className={`text-sm ${MUTED}`}>{d.d}</p>
          </li>)}
        </ol>
      </div>
    </section>

    {/* Prereq + oversight */}
    <section id="prereq" aria-labelledby="prereq-h" className="scroll-mt-6 mx-auto max-w-6xl px-5 py-16 md:py-24">
      <Eyebrow>報名前請確認</Eyebrow>
      <h2 id="prereq-h" className="mt-3 text-3xl font-black md:text-4xl">準備網站、電腦與網路，帶著要當老闆的心態。</h2>
      <ul className="mt-10 grid gap-8 md:grid-cols-3">
        <li><p className="font-mono text-xs text-primary">必備</p><p className="mt-1 text-lg font-black">一個已經做好的網站</p><p className={`mt-1 text-sm ${MUTED}`}>課程以你自己的網站為材料，課程中不從零建站。</p></li>
        <li><p className="font-mono text-xs text-primary">必備</p><p className="mt-1 text-lg font-black">電腦＋穩定網路</p><p className={`mt-1 text-sm ${MUTED}`}>請準備能使用 Zoom 並登入你網站後台的電腦，確保網路穩定，留好 09:30–16:30 的實作時間。</p></li>
        <li><p className="font-mono text-xs text-primary">說明</p><p className="mt-1 text-lg font-black">報名頁只報名本課程</p><p className={`mt-1 text-sm ${MUTED}`}>不含線上課程購買。已購線上課的學員登入後由系統確認優惠資格。</p></li>
      </ul>
      <p className="mt-10 rounded-2xl border-l-4 border-primary bg-[hsl(36_50%_99%)] p-5 text-sm leading-relaxed">
        說清楚：課名叫「印鈔機」，但這堂課不保證收入或獲利，也不是「完全無人看管」的自動化。AI 員工會越來越能自己完成工作，但方向、品質與最後決定，始終需要你來把關。
      </p>
      <p className={`mt-4 text-xs ${MUTED}`}>本頁內容說明適用於「AI員工印鈔機」直播課。報名頁同時提供「AI 影音實戰」梯次，其內容請以梯次資訊與備註為準。</p>
    </section>

    {/* FAQ */}
    <section id="faq" aria-labelledby="faq-h" className={`scroll-mt-6 border-t ${LINE}`}>
      <div className="mx-auto max-w-3xl px-5 py-16 md:py-24">
        <Eyebrow>常見問題</Eyebrow>
        <h2 id="faq-h" className="mt-3 text-3xl font-black md:text-4xl">報名前，先把話說清楚。</h2>
        <div className="mt-8 space-y-3">
          {FAQ.map(f => <details key={f.q} className={`group rounded-2xl border ${LINE} bg-[hsl(36_50%_99%)] p-5`}>
            <summary className="cursor-pointer list-none font-bold marker:hidden">{f.q}</summary>
            <p className={`mt-3 text-sm leading-relaxed ${MUTED}`}>{f.a}</p>
          </details>)}
        </div>
      </div>
    </section>

    {/* Final CTA */}
    <section aria-labelledby="final-h" className="mx-auto max-w-6xl px-5 pb-10">
      <div className="rounded-[2rem] bg-primary p-8 text-primary-foreground md:p-14">
        <h2 id="final-h" className="max-w-2xl text-3xl font-black leading-tight md:text-5xl">一人指揮 AI 大軍，<br />從埋頭苦幹到帶隊開賺！</h2>
        <p className="mt-4 max-w-xl text-sm opacity-90 md:text-base">下一頁可查看開放梯次、剩餘名額與價格，並完成報名。</p>
        <Link href={registerHref()} className="mt-8 inline-block rounded-2xl bg-[hsl(36_40%_96%)] px-7 py-4 font-black text-[hsl(240_20%_12%)] transition hover:-translate-y-0.5">前往報名頁</Link>
      </div>
    </section>
  </div>;
}

/** Persistent bottom navigation: section anchors + primary register CTA. */
export function PhysicalClassesFloatingNav() {
  return <nav aria-label="頁面導覽" className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 md:px-6">
    <div className={`mx-auto flex max-w-4xl items-center gap-2 rounded-2xl p-2 shadow-[0_18px_40px_-18px_hsl(240_30%_10%/0.6)] ${DARK}`}>
      <ul className="flex min-w-0 flex-1 gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {SECTIONS.map(s => <li key={s.id} className="shrink-0">
          <a href={`#${s.id}`} className="block rounded-xl px-3 py-2 text-sm font-bold opacity-80 transition hover:bg-white/10 hover:opacity-100">{s.label}</a>
        </li>)}
      </ul>
      <Link href={registerHref()} data-testid="floating-register" className="shrink-0 rounded-xl bg-primary px-4 py-2.5 text-sm font-black text-primary-foreground md:px-6">立即報名</Link>
    </div>
  </nav>;
}

/** Spacer so the fixed nav never covers the end of the page. */
export function FloatingNavSpacer() {
  return <div aria-hidden className="h-[calc(5.5rem+env(safe-area-inset-bottom))]" />;
}

export function RegisterHeader() {
  return <header className={`border-b ${LINE}`}>
    <div className="mx-auto max-w-6xl px-5 pb-10 pt-8 md:pb-14">
      <nav aria-label="網站" className="flex items-center justify-between gap-4">
        <Link href="/physical-classes" className="text-sm font-bold text-primary hover:underline">← 回課程介紹</Link>
        <a href="/" className="text-sm font-bold tracking-wide text-[hsl(240_10%_40%)] hover:underline">AI大學｜AI University</a>
      </nav>
      <p className="mt-10 font-mono text-xs uppercase tracking-[0.22em] text-primary">報名 · 實體課</p>
      <h1 className={`mt-3 text-3xl font-black leading-tight md:text-5xl ${INK}`}>選一場，帶著網站來。</h1>
      <p className={`mt-3 max-w-2xl text-sm leading-relaxed ${MUTED}`}>以下只列出已確認日期、地點與名額的梯次，時間皆為台北時間。原價為一般報名價；學員優惠價需登入後由系統確認同課程學員資格。</p>
    </div>
  </header>;
}
