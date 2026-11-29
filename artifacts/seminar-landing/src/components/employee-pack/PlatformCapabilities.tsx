import { Megaphone, BarChart3, Target, MessagesSquare, UserRound, Bot, KeyRound, Globe2, type LucideIcon } from "lucide-react";
import { SectionHead } from "./parts";
import "./platform-capabilities.css";

type Cap = { id: string; icon: LucideIcon; title: string; adv?: boolean; does: string[]; gate: string };

const CAPS: Cap[] = [
  { id: "social", icon: Megaphone, title: "經營社群", does: ["寫貼文草稿", "做配圖", "排好發文時間"], gate: "你核准後才排程發出" },
  { id: "analytics", icon: BarChart3, title: "數據分析", does: ["整理成效數據", "產出週報／月報", "提出調整建議"], gate: "建議僅供判斷，不保證投報率" },
  { id: "ads", icon: Target, title: "投放廣告", adv: true, does: ["寫廣告文案", "規劃預算與策略", "走核准後的投放流程"], gate: "不會自行花錢，預算由你核准" },
  { id: "service", icon: MessagesSquare, title: "自動客服", does: ["收集留言與私訊", "整理常見問題", "擬好回覆草稿"], gate: "依你設定的核准流程才對外送出" },
];

const CHAIN: { icon: LucideIcon; t: string; d: string }[] = [
  { icon: UserRound, t: "你", d: "設定帳號、權限與核准規則" },
  { icon: Bot, t: "AI 員工", d: "員工包提供的技能與工作規則" },
  { icon: KeyRound, t: "你授權的連接工具", d: "第三方服務，需自行申請，費用另計" },
  { icon: Globe2, t: "各平台", d: "社群、訊息、廣告、商店…" },
];

const SOCIAL = ["TikTok", "Instagram", "Facebook", "YouTube", "LinkedIn", "X", "Google Business", "Threads", "Snapchat", "Pinterest"];

const GROUPS: { id: string; title: string; items: string[] }[] = [
  { id: "social", title: "社群", items: SOCIAL },
  { id: "messaging", title: "訊息", items: ["WhatsApp", "Telegram", "Discord", "iMessage", "LINE", "Slack", "WeChat"] },
  { id: "crm", title: "CRM 客戶管理", items: ["HubSpot", "HighLevel", "Salesforce"] },
  { id: "ads", title: "廣告", items: ["Meta Ads", "Google Ads", "TikTok Ads", "LinkedIn Ads", "OpenAI Ads", "X Ads", "Pinterest Ads", "Reddit Ads", "Microsoft Ads", "The Trade Desk"] },
  { id: "accounts", title: "信箱・行事曆・檔案", items: ["Google 帳號", "Microsoft 帳號", "Email (IMAP)"] },
  { id: "commerce", title: "部落格與電商", items: ["Shopify", "WordPress", "Webflow", "Wix"] },
  { id: "analytics", title: "分析", items: ["Google Analytics", "Search Console", "Tag Manager", "Stripe"] },
  { id: "conversions", title: "轉換與再行銷", items: ["Klaviyo", "Attentive", "Impact", "Awin", "Taboola", "Outbrain"] },
];

const TOTAL = GROUPS.reduce((n, g) => n + g.items.length, 0);

export function PlatformCapabilities() {
  return (
    <section id="platforms" className="ep-sec ep-platforms" aria-labelledby="platforms-h" data-testid="section-platforms">
      <div className="ep-wrap">
        <SectionHead
          center
          kicker="AI 員工能做什麼"
          title={<span id="platforms-h">經營社群、分析、投廣告、客服<br className="ep-pf-br" />交給 AI 員工，用的是<em>你的</em>工具</span>}
          lead="這不是另一套要訂閱的軟體。員工包提供 AI 員工與工作規則；它們透過你授權的連接工具，操作你自己的平台帳號——重要動作都先經過你核准。"
        />

        <ol className="ep-pf-chain" data-reveal data-testid="list-platform-chain" aria-label="運作關係">
          {CHAIN.map(({ icon: I, t, d }, i) => (
            <li key={t} className={i === 1 ? "is-pack" : ""}>
              <span className="ep-pf-ic" aria-hidden="true"><I size={22} /></span>
              <strong>{t}</strong>
              <span>{d}</span>
              {i === 1 && <em className="ep-pf-tag">員工包提供</em>}
            </li>
          ))}
        </ol>

        <ul className="ep-pf-caps">
          {CAPS.map(({ id, icon: I, title, adv, does, gate }, i) => (
            <li key={id} className="ep-pf-cap" data-reveal style={{ ["--i" as string]: i }} data-testid={`card-capability-${id}`}>
              <div className="ep-pf-cap-top">
                <span className="ep-pf-ic" aria-hidden="true"><I size={22} /></span>
                <h3>{title}</h3>
                {adv && <span className="ep-pf-adv">進階版</span>}
              </div>
              <ul className="ep-pf-does">{does.map(d => <li key={d}>{d}</li>)}</ul>
              <p className="ep-pf-gate">{gate}</p>
            </li>
          ))}
        </ul>

        <div className="ep-pf-list" data-reveal>
          <h3 className="ep-pf-list-h">可連接的平台與服務（{TOTAL} 項串接）</h3>
          <p className="ep-pf-sub">社群主力 10 個：</p>
          <ul className="ep-pf-chips ep-pf-chips-main" data-testid="list-social-platforms">
            {SOCIAL.map(p => <li key={p}>{p}</li>)}
          </ul>
          <details className="ep-pf-details">
            <summary data-testid="toggle-platform-list">
              <span className="ep-pf-open">查看完整平台清單（{TOTAL} 項）</span>
              <span className="ep-pf-close">收合平台清單</span>
            </summary>
            <div className="ep-pf-groups">
              {GROUPS.map(g => (
                <div key={g.id} className="ep-pf-group" data-testid={`group-platform-${g.id}`}>
                  <h4>{g.title}<small>{g.items.length}</small></h4>
                  <ul className="ep-pf-chips">{g.items.map(p => <li key={p}>{p}</li>)}</ul>
                </div>
              ))}
            </div>
          </details>
          <p className="ep-pf-note" data-testid="text-platform-disclaimer">
            教材提供員工與工作流程；平台連接須另行設定授權，實際能力依平台 API、帳號權限與第三方方案而異；平台清單不代表每個平台都有發文、分析、廣告與客服全功能，也不代表教材逐一示範所有平台。部分平台需特定帳號類型，例如 LINE 官方帳號、Instagram 專業帳號，並需相應授權；第三方連接服務費用另計。
          </p>
        </div>
      </div>
    </section>
  );
}
