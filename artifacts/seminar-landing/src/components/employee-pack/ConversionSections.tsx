import { PACK, PLANS, type PlanKey } from "@/config/aiEmployeePack";
import { BuyLink, SectionHead, priceLabel } from "./parts";

export const ADV_UPDATE_NOTE = "持續更新，更新後的版本也會同步寄給已購買進階版的買家";

const CARDS: { plan: PlanKey; tag: string; title: string; items: string[]; meta: string }[] = [
  { plan: "basic", tag: "初階版", title: "先把社群經營交出去", meta: "17 個技能・7 個流程",
    items: ["GrokBot 版 PDF＋技能檔", "寫社群貼文草稿", "做貼文配圖（先報價）", "核准後排程發文", "留言與私訊回覆草稿"] },
  { plan: "advanced", tag: "進階版", title: "社群之外，再處理更多商業工作", meta: "44 個技能・13 個流程",
    items: ["一個價格，GrokBot＋Claude Code 兩版都帶走", "兩種平台版本皆附 PDF＋ZIP，免另購", "包含初階版全部內容", "開發客戶：名單與開發信草稿", "影片：大綱、分鏡到成片", "電商詳情頁與廣告策略"] },
];

/** 兩張方案卡：放在詳細比較表上方。 */
export function PlanCards() {
  return (
    <ul className="ep-plans" data-testid="list-plan-cards">
      {CARDS.map(c => (
        <li key={c.plan} className={`ep-plan ep-plan-${c.plan}`} data-reveal data-testid={`card-plan-${c.plan}`}>
          <div className="ep-plan-top">
            <span className="ep-plan-tag">{c.tag}</span>
            {c.plan === "advanced" && <span className="ep-plan-upd" data-testid="badge-advanced-updates">持續更新</span>}
          </div>
          <h3>{c.title}</h3>
          <p className="ep-plan-price"><span data-testid={`text-plan-price-${c.plan}`}>{priceLabel(c.plan)}</span><small>一次買斷</small></p>
          <p className="ep-plan-meta">{c.meta}</p>
          <ul className="ep-plan-list">{c.items.map(i => <li key={i}>{i}</li>)}</ul>
          {c.plan === "advanced" && <p className="ep-plan-note" data-testid="text-advanced-update-policy">{ADV_UPDATE_NOTE}。</p>}
          <BuyLink plan={c.plan} position="plan-card" variant={c.plan === "advanced" ? "primary" : "ghost"}>買{PLANS[c.plan].name} {priceLabel(c.plan)}</BuyLink>
        </li>
      ))}
    </ul>
  );
}

/** 早期交付說明：買了會拿到什麼、去哪裡拿。 */
export function EarlyDelivery() {
  const items: [string, string][] = [
    ["圖文教學 PDF", "一步一頁，照著做"],
    ["技能檔＋提示詞", "交給 AI 讀，你不用打開"],
    ["會員「我的下載」", "付款後登入就能下載"],
  ];
  return (
    <section id="delivery" className="ep-delivery" aria-labelledby="delivery-h" data-testid="section-delivery">
      <div className="ep-wrap ep-delivery-in">
        <h2 id="delivery-h">付款後，你會拿到</h2>
        <ol>{items.map(([t, d], i) => <li key={t} data-testid={`text-delivery-${i + 1}`}><b>{t}</b><span>{d}</span></li>)}</ol>
      </div>
    </section>
  );
}

/** 介紹影片：PACK.introVideoUrl 為空時整段不顯示。 */
export function IntroVideo({ embedded = false }: { embedded?: boolean } = {}) {
  const url = PACK.introVideoUrl;
  if (!url) return null;
  if (embedded) return (
    <div id="intro-video" className="ep-hero-video" data-testid="section-intro-video">
      <video className="ep-video" src={url} controls playsInline preload="metadata" aria-label="AI 員工包介紹影片" data-testid="video-intro">
        你的瀏覽器不支援影片播放。
      </video>
    </div>
  );
  return (
    <section id="intro-video" className="ep-sec ep-video-sec" data-testid="section-intro-video">
      <div className="ep-wrap ep-narrow">
        <SectionHead kicker="介紹影片" title="先看看這套員工包怎麼運作" />
        <video className="ep-video" src={url} controls playsInline preload="metadata" aria-label="AI 員工包介紹影片" data-testid="video-intro">
          你的瀏覽器不支援影片播放。
        </video>
      </div>
    </section>
  );
}
