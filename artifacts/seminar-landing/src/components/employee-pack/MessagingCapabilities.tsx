import { MessageCircle, MessagesSquare } from "lucide-react";
import "./platform-capabilities.css";

const COPY = {
  zh: {
    kicker: "不只發文，也能協助處理客戶訊息",
    title: "WhatsApp、LINE 官方帳號，也交給 AI 協作",
    whatsapp: "整理客戶詢問、準備回覆草稿，協助跟進對話。",
    line: "整理官方帳號訊息與常見問題，準備客服回覆。",
    approval: "依你設定的核准流程回覆",
    note: "須自行連接並授權支援的第三方工具；WhatsApp 帳號類型、LINE 官方帳號權限及平台規則會影響可用功能，服務與訊息費用另計。這不是已替你開通的客服服務。",
  },
  en: {
    kicker: "Beyond posts. Help with customer conversations.",
    title: "Bring AI assistance to WhatsApp and LINE",
    whatsapp: "Organize customer questions, draft replies and help follow up on conversations.",
    line: "Organize Official Account messages and FAQs, and prepare customer support replies.",
    approval: "Replies follow your approval rules",
    note: "Connect and authorize a supported third-party tool first. Features depend on your WhatsApp account type, LINE Official Account permissions and platform rules. Service and messaging fees are extra. This is not a pre-activated support service.",
  },
};

export function MessagingCapabilities({ lang = "zh" }: { lang?: "zh" | "en" }) {
  const copy = COPY[lang];
  return (
    <div id="messaging-platforms" className="ep-msg" data-testid="messaging-platforms" style={{ scrollMarginTop: 150 }}>
      <p className="ep-msg-kicker">{copy.kicker}</p>
      <h2>{copy.title}</h2>
      <div className="ep-msg-grid">
        {[
          { id: "whatsapp", title: "WhatsApp", description: copy.whatsapp, Icon: MessageCircle, mark: "WA" },
          { id: "line", title: lang === "zh" ? "LINE 官方帳號" : "LINE Official Account", description: copy.line, Icon: MessagesSquare, mark: "LINE" },
        ].map(({ id, title, description, Icon, mark }) => (
          <article key={id} className={`ep-msg-card ep-msg-${id}`} data-testid={`messaging-${id}`}>
            <div className="ep-msg-card-head">
              <span className="ep-msg-mark" aria-hidden="true">{mark}</span>
              <h3>{title}</h3>
              <Icon size={22} aria-hidden="true" />
            </div>
            <p>{description}</p>
            <span className="ep-msg-approval">{copy.approval}</span>
          </article>
        ))}
      </div>
      <p className="ep-msg-note">{copy.note}</p>
    </div>
  );
}
