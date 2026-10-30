// Concise intro for /physical-classes (before #team): videos → pain hook → four themes → workflow examples.
import { ArrowRight, Bot, FileText, UserCheck, Target, ShieldCheck, Info } from "lucide-react";
import { PhysicalClassesMarketingVideos } from "./PhysicalClassesMarketingVideos";
import { PHYSICAL_CLASSES_SALES_CONFIG as CFG } from "../lib/physicalClassesSalesConfig";

const MUTED = "text-[hsl(240_10%_32%)]";
const CARD = "rounded-2xl border-2 border-border bg-card";
const RISE = "transition duration-300 motion-safe:hover:-translate-y-1 motion-reduce:transition-none";

const PAINS = [
  "AI 風潮下，用了一堆 AI 工具，用到昏頭。",
  "自己摸索，實在花太多時間跟費用。",
  "不敢請人？你需要一個有工作說明書的 AI 團隊。",
];

const THEMES = [
  { icon: Bot, t: "AI 員工正式進駐你的企業" },
  { icon: FileText, t: "完整商業工作說明書，按照企業目標前進" },
  { icon: UserCheck, t: "小安老師親自陪你落地 AI 員工工作流" },
  { icon: Target, t: "30–90 天短期目標與每週計畫", d: "課堂訂出目標與每週節奏，課後由你帶著 AI 員工執行、追蹤。" },
];

const FLOWS = [
  { t: "電商 SOP 行銷流", steps: ["商品資料", "生成封面／情境照", "網站圖庫", "商品詳情頁與長圖", "SEO 文章", "廣告圖片與影片", "你確認預算與素材", "串接廣告投放與成效回報"] },
  { t: "官網服務流程", steps: ["官網訂單", "整理客戶名單", "電子報草稿", "你確認發送", "再行銷與社群通知", "客戶追蹤"] },
  { t: "個人助理", steps: ["收據／筆記／待查資料", "記帳分類", "記事整理", "資料蒐集", "待辦與重點摘要", "你確認下一步"] },
  { t: "內容與社群經營", steps: ["品牌目標", "蒐集題材", "企劃腳本", "圖文／影片素材", "你審稿", "排程發布", "互動彙整與下週計畫"] },
];

export function PhysicalClassesIntro() {
  return <>
    <PhysicalClassesMarketingVideos />

    <section id="confirm" className="pc-panel" aria-labelledby="confirm-h">
      <p className="font-mono text-[11px] font-bold tracking-[0.2em] text-primary">先確認你的處境</p>
      <h2 id="confirm-h" className="mt-2 text-2xl font-black leading-tight sm:text-3xl">你遇到了哪些問題？</h2>
      <ol className="mt-5 grid gap-2">
        {PAINS.map((p, i) => <li key={p} data-testid={`pain-${i}`} className={`${CARD} flex items-start gap-3 p-4 text-sm font-bold sm:text-base`}>
          <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 font-mono text-xs font-black text-primary">{i + 1}</span>
          <span className="pt-0.5">{p}</span>
        </li>)}
      </ol>
    </section>

    <section id="themes" className="pc-panel" aria-labelledby="themes-h">
      <h2 id="themes-h" className="text-2xl font-black leading-tight sm:text-3xl">來到這堂課，<span className="text-primary">我們只談這四大主題</span></h2>
      <p className="mt-3 rounded-xl border-l-4 border-primary bg-primary/5 px-4 py-3 text-sm font-bold leading-relaxed sm:text-base">沒有要跟你炫耀 AI 多厲害！<span className="block">學 AI，就是學點對自己有用的事情！</span></p>
      <ul className="mt-5 grid gap-3 sm:grid-cols-2">
        {THEMES.map((th, i) => <li key={th.t} data-testid={`theme-${i}`} className={`${CARD} ${RISE} p-5 hover:border-primary/50`}>
          <div className="flex items-center gap-3">
            <div aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-accent"><th.icon className="h-5 w-5 text-white" /></div>
            <span className="font-mono text-xs font-black text-primary">主題 {i + 1}</span>
          </div>
          <h3 className="mt-3 text-base font-black leading-snug sm:text-lg">{th.t}</h3>
          {th.d && <p className={`mt-1.5 text-sm leading-relaxed ${MUTED}`}>{th.d}</p>}
        </li>)}
      </ul>
    </section>

    <section id="outcomes" className="pc-panel" aria-labelledby="out-h">
      <h2 id="out-h" className="text-2xl font-black leading-tight sm:text-3xl">舉幾個例子，讓工作流真正跑起來</h2>
      <p className={`mt-2 text-sm leading-relaxed sm:text-base ${MUTED}`}>將企業目標、資料與工作規則接給 {CFG.toolName}，讓它接手流程，你掌握決策。</p>
      <ul className="mt-5 grid gap-4">
        {FLOWS.map((f, i) => <li key={f.t} data-testid={`workflow-${i}`} className={`${CARD} ${RISE} p-5 hover:border-primary/50 sm:p-6`}>
          <h3 className="flex items-center gap-2 text-base font-black sm:text-lg">
            <span aria-hidden className="rounded-md bg-primary px-2 py-0.5 font-mono text-xs text-primary-foreground">0{i + 1}</span>{f.t}
          </h3>
          <ol aria-label={`${f.t}步驟`} className="mt-4 flex flex-wrap items-center gap-x-1.5 gap-y-2">
            {f.steps.map((s, j) => {
              const you = s.startsWith("你");
              return <li key={s} className="flex min-w-0 items-center gap-1.5">
                <span className={`rounded-lg px-2.5 py-1.5 text-[13px] font-bold leading-snug break-words ${you ? "border-2 border-primary bg-primary/10 text-primary" : "border border-border bg-[hsl(var(--muted))]"}`}>
                  {you && <ShieldCheck aria-hidden className="mr-1 inline h-3.5 w-3.5 align-[-2px]" />}{s}
                </span>
                {j < f.steps.length - 1 && <ArrowRight aria-hidden className="h-3.5 w-3.5 shrink-0 text-primary/60" />}
              </li>;
            })}
          </ol>
        </li>)}
      </ul>
      <p role="note" className={`mt-4 flex gap-2 rounded-xl border border-amber-500/40 bg-amber-50 p-3.5 text-[13px] leading-relaxed ${MUTED}`}>
        <Info aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
        <span>以上為示範工作流，實際串接依各平台權限與整合而定；對外發送、廣告預算與付款皆需你確認後才執行，不保證成效。</span>
      </p>
    </section>
  </>;
}
