import { Megaphone, BarChart3, Target, MessagesSquare, type LucideIcon } from "lucide-react";
import { SectionHead } from "./parts";
import { MessagingCapabilities } from "./MessagingCapabilities";
import "./platform-capabilities.css";

type Cap = { id: string; icon: LucideIcon; title: string; adv?: boolean; does: string[]; gate: string };

const CAPS: Cap[] = [
  { id: "social", icon: Megaphone, title: "經營社群", does: ["寫貼文草稿", "做配圖", "排好發文時間"], gate: "你核准後才排程發出" },
  { id: "analytics", icon: BarChart3, title: "數據分析", does: ["整理成效數據", "產出週報／月報", "提出調整建議"], gate: "建議僅供判斷，不保證投報率" },
  { id: "ads", icon: Target, title: "投放廣告", adv: true, does: ["寫廣告文案", "規劃預算與策略", "走核准後的投放流程"], gate: "不會自行花錢，預算由你核准" },
  { id: "service", icon: MessagesSquare, title: "自動客服", does: ["收集留言與私訊", "整理常見問題", "擬好回覆草稿"], gate: "依你設定的核准流程才對外送出" },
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
          title={<span id="platforms-h">四件事，讓 AI 員工幫你做</span>}
          lead="你決定方向，AI 準備內容、整理數據。發文、回覆與廣告預算，由你核准。"
        />

        <ul className="ep-pf-caps">
          {CAPS.map(({ id, icon: I, title, adv, does, gate }, i) => (
            <li key={id} className="ep-pf-cap" data-reveal style={{ ["--i" as string]: i }} data-testid={`card-capability-${id}`}>
              <div className="ep-pf-cap-top">
                <span className="ep-pf-ic" aria-hidden="true"><I size={22} /></span>
                <h3>{title}</h3>
                {adv && <span className="ep-pf-adv">進階版</span>}
              </div>
              <p className="ep-pf-summary">{does.join("、")}。</p>
              <p className="ep-pf-gate">{gate}</p>
            </li>
          ))}
        </ul>

        <MessagingCapabilities />

        <div className="ep-pf-list" data-reveal>
          <h3 className="ep-pf-list-h">用在你熟悉的平台</h3>
          <p className="ep-pf-sub">透過你授權的第三方工具，連接自己的帳號。</p>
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
          <p className="ep-pf-sub" data-testid="text-platform-disclaimer">員工包是教學與技能檔，不是代操軟體；第三方工具需自行設定，費用另計。</p>
          <details className="ep-pf-details">
            <summary>串接前要知道</summary>
            <p className="ep-pf-note">可用功能依平台 API、帳號權限及第三方方案而定，並非每個平台都支援上述全部功能，教材也不逐一示範所有平台。部分服務需使用 LINE 官方帳號、Instagram 專業帳號等特定帳號類型，並完成授權。</p>
          </details>
        </div>
      </div>
    </section>
  );
}
