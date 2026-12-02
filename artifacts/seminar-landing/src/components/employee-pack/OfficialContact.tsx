import { ArrowUpRight, MessageCircle } from "lucide-react";
import "./platform-capabilities.css";

export function OfficialContact({ lang = "zh" }: { lang?: "zh" | "en" }) {
  const english = lang === "en";
  return (
    <section id="official-contact" className="ep-sec ep-platforms" aria-labelledby="official-contact-title" data-testid="section-official-contact">
      <div className="ep-wrap ep-narrow ep-msg">
        <p className="ep-msg-kicker">{english ? "Talk to AI University" : "AI 大學官方諮詢"}</p>
        <h2 id="official-contact-title">{english ? "Questions before you buy? Ask us." : "購買前有問題？直接問我們"}</h2>
        <p className="ep-pf-sub">{english ? "Need help choosing an edition or understanding the pack? Contact our team through either official channel." : "不確定該選哪個版本，或想了解員工包內容？點選下方官方帳號，直接聯絡我們。"}</p>
        <div className="ep-msg-grid">
          {[
            { id: "line", name: english ? "Official LINE" : "LINE 官方帳號", url: "https://lin.ee/xTi1XBz", mark: "LINE", cta: english ? "Ask us on LINE" : "用 LINE 詢問" },
            { id: "whatsapp", name: english ? "Official WhatsApp" : "官方 WhatsApp", url: "https://wa.me/85251648207", mark: "WA", cta: english ? "Chat on WhatsApp" : "用 WhatsApp 詢問" },
          ].map(({ id, name, url, mark, cta }) => (
            <a key={id} href={url} target="_blank" rel="noopener noreferrer" className="ep-msg-card ep-contact-link" data-testid={`contact-${id}`}>
              <div className="ep-msg-card-head">
                <span className="ep-msg-mark" aria-hidden="true">{mark}</span>
                <h3>{name}</h3>
                <ArrowUpRight size={22} aria-hidden="true" />
              </div>
              <span className="ep-contact-action"><MessageCircle size={18} aria-hidden="true" />{cta}</span>
              <span className="sr-only">{english ? " (opens in a new tab)" : "（另開新分頁）"}</span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
