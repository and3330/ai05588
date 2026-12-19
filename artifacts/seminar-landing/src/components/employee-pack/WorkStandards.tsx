const COPY = {
  zh: {
    kicker: "這套員工包，有什麼不一樣？",
    title: "不只給 AI 指令，連做事的標準也一起教。",
    intro: "文案怎麼寫、市場怎麼開發、廣告策略怎麼想，都是我親自教過、逐項優化後，整理進這套員工包的工作方法。你拿到的不只是一份提示詞清單，而是讓 AI 員工有方法、有步驟、有交付標準的工作規則。",
    cards: [
      { title: "文案不是寫得通順就好", body: "從對誰說、要傳達什麼，到內容結構與行動引導，讓 AI 依照明確的寫作要求準備草稿，而不是只丟一句「幫我寫貼文」。" },
      { title: "市場開發不是只找一堆名單", body: "從目標客群、需求分析，到開發內容與後續跟進，把找客戶的思考方式整理成流程，讓 AI 知道為什麼找、該怎麼溝通。" },
      { title: "廣告不是生出素材就直接投", body: "把客群、策略、文案與數據判讀放在一起思考，先準備策略與內容、經你核准再執行，並依成效提出調整建議。" },
    ],
    note: "文案與社群工作涵蓋初階、進階；市場開發與廣告流程屬於進階版。這是工作方法與交付要求，不是第三方認證或成效保證；仍需依你的品牌、平台與實際數據調整。",
  },
  en: {
    kicker: "What makes this pack different?",
    title: "Not just instructions. Standards for how the work gets done.",
    intro: "The copywriting methods, customer-development workflows and advertising strategies in this pack come from methods I have personally taught and refined, step by step. You get more than a list of prompts: your AI employees get working rules with a method, a process and clear expectations for each deliverable.",
    cards: [
      { title: "Copy needs more than fluent sentences", body: "Define the audience, message, structure and next action so your AI drafts against clear writing requirements, rather than a single instruction to “write a post.”" },
      { title: "Customer development is more than a lead list", body: "Connect target audiences and their needs with outreach content and follow-up steps, so your AI has a process for deciding whom to approach and how to communicate." },
      { title: "Advertising needs a strategy before launch", body: "Consider audiences, strategy, copy and performance data together. Prepare a plan for your approval before execution, then use results to recommend adjustments." },
    ],
    note: "Copywriting and social workflows are included in Basic and Advanced. Customer development and advertising workflows are Advanced features. These are working methods and deliverable expectations, not third-party certification or guaranteed results. Adapt them to your brand, platforms and actual data.",
  },
};

export function WorkStandards({ lang = "zh" }: { lang?: "zh" | "en" }) {
  const copy = COPY[lang];
  return (
    <section className="ep-sec ep-standards" aria-labelledby="work-standards-title" data-testid="section-work-standards">
      <div className="ep-wrap">
        <p className="ep-kicker">{copy.kicker}</p>
        <h2 id="work-standards-title">{copy.title}</h2>
        <p className="ep-lead">{copy.intro}</p>
        <ul className="ep-standards-grid">
          {copy.cards.map((card, index) => (
            <li key={card.title}>
              <span className="ep-standards-number" aria-hidden="true">0{index + 1}</span>
              <h3>{card.title}</h3>
              <p>{card.body}</p>
            </li>
          ))}
        </ul>
        <p className="ep-standards-note">{copy.note}</p>
      </div>
    </section>
  );
}
