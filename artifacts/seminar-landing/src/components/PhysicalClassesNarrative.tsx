// Six-stage sales narrative for /physical-classes (確認→差異→信任→價值→銷售過渡→銷售).
// All figures come from lib/physicalClassesSalesConfig.ts; unset items are omitted entirely.
import type { ReactNode } from "react";
import { PhysicalClassesMarketingVideos } from "./PhysicalClassesMarketingVideos";
import { Link } from "wouter";
import { ArrowRight, Check, X, MessageSquare, UserPlus, Bot, Newspaper, Sun, Moon, ShieldCheck, Gift, Clock, PlayCircle, Quote, Compass, ExternalLink } from "lucide-react";
import { registerHref } from "./PhysicalClassesStory";
import { mediaItems } from "../lib/mediaCoverage";
import { useCohorts, isBookable, twd } from "../lib/cohorts";
import { PHYSICAL_CLASSES_SALES_CONFIG as CFG, STAFF_PACKAGE_INCLUDES } from "../lib/physicalClassesSalesConfig";

const MUTED = "text-[hsl(240_10%_32%)]";
const CARD = "rounded-2xl border-2 border-border bg-card";

function Head({ id, step, title, sub }: { id: string; step: string; title: ReactNode; sub?: string }) {
  return <div className="pc-panel-head mb-5 sm:mb-6">
    <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-primary">{step}</p>
    <h2 id={id} className="mt-2 text-2xl font-black leading-tight sm:text-3xl">{title}</h2>
    {sub && <p className={`mt-2 text-sm leading-relaxed sm:text-base ${MUTED}`}>{sub}</p>}
  </div>;
}

/** 01 確認 — 你不是不努力 */
export function NarrativeConfirm() {
  const pains = ["留言、私訊、客服信，全部自己回", "貼文、報表、名單，想到才做", "每天忙到晚上，真正該想的決定還沒開始"];
  return <><PhysicalClassesMarketingVideos /><section id="confirm" className="pc-panel" aria-labelledby="confirm-h">
    <Head id="confirm-h" step="01 · 先確認你的處境" title={<>你不是不努力，<span className="text-primary">你只是一直一個人在扛。</span></>} />
    <ul className="grid gap-2">
      {pains.map(p => <li key={p} className={`${CARD} flex items-start gap-3 p-4 text-sm font-bold`}><span aria-hidden className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />{p}</li>)}
    </ul>
    <p className={`mt-4 text-sm leading-relaxed ${MUTED}`}>網站做好了，生意開始動了，工作量卻全部回到你一個人身上。問題不在你，在於沒有人替你分工。</p>
  </section></>;
}

const COMPARE = [
  { icon: MessageSquare, t: "自己跟 ChatGPT 聊天", d: "每次重講需求、無法交接", good: false },
  { icon: UserPlus, t: "請真人員工", d: "成本高、招募訓練久", good: false },
  { icon: Bot, t: "建一支有工作說明書的 AI 團隊", d: "有職責、有規則、你只審核", good: true },
];

/** 02 差異 — 三種做法比較（質化） */
export function NarrativeDifference() {
  return <section id="difference" className="pc-panel" aria-labelledby="diff-h">
    <Head id="diff-h" step="02 · 差別在哪裡" title="同樣想找人幫忙，三種做法差很多" />
    <div className="grid gap-3 md:grid-cols-3">
      {COMPARE.map(c => <div key={c.t} data-testid={`compare-${c.good ? "ai-team" : c.t}`} className={c.good ? "rounded-2xl border-2 border-primary/50 bg-primary/5 p-5" : `${CARD} p-5`}>
        <c.icon aria-hidden className={`h-5 w-5 ${c.good ? "text-primary" : MUTED}`} />
        <h3 className="mt-3 text-base font-black leading-snug">{c.t}</h3>
        <p className={`mt-2 flex items-start gap-1.5 text-sm ${c.good ? "font-bold" : MUTED}`}>
          {c.good ? <Check aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> : <X aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />}{c.d}
        </p>
      </div>)}
    </div>
  </section>;
}

/** 03 信任 — 小安老師自己的一人公司（插入講師區塊內） */
export function NarrativeSoloOrg() {
  const flow = [
    "每天早上收到一份趨勢重點摘要",
    "各品牌社群數據自動存進資料表",
    "客服信件整理成「待你決定」的清單",
    "所有對外發送與付款，都由他本人確認後才執行",
  ];
  return <div data-testid="solo-org" className="mt-6">
    <p className="text-sm leading-relaxed">小安老師同時經營多個品牌，背後沒有一整排員工，而是一個用 {CFG.toolName} 建起來的 AI 組織：</p>
    <ol className="mt-3 grid gap-2 sm:grid-cols-2">
      {flow.map((f, i) => <li key={f} className={`${CARD} flex items-start gap-3 p-4 text-sm`}>
        <span className="font-mono text-xs font-black text-primary">{String(i + 1).padStart(2, "0")}</span><span className="font-bold">{f}</span>
      </li>)}
    </ol>
    <p className={`mt-3 text-sm ${MUTED}`}>課堂上教的，就是他每天自己在用的這套做法。</p>
    <div className="mt-6">
      <p className="flex items-center gap-1.5 text-sm font-black"><Newspaper aria-hidden className="h-4 w-4 text-primary" />媒體報導</p>
      <ul className="mt-3 grid gap-3 sm:grid-cols-3">
        {mediaItems.map(m => <li key={m.name}><a href={m.url} target="_blank" rel="noopener noreferrer" data-testid={`link-media-${m.name}`} className={`${CARD} block overflow-hidden transition hover:-translate-y-0.5 hover:border-primary/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary`}>
          <img src={m.image} alt={`${m.name}報導截圖`} loading="lazy" decoding="async" className="aspect-[16/10] w-full object-cover" />
          <span className="block p-3"><span className="flex items-center gap-1 text-xs font-black text-primary">{m.name}<ExternalLink aria-hidden className="h-3 w-3" /></span><span className="mt-1 block text-xs leading-snug">{m.title}</span></span>
        </a></li>)}
      </ul>
    </div>
  </div>;
}

