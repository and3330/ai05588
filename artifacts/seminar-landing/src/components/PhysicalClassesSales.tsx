// Editorial sales page for /physical-classes (introduction only; no dates/prices —
// cohort data stays backend-driven on /physical-classes/register).
import type { MouseEvent } from "react";
import { Link } from "wouter";
import { ArrowRight, ArrowDown, Check } from "lucide-react";
import { registerHref, SECTIONS } from "./PhysicalClassesStory";
import { PhysicalClassesBanner } from "./PhysicalClassesBanner";
import "./physical-classes.css";

const MUTED = "text-[hsl(240_10%_32%)]";
const LINE = "border-[hsl(240_20%_12%/0.14)]";

function Kicker({ n, children, light }: { n: string; children: React.ReactNode; light?: boolean }) {
  return <p className={`flex items-center gap-3 text-sm font-bold ${light ? "text-[hsl(36_40%_96%/0.75)]" : "text-primary"}`}>
    <span className="font-mono text-xs tracking-widest">{n}</span>
    <span aria-hidden className={`h-px w-8 ${light ? "bg-[hsl(36_40%_96%/0.5)]" : "bg-primary"}`} />
    {children}
  </p>;
}

const FACTS = [
  { k: "工具", v: "GORKBOT", d: "建立能獨立上工的 AI 員工" },
  { k: "授課", v: "Zoom 中文直播", d: "線上實作，不用到現場" },
  { k: "時間", v: "09:30–16:30", d: "台北時間，老師全天陪跑" },
  { k: "回放", v: "學員後台影音", d: "直播後轉為後台課程" },
];

export function PhysicalClassesHero() {
  return <header>
    <PhysicalClassesBanner />
    <div className="mx-auto max-w-6xl px-5">
      <nav aria-label="網站" className={`flex items-center justify-between gap-4 border-b ${LINE} py-4`}>
        <a href="/" className="text-sm font-black tracking-wide text-primary hover:underline">AI大學｜AI University</a>
        <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[hsl(240_10%_40%)]">Live Class · GORKBOT</span>
      </nav>
      <div className="grid gap-10 pb-12 pt-10 md:grid-cols-[1.5fr_1fr] md:gap-14 md:pb-16 md:pt-16">
        <div className="pc-rise min-w-0">
          <p className="text-sm font-bold text-primary">AI大學 直播實作課</p>
          <h1 className="mt-4 text-[3.1rem] font-black leading-[0.98] tracking-tight text-[hsl(240_20%_12%)] sm:text-[4.2rem] lg:text-[6rem]">
            AI員工<br /><span className="text-primary">印鈔機</span>
          </h1>
          <p className="mt-6 max-w-xl text-xl font-black leading-snug md:text-[1.75rem]">一人指揮 AI 大軍，從埋頭苦幹到帶隊開賺！</p>
          <p className={`mt-5 max-w-xl text-base leading-relaxed md:text-lg ${MUTED}`}>
            網站已經蓋好，但每一則詢問、每一篇貼文、每一筆訂單還是你自己處理？這堂課用 GORKBOT 帶你建立真正獨立工作的 AI 員工：
            每位員工有自己的職務、工作說明書、任務與目標，由你指揮、由你把關。
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link href={registerHref()} data-testid="hero-register" className="inline-flex items-center gap-2 rounded-full bg-primary px-7 py-4 font-black text-primary-foreground transition hover:-translate-y-0.5">
              查看梯次並報名 <ArrowRight aria-hidden className="h-4 w-4" />
            </Link>
            <a href="#outcomes" onClick={e => jumpTo(e, "outcomes")} className="inline-flex items-center gap-2 px-3 py-4 font-bold underline decoration-primary decoration-2 underline-offset-8">一天帶走什麼 <ArrowDown aria-hidden className="h-4 w-4" /></a>
          </div>
        </div>
        {/* Roster: the org you will run, set as a typed staff list rather than a card */}
        <aside aria-label="組織示意（直播示範範例）" className="pc-rise pc-rise-2 min-w-0 self-end">
          <div className="border-l-4 border-primary pl-5">
            <p className="text-xs font-bold text-[hsl(240_10%_40%)]">決策與審核</p>
            <p className="text-3xl font-black">你<span className="ml-2 text-base font-bold text-[hsl(240_10%_40%)]">老闆／指揮官</span></p>
          </div>
          <ol className={`mt-6 border-t-2 border-[hsl(240_20%_12%)]`}>
            {["客服專員", "內容編輯", "行銷企劃", "營運助理"].map((r, i) => <li key={r} className={`flex items-baseline justify-between gap-3 border-b ${LINE} py-3`}>
              <span className="font-mono text-xs text-[hsl(240_10%_45%)]">0{i + 1}</span>
              <span className="flex-1 text-lg font-black">{r}</span>
              <span className="font-mono text-[10px] uppercase tracking-widest text-primary">GORKBOT</span>
            </li>)}
          </ol>
          <p className={`mt-3 text-xs leading-relaxed ${MUTED}`}>角色為直播示範範例，實際配置依你的商業模式設計。</p>
        </aside>
      </div>
    </div>
    <dl className={`border-y ${LINE} bg-[hsl(36_50%_99%)]`}>
      <div className="mx-auto grid max-w-6xl grid-cols-2 md:grid-cols-4">
        {FACTS.map((f, i) => <div key={f.k} className={`min-w-0 px-5 py-5 ${i % 2 ? `border-l ${LINE}` : ""} ${i > 1 ? `border-t ${LINE} md:border-t-0` : ""} ${i === 2 ? `md:border-l` : ""}`}>
          <dt className="font-mono text-[11px] uppercase tracking-widest text-[hsl(240_10%_45%)]">{f.k}</dt>
          <dd className="mt-1 text-base font-black md:text-lg">{f.v}</dd>
          <dd className={`text-xs ${MUTED}`}>{f.d}</dd>
        </div>)}
      </div>
    </dl>
  </header>;
}