/** 04 價值 — 方案包含項目 + 可設定參考價值 */
export function NarrativeValue() {
  const amounts = CFG.valueItemAmountsTwd;
  return <section id="value" className="pc-panel" aria-labelledby="value-h">
    <Head id="value-h" step="04 · 你會得到什麼" title="每個方案都包含" />
    <ul className={`${CARD} divide-y-2 divide-border`}>
      {STAFF_PACKAGE_INCLUDES.map((t, i) => <li key={t} className="flex items-start gap-3 p-4 text-sm">
        <Check aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <span className="flex-1 leading-relaxed">{t}</span>
        {amounts[i] != null && <span data-testid={`value-amount-${i}`} className={`shrink-0 font-mono text-xs ${MUTED}`}>參考價值 {twd(amounts[i]!)}</span>}
      </li>)}
    </ul>
    {(CFG.totalValueTwd != null || CFG.offerPriceTwd != null) && <div className="mt-4 flex flex-wrap items-baseline gap-x-6 gap-y-2 rounded-2xl border-2 border-primary/40 bg-primary/5 p-5">
      {CFG.totalValueTwd != null && <p className="text-sm">總參考價值 <b data-testid="value-total" className={CFG.offerPriceTwd != null ? "line-through opacity-70" : ""}>{twd(CFG.totalValueTwd)}</b></p>}
      {CFG.offerPriceTwd != null && <p className="text-sm">本課方案 <b data-testid="value-offer" className="text-2xl font-black text-primary">{twd(CFG.offerPriceTwd)}</b></p>}
      <p className={`w-full text-xs ${MUTED}`}>實際應付金額以報名頁伺服器確認為準。</p>
    </div>}
  </section>;
}