const SHIFT = [
  ["客人半夜留言，隔天才回", "AI 客服先依你寫好的工作說明書回覆，再交給你確認"],
  ["貼文想到才發，一斷就是兩週", "AI 內容編輯依排程產出草稿，你審核後發佈"],
  ["訂單、名單、報表全靠手動整理", "AI 營運助理彙整資料，你只看重點"],
  ["想請人，但薪水與教育成本壓不下來", "先用 AI 員工跑通流程，再決定哪裡要請真人"],
];

const OUTCOMES = [
  { n: "01", t: "了解商業模式", d: "把你的網站拆開：賣什麼、賣給誰、錢從哪裡進來、哪一段最卡。先看懂生意，才知道該請哪種員工。" },
  { n: "02", t: "設定自己員工的工作說明書", d: "像真的在招人一樣，為每個 AI 員工寫下職責、輸入、產出、語氣、禁區，以及哪些事一定要交給你審核。" },
  { n: "03", t: "帶走一套完全可行的員工架設內容", d: "直播中產出的 GORKBOT 員工職務設定、任務與流程文件都是你自己的版本，課後可以直接照著架設，不是抄一份通用範本。" },
  { n: "04", t: "完成 30 天到 90 天短期目標", d: "課程中訂出 30–90 天的目標與每週推進計畫；目標本身是在課後的日子裡，由你帶著 AI 員工逐步執行完成。" },
];

const ROLES = [
  { r: "客服專員", job: "回答常見問題、整理詢問、把需要判斷的案件轉給你", you: "確認報價、退款與例外情況" },
  { r: "內容編輯", job: "依品牌語氣產出文章、貼文與電子報草稿", you: "審稿、決定發佈與否" },
  { r: "行銷企劃", job: "依 30–90 天目標拆出活動企劃與素材清單", you: "選方向、控預算" },
  { r: "營運助理", job: "彙整名單、訂單與週報，標出異常", you: "看重點、做決定" },
];

const FLOW = [
  { t: "訪客在網站留言詢問", who: "觸發" },
  { t: "AI 客服依工作說明書回覆常見問題", who: "AI" },
  { t: "超出規則的問題標記並轉交", who: "AI" },
  { t: "你檢查、補充、拍板", who: "你" },
  { t: "AI 營運助理把結果寫進週報", who: "AI" },
];

const DAY = [
  { t: "商業模式拆解", d: "用你自己的網站當教材，畫出營收路徑與瓶頸。" },
  { t: "組織設計", d: "決定第一批要上線的 AI 員工與彼此的交接方式。" },
  { t: "寫工作說明書", d: "逐一完成職責、規則、產出格式與審核點。" },
  { t: "架設與試跑", d: "把員工設定實際放進你的流程，直播中跟著試跑、修正。" },
  { t: "30–90 天計畫", d: "訂下 30–90 天短期目標與每週節奏，帶著行動清單下課。" },
];

const FAQ = [
  { q: "上完一日實作課，30–90 天目標就完成了嗎？", a: "不是。課堂上完成的是目標設定與執行計畫，以及可以照著做的員工架設內容；目標是在接下來的 30 到 90 天，由你帶著 AI 員工實際推進完成。" },
  { q: "AI 員工可以完全不用管、自動幫我賺錢嗎？", a: "不行，我們也不做這種承諾。AI 員工能接手大量重複工作，但方向、品質與最後決定仍需要你審核，成效也取決於你的生意與執行。" },
  { q: "課程會串接哪些平台或工具？", a: "頁面上的角色與流程是示範範例，不代表保證支援特定平台的整合。課程以 GORKBOT 員工的角色、工作說明書、任務與目標設定為主，不額外承諾其他工具整合。" },
  { q: "在哪裡上課？使用什麼語言？", a: "本頁介紹的 AI員工印鈔機直播課透過 Zoom，以中文授課，不需要到現場。請準備好電腦與穩定網路。報名頁也可能列出實體課或其他課程，請選擇標示直播課的對應梯次，並確認平台與日期；實體課須依該梯次地點到場。" },
  { q: "上課時間是幾點？老師會陪著做嗎？", a: "上課時段為台北時間早上 09:30 至下午 16:30。老師會在線上陪跑，帶你用一整天集中完成課程實作內容。" },
  { q: "如果沒有跟到即時直播，還能學習嗎？", a: "可以。直播課程後續都會轉成學員後台的影音課程；沒跟到即時直播，或想再次複習，都可以到後台學習。" },
  { q: "我還沒有網站可以來嗎？", a: "這堂課以你已經做好的網站為材料，課程中不從零建站。若還沒有網站，建議先完成 1.0 線上課。" },
  { q: "我買過線上課，有優惠嗎？", a: "有。在報名頁登入後，系統會確認你是否為同課程學員並套用學員優惠價，金額以伺服器確認為準。" },
];