/** 05 銷售過渡 — 適合／不適合 + 未來對照 */
export function NarrativeTransition() {
  const fit = ["已經有網站或產品在賣", "每天被重複的雜事吃掉時間", "想把時間留給真正的決定"];
  const notFit = ["想要完全不用看管、自動進帳的系統", "還沒有網站或產品（建議先上 1.0 線上課）"];
  return <section id="fit" className="pc-panel" aria-labelledby="fit-h">
    <Head id="fit-h" step="05 · 這堂課適合你嗎" title="先看清楚，再決定要不要報名" />
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="rounded-2xl border-2 border-primary/40 bg-primary/5 p-5">
        <h3 className="text-base font-black">適合你，如果</h3>
        <ul className="mt-3 space-y-2">{fit.map(f => <li key={f} className="flex items-start gap-2 text-sm font-bold"><Check aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-primary" />{f}</li>)}</ul>
      </div>
      <div className={`${CARD} p-5`}>
        <h3 className="text-base font-black">暫時不適合，如果</h3>
        <ul className="mt-3 space-y-2">{notFit.map(f => <li key={f} className={`flex items-start gap-2 text-sm ${MUTED}`}><X aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />{f}</li>)}</ul>
      </div>
    </div>
    <div className="mt-6 grid gap-3 sm:grid-cols-2">
      <div className={`${CARD} p-5`}>
        <p className={`flex items-center gap-1.5 text-xs font-bold ${MUTED}`}><Moon aria-hidden className="h-4 w-4" />繼續一個人做</p>
        <p className="mt-2 text-sm leading-relaxed">留言、貼文、報表全靠自己，永遠在追進度，追完一輪又是下一輪。</p>
      </div>
      <div className="rounded-2xl border-2 border-primary/40 bg-primary/5 p-5">
        <p className="flex items-center gap-1.5 text-xs font-bold text-primary"><Sun aria-hidden className="h-4 w-4" />有一支 AI 團隊之後</p>
        <p className="mt-2 text-sm leading-relaxed">早上打開手機，客服回覆草稿、內容草稿、本週重點摘要已經排好，<b>等你核准</b>。</p>
      </div>
    </div>
  </section>;
}

function RemainingSeats({ cohortId }: { cohortId: number }) {
  const { cohorts, loading } = useCohorts("ai-staff-gorkbot", "", "pc-sales");
  const c = cohorts.find(x => x.id === cohortId);
  if (loading || !c || !isBookable(c)) return null;
  return <p data-testid="text-remaining-seats" className="text-sm font-bold">{c.name}：剩 <span className="text-primary">{c.remainingSeats}</span> 位</p>;
}

/** 06 銷售 — 示範、見證、保證、早鳥與 CTA（皆依設定顯示） */
export function NarrativeSales() {
  const hasDemo = !!CFG.demoVideoUrl || !!CFG.demoScreenshotUrl;
  const guarantee = CFG.guaranteeText?.trim();
  const deadline = CFG.earlyDeadlineIso && Date.parse(CFG.earlyDeadlineIso) > Date.now() ? new Date(CFG.earlyDeadlineIso).toLocaleString("zh-TW", { timeZone: "Asia/Taipei", hour12: false, month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }) : null;
  const hasUrgency = !!deadline || CFG.earlyPriceTwd != null || CFG.limitedSeats != null || CFG.remainingSeatsCohortId != null;
  return <>
    {hasDemo && <section id="demo" className="pc-panel" aria-labelledby="demo-h">
      <Head id="demo-h" step="實際畫面" title="看小安老師的 AI 組織一天怎麼運作" />
      <div className="grid gap-4">
        {CFG.demoVideoUrl && <div className="aspect-video overflow-hidden rounded-2xl bg-[hsl(var(--pc-deep))]">
          <iframe src={CFG.demoVideoUrl} title="小安老師的 AI 組織一天運作畫面" allow="autoplay; fullscreen; picture-in-picture" allowFullScreen loading="lazy" className="h-full w-full" data-testid="iframe-demo-video" />
        </div>}
        {CFG.demoScreenshotUrl && <img src={CFG.demoScreenshotUrl} alt={CFG.demoScreenshotAlt || "小安老師的 AI 組織運作畫面"} loading="lazy" decoding="async" className={`${CARD} w-full`} data-testid="img-demo-screenshot" />}
      </div>
    </section>}

    {CFG.testimonials.length > 0 && <section id="testimonials" className="pc-panel" aria-labelledby="tst-h">
      <Head id="tst-h" step="學員回饋" title="上過課的人怎麼說" />
      <ul className="grid gap-3 sm:grid-cols-2">
        {CFG.testimonials.map((t, i) => <li key={i} className={`${CARD} p-5`} data-testid={`testimonial-${i}`}>
          <Quote aria-hidden className="h-5 w-5 text-primary" />
          <p className="mt-2 text-sm leading-relaxed">{t.quote}</p>
          <p className="mt-3 text-xs font-black">{t.name}{t.role && <span className={`font-normal ${MUTED}`}> · {t.role}</span>}</p>
        </li>)}
      </ul>
    </section>}

    {guarantee && <section id="guarantee" className="pc-panel" aria-labelledby="g-h">
      <div className="flex gap-3 rounded-2xl border-2 border-primary/40 bg-primary/5 p-5">
        <ShieldCheck aria-hidden className="h-6 w-6 shrink-0 text-primary" />
        <div><h2 id="g-h" className="text-base font-black">退費與保障</h2><p className={`mt-1 whitespace-pre-line text-sm leading-relaxed ${MUTED}`}>{guarantee}</p></div>
      </div>
    </section>}

    <section id="decide" className="pc-panel" aria-labelledby="decide-h">
      <Head id="decide-h" step="06 · 做決定" title="把你一個人扛的事，交給一支會交接的團隊" sub="一天直播，帶走你自己的 AI 員工工作說明書與 30–90 天計畫。" />
      {hasUrgency && <div className={`${CARD} mb-4 space-y-1.5 p-5`} data-testid="urgency">
        {deadline && <p className="flex items-center gap-1.5 text-sm font-bold"><Clock aria-hidden className="h-4 w-4 text-primary" />早鳥截止：{deadline}（台北時間）</p>}
        {CFG.earlyPriceTwd != null && <p className="flex items-center gap-1.5 text-sm font-bold"><Gift aria-hidden className="h-4 w-4 text-primary" />早鳥價 {twd(CFG.earlyPriceTwd)}</p>}
        {CFG.limitedSeats != null && <p className="text-sm font-bold">本梯限額 {CFG.limitedSeats} 位</p>}
        {CFG.remainingSeatsCohortId != null && <RemainingSeats cohortId={CFG.remainingSeatsCohortId} />}
      </div>}
      <div className="flex flex-wrap items-center gap-3">
        <Link href={registerHref()} data-testid="decide-register" className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 font-black text-primary-foreground transition hover:-translate-y-0.5">查看梯次並報名 <ArrowRight aria-hidden className="h-4 w-4" /></Link>
        <a href="#day" className="inline-flex items-center gap-1.5 px-2 py-3 text-sm font-bold text-primary"><PlayCircle aria-hidden className="h-4 w-4" />先看一天流程</a>
        <a href="/" className={`inline-flex items-center gap-1.5 px-2 py-3 text-sm font-bold ${MUTED}`}><Compass aria-hidden className="h-4 w-4" />還沒有網站？先看 1.0 線上課</a>
      </div>
    </section>
  </>;
}