export function PhysicalClassesStory() {
  return <div>
    {/* 01 Shift — a two-column ledger, row against row */}
    <section id="shift" aria-labelledby="shift-h" className="scroll-mt-6 mx-auto max-w-6xl px-5 py-16 md:py-24">
      <Kicker n="01">從自己做，到帶團隊</Kicker>
      <h2 id="shift-h" className="mt-5 max-w-4xl text-[2rem] font-black leading-[1.15] md:text-[3.4rem]">你不缺工具，<br />你缺的是一支替你上班的團隊。</h2>
      <p className={`mt-5 max-w-2xl leading-relaxed ${MUTED}`}>大多數網站主卡在同一個地方：網站在，但所有事情都還壓在自己身上。請真人員工成本高、教育時間長；而 AI 員工可以先從明確、重複的工作開始接手。</p>
      <table className="mt-12 w-full border-collapse text-left">
        <caption className="sr-only">現在與之後的工作方式對照</caption>
        <thead><tr className="border-b-2 border-[hsl(240_20%_12%)] text-sm">
          <th scope="col" className="w-1/2 pb-3 pr-4 font-bold text-[hsl(240_10%_40%)]">現在・什麼都自己來</th>
          <th scope="col" className="pb-3 pl-4 font-black text-primary">之後・AI 員工做，你把關</th>
        </tr></thead>
        <tbody>{SHIFT.map(([b, a]) => <tr key={b} className={`border-b ${LINE} align-top`}>
          <td className={`py-5 pr-4 text-sm leading-relaxed md:text-base ${MUTED} line-through decoration-[hsl(240_10%_32%/0.35)]`}>{b}</td>
          <td className="py-5 pl-4 text-sm font-bold leading-relaxed md:text-base">{a}</td>
        </tr>)}</tbody>
      </table>
      {/* Course ladder */}
      <div className="mt-16 grid items-stretch gap-0 md:grid-cols-[1fr_auto_1.4fr]">
        <div className={`border ${LINE} p-6 md:p-8`}>
          <p className="font-mono text-xs text-[hsl(240_10%_45%)]">STEP 1.0 · 線上課</p>
          <h3 className="mt-2 text-xl font-black">完整系統與網站建置</h3>
          <p className={`mt-3 text-sm leading-relaxed ${MUTED}`}>錄播課程依自己進度學習，問題透過社群提問。學完的成果：一個屬於你的網站。</p>
        </div>
        <div aria-hidden className="flex items-center justify-center py-2 text-primary md:px-4"><ArrowRight className="h-6 w-6 rotate-90 md:rotate-0" /></div>
        <div className="bg-[hsl(240_20%_12%)] p-6 text-[hsl(36_40%_96%)] md:p-8">
          <p className="font-mono text-xs text-primary">NEXT · 本頁直播課</p>
          <h3 className="mt-2 text-2xl font-black">用 GORKBOT 組一支獨立上工的 AI 員工團隊</h3>
          <p className="mt-3 text-sm leading-relaxed opacity-80">準備好網站、電腦與網路，在 Zoom 跟著老師中文直播實作，把網站從「一個頁面」變成「一間有人上班的公司」。老師線上陪跑，不用一個人摸索。</p>
        </div>
      </div>
    </section>

    {/* 02 Outcomes — full colour field, oversized numerals as a running list */}
    <section id="outcomes" aria-labelledby="out-h" className="scroll-mt-6 bg-primary text-primary-foreground">
      <div className="mx-auto max-w-6xl px-5 py-16 md:py-24">
        <Kicker n="02" light>一日實作 · 四個具體成果</Kicker>
        <h2 id="out-h" className="mt-5 max-w-4xl text-[2rem] font-black leading-[1.15] md:text-[3.4rem]">不是聽完一堆概念，<br />是帶著四樣東西下課。</h2>
        <ol className="mt-12 border-t border-primary-foreground/40">
          {OUTCOMES.map(o => <li key={o.n} className="grid gap-2 border-b border-primary-foreground/40 py-7 md:grid-cols-[9rem_1fr_1.2fr] md:items-baseline md:gap-8 md:py-9">
            <span aria-hidden className="font-mono text-5xl font-black leading-none opacity-50 md:text-7xl">{o.n}</span>
            <h3 className="text-xl font-black leading-snug md:text-2xl"><span className="sr-only">成果 {o.n}：</span>{o.t}</h3>
            <p className="text-sm leading-relaxed opacity-90 md:text-base">{o.d}</p>
          </li>)}
        </ol>
      </div>
    </section>

    {/* 03 Team — org tree + horizontal flow */}
    <section id="team" aria-labelledby="team-h" className="scroll-mt-6 mx-auto max-w-6xl px-5 py-16 md:py-24">
      <div className="grid gap-6 md:grid-cols-[1fr_1fr] md:items-end">
        <div>
          <Kicker n="03">示範範例 · 你的第一批 GORKBOT 員工</Kicker>
          <h2 id="team-h" className="mt-5 text-[2rem] font-black leading-[1.15] md:text-[3rem]">每個員工都有職責，<br />也都有要交給你的那一步。</h2>
        </div>
        <p className={`text-sm leading-relaxed ${MUTED}`}>以下為直播示範用的 GORKBOT 員工角色與流程範例；每位員工能獨立執行被交辦的任務，但仍由你審核關鍵決定，不代表保證支援特定平台整合；實際配置依你的網站與商業模式設計。</p>
      </div>
      <div className="mt-12">
        <div className="mx-auto w-fit rounded-full bg-[hsl(240_20%_12%)] px-6 py-3 text-center text-[hsl(36_40%_96%)]">
          <span className="text-xs opacity-60">決策與審核</span> <span className="ml-2 font-black">你（老闆）</span>
        </div>
        <div aria-hidden className="mx-auto h-8 w-px bg-[hsl(240_20%_12%/0.3)]" />
        <ul className={`grid border-t-2 border-[hsl(240_20%_12%)] sm:grid-cols-2 lg:grid-cols-4`}>
          {ROLES.map((r, i) => <li key={r.r} className={`min-w-0 border-b ${LINE} p-5 lg:border-b-0 ${i ? `lg:border-l` : ""} ${i % 2 ? `sm:border-l` : ""}`}>
            <p className="font-mono text-[10px] uppercase tracking-widest text-primary">GORKBOT</p>
            <h3 className="mt-1 text-xl font-black">{r.r}</h3>
            <p className="mt-4 text-[11px] font-bold text-[hsl(240_10%_45%)]">負責</p>
            <p className="text-sm leading-relaxed">{r.job}</p>
            <p className="mt-3 text-[11px] font-bold text-primary">交給你審</p>
            <p className="text-sm font-bold leading-relaxed">{r.you}</p>
          </li>)}
        </ul>
      </div>
      <h3 className="mt-16 text-xl font-black md:text-2xl">一個流程範例：網站詢問</h3>
      <ol className="mt-6 flex flex-col gap-2 lg:flex-row lg:items-stretch lg:gap-0">
        {FLOW.map((f, i) => <li key={f.t} className="flex min-w-0 flex-1 flex-col lg:flex-row lg:items-center">
          <div className={`flex-1 p-4 ${f.who === "你" ? "bg-primary text-primary-foreground" : f.who === "AI" ? "bg-[hsl(258_40%_92%)]" : `border ${LINE}`}`}>
            <p className="font-mono text-[11px] uppercase tracking-widest opacity-70">{String(i + 1).padStart(2, "0")} · {f.who}</p>
            <p className="mt-2 text-sm font-bold leading-snug">{f.t}</p>
          </div>
          {i < FLOW.length - 1 && <ArrowRight aria-hidden className="mx-auto my-1 h-4 w-4 shrink-0 rotate-90 text-primary lg:mx-1 lg:my-0 lg:rotate-0" />}
        </li>)}
      </ol>
    </section>

    {/* 04 Day — a time ruler from 09:30 to 16:30 */}
    <section id="day" aria-labelledby="day-h" className="scroll-mt-6 bg-[hsl(240_20%_12%)] text-[hsl(36_40%_96%)]">
      <div className="mx-auto max-w-6xl px-5 py-16 md:py-24">
        <Kicker n="04" light>課程流程</Kicker>
        <div className="mt-5 grid gap-6 md:grid-cols-[1.2fr_1fr] md:items-end">
          <h2 id="day-h" className="text-[2rem] font-black leading-[1.15] md:text-[3rem]">先想清楚公司怎麼跑，<br />再讓員工上工。</h2>
          <div className="space-y-3 text-sm leading-relaxed opacity-80">
            <p>台北時間 09:30–16:30，透過 Zoom 由老師以中文線上陪跑。留一整天專注實作，在自己的電腦上完成網站與 AI 員工的課程內容；各段順序與時間分配依直播進度調整。</p>
            <p>直播結束後，課程會轉成學員後台的影音課程。錯過即時直播，或實作時想再看一次，都能回到後台接續學習。</p>
          </div>
        </div>
        <div className="mt-14 flex items-end justify-between font-mono text-2xl font-black md:text-4xl">
          <span>09:30</span><span className="hidden text-sm font-bold opacity-50 md:inline">台北時間 · Zoom 直播 · 老師全天陪跑</span><span className="text-primary">16:30</span>
        </div>
        <ol className="mt-4 grid border-t-2 border-primary lg:grid-cols-5">
          {DAY.map((d, i) => <li key={d.t} className={`relative min-w-0 border-b border-white/15 py-5 lg:border-b-0 lg:pr-5 lg:pt-6 ${i ? "lg:border-l lg:pl-5" : ""}`}>
            <span aria-hidden className="absolute -top-[7px] left-0 hidden h-3 w-3 rounded-full bg-primary lg:block" style={i ? { left: "-6px" } : undefined} />
            <p className="font-mono text-xs text-primary">第 {i + 1} 段</p>
            <p className="mt-1 text-lg font-black">{d.t}</p>
            <p className="mt-1 text-sm leading-relaxed opacity-75">{d.d}</p>
          </li>)}
        </ol>
      </div>
    </section>

    {/* 05 Prereq — checklist on ruled paper + candid disclaimer */}
    <section id="prereq" aria-labelledby="prereq-h" className="scroll-mt-6 mx-auto max-w-6xl px-5 py-16 md:py-24">
      <div className="grid gap-10 md:grid-cols-[1fr_1.3fr]">
        <div>
          <Kicker n="05">報名前請確認</Kicker>
          <h2 id="prereq-h" className="mt-5 text-[2rem] font-black leading-[1.15] md:text-[2.6rem]">準備網站、電腦與網路，帶著要當老闆的心態。</h2>
        </div>
        <ul className={`pc-ruled border-t-2 border-[hsl(240_20%_12%)]`}>
          {[
            { tag: "必備", t: "一個已經做好的網站", d: "課程以你自己的網站為材料，課程中不從零建站。" },
            { tag: "必備", t: "電腦＋穩定網路", d: "請準備能使用 Zoom 並登入你網站後台的電腦，確保網路穩定，留好 09:30–16:30 的實作時間。" },
            { tag: "說明", t: "確認課程與授課方式", d: "報名頁可能同時提供直播與實體梯次，請核對梯次名稱與授課方式。不含線上課程購買；已購線上課的學員登入後確認優惠資格。" },
          ].map(p => <li key={p.t} className={`flex gap-4 border-b ${LINE} py-5`}>
            <span aria-hidden className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-primary text-primary"><Check className="h-3.5 w-3.5" /></span>
            <div className="min-w-0">
              <p className="text-lg font-black"><span className="mr-2 font-mono text-xs font-bold text-primary">{p.tag}</span>{p.t}</p>
              <p className={`mt-1 text-sm leading-relaxed ${MUTED}`}>{p.d}</p>
            </div>
          </li>)}
        </ul>
      </div>
      <blockquote className="mt-14 border-l-4 border-primary pl-5 md:pl-8">
        <p className="text-lg font-black leading-relaxed md:text-2xl">說清楚：課名叫「印鈔機」，但這堂課不保證收入或獲利，也不是「完全無人看管」的自動化。</p>
        <p className={`mt-3 text-sm leading-relaxed md:text-base ${MUTED}`}>AI 員工會越來越能自己完成工作，但方向、品質與最後決定，始終需要你來把關。</p>
      </blockquote>
      <p className={`mt-6 text-xs ${MUTED}`}>本頁 Zoom 與回放說明僅適用於「AI員工印鈔機」直播課，不適用於所有梯次。報名頁可能同時提供實體課與「AI 影音實戰」，請依各梯次標示的授課方式、平台或地點及備註確認。</p>
    </section>

    {/* 06 FAQ — index column + answers */}
    <section id="faq" aria-labelledby="faq-h" className={`scroll-mt-6 border-t ${LINE} bg-[hsl(36_50%_99%)]`}>
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-16 md:grid-cols-[1fr_2fr] md:py-24">
        <div className="md:sticky md:top-8 md:self-start">
          <Kicker n="06">常見問題</Kicker>
          <h2 id="faq-h" className="mt-5 text-[2rem] font-black leading-[1.15] md:text-[2.6rem]">報名前，<br />先把話說清楚。</h2>
        </div>
        <div className="border-t-2 border-[hsl(240_20%_12%)]">
          {FAQ.map(f => <details key={f.q} className={`border-b ${LINE}`}>
            <summary className="flex cursor-pointer list-none items-start justify-between gap-4 py-5 font-bold leading-snug">
              <span>{f.q}</span>
              <span aria-hidden className="pc-plus mt-0.5 text-xl leading-none text-primary">+</span>
            </summary>
            <p className={`pb-5 text-sm leading-relaxed ${MUTED}`}>{f.a}</p>
          </details>)}
        </div>
      </div>
    </section>

    {/* Final CTA — type does the work */}
    <section aria-labelledby="final-h" className="mx-auto max-w-6xl px-5 pb-8 pt-16 md:pt-24">
      <h2 id="final-h" className="text-[2.2rem] font-black leading-[1.1] md:text-[4.4rem]">一人指揮 AI 大軍，<br /><span className="text-primary">從埋頭苦幹到帶隊開賺！</span></h2>
      <div className={`mt-8 flex flex-col gap-5 border-t-2 border-[hsl(240_20%_12%)] pt-6 md:flex-row md:items-center md:justify-between`}>
        <p className={`max-w-xl text-sm md:text-base ${MUTED}`}>下一頁可查看開放梯次、剩餘名額與價格。請確認課程名稱與「直播課／實體課」標示；不是所有梯次都採 Zoom 直播。</p>
        <Link href={registerHref()} data-testid="final-register" className="inline-flex w-fit items-center gap-2 rounded-full bg-primary px-8 py-4 font-black text-primary-foreground transition hover:-translate-y-0.5">前往報名頁 <ArrowRight aria-hidden className="h-4 w-4" /></Link>
      </div>
      <p className="mt-16 text-xs text-[hsl(240_10%_45%)]">© AI大學｜AI University</p>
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

/** Persistent bottom navigation: section anchors + primary register CTA. */
export function PhysicalClassesFloatingNav() {
  return <nav aria-label="頁面導覽" data-testid="floating-nav" className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 md:px-6">
    <div className="mx-auto flex max-w-4xl items-center gap-2 rounded-full bg-[hsl(240_20%_12%)] p-1.5 text-[hsl(36_40%_96%)] shadow-[0_18px_40px_-18px_hsl(240_30%_10%/0.6)]">
      <ul className="flex min-w-0 flex-1 gap-0.5 overflow-x-auto pl-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {SECTIONS.map(s => <li key={s.id} className="shrink-0">
          <a href={`#${s.id}`} onClick={e => jumpTo(e, s.id)} className="block rounded-full px-3 py-2 text-sm font-bold opacity-80 transition hover:bg-white/10 hover:opacity-100">{s.label}</a>
        </li>)}
      </ul>
      <Link href={registerHref()} data-testid="floating-register" className="shrink-0 rounded-full bg-primary px-4 py-2.5 text-sm font-black text-primary-foreground md:px-6">立即報名</Link>
    </div>
  </nav>;
}

/** Spacer so the fixed nav never covers the end of the page. */
export function FloatingNavSpacer() {
  return <div aria-hidden className="h-[calc(5rem+env(safe-area-inset-bottom))]" />;
}
