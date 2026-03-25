export interface AiToolField {
  name: string;
  label: string;
  placeholder: string;
}

export interface AiToolDef {
  id: string;
  name: string;
  lessonNumber: number;
  description: string;
  icon: string;
  fields: AiToolField[];
}

export const AI_TOOLS: AiToolDef[] = [
  {
    id: "life-positioning",
    name: "人生定位 × 變現定位生成器",
    lessonNumber: 1,
    description: "根據你的技能、興趣和經驗，找到你的獨特定位與最佳變現方式",
    icon: "🎯",
    fields: [
      { name: "skills", label: "你的技能", placeholder: "例如：寫作、設計、行銷、教學、數據分析..." },
      { name: "interests", label: "你的興趣", placeholder: "例如：健身、烹飪、投資、旅行..." },
      { name: "experience", label: "你的經驗", placeholder: "例如：5年行銷經驗、曾經營小生意..." },
      { name: "targetPeople", label: "想幫助的人", placeholder: "例如：想轉職的上班族、想創業的媽媽..." },
      { name: "problem", label: "想解決的問題", placeholder: "例如：不會行銷、缺乏系統化流程..." },
    ],
  },
  {
    id: "business-model-you",
    name: "個人商業模式畫布",
    lessonNumber: 2,
    description: "用 Business Model You 框架，打造專屬你的一人公司商業模式",
    icon: "📋",
    fields: [
      { name: "coreResources", label: "核心資源 — 我是誰？我擁有什麼？", placeholder: "例如：擅長文案撰寫、10年業務經驗、有行銷人脈圈、具備設計軟體技能..." },
      { name: "keyActivities", label: "關鍵活動 — 我最重要的工作是什麼？", placeholder: "例如：撰寫行銷文案、製作教學影片、一對一諮詢..." },
      { name: "targetCustomers", label: "客戶分群 — 我幫助誰？誰付錢給我？", placeholder: "例如：想學 AI 的中小企業主、需要品牌升級的自由工作者..." },
      { name: "valueProposition", label: "價值主張 — 我如何幫助他們？", placeholder: "例如：幫客戶用 AI 省下 80% 內容製作時間、解決不會行銷的痛點..." },
      { name: "channels", label: "通路 — 他們如何找到我？", placeholder: "例如：Instagram、YouTube、口碑推薦、線上課程平台..." },
      { name: "relationships", label: "客戶關係 — 我如何與對方互動？", placeholder: "例如：一對一服務、社群互動、自動化 Email、線上課程..." },
      { name: "partners", label: "關鍵合作夥伴 — 誰能幫助我？", placeholder: "例如：設計師朋友、業界導師、同領域的創作者..." },
    ],
  },
  {
    id: "income-model",
    name: "收入模型生成器",
    lessonNumber: 3,
    description: "設計你的收入模型，規劃利基市場的變現路徑",
    icon: "📊",
    fields: [
      { name: "positioning", label: "你的定位", placeholder: "例如：幫助中小企業用 AI 做內容行銷..." },
      { name: "audience", label: "你的客群", placeholder: "例如：月營收 50-500 萬的電商品牌..." },
      { name: "problem", label: "你解決的問題", placeholder: "例如：內容產出效率低、行銷成本高..." },
    ],
  },
  {
    id: "system-blueprint",
    name: "系統藍圖生成器",
    lessonNumber: 4,
    description: "設計你的個人品牌系統，打造完整的品牌藍圖",
    icon: "🏗️",
    fields: [
      { name: "product", label: "你的產品/服務", placeholder: "例如：AI 行銷線上課程、品牌顧問服務..." },
      { name: "audience", label: "你的客群", placeholder: "例如：想學 AI 行銷的小企業主..." },
      { name: "pricing", label: "收費方式", placeholder: "例如：月費制、一次性、按專案計費..." },
    ],
  },
  {
    id: "content-generator",
    name: "內容生成器",
    lessonNumber: 5,
    description: "生成你的數位產品內容大綱和行銷內容",
    icon: "✍️",
    fields: [
      { name: "topic", label: "主題", placeholder: "例如：AI 行銷入門、個人品牌經營..." },
      { name: "audience", label: "目標客群", placeholder: "例如：行銷新手、想轉職的上班族..." },
      { name: "problem", label: "解決的問題", placeholder: "例如：不知道怎麼開始、缺乏方向..." },
    ],
  },
  {
    id: "sales-flow",
    name: "成交流程生成器",
    lessonNumber: 6,
    description: "設計你的自動化銷售漏斗，提高成交率",
    icon: "🔥",
    fields: [
      { name: "product", label: "你的產品", placeholder: "例如：線上課程、顧問服務、模板包..." },
      { name: "audience", label: "你的客群", placeholder: "例如：想學 AI 的企業主..." },
    ],
  },
  {
    id: "automation-flow",
    name: "自動化流程生成器",
    lessonNumber: 7,
    description: "設計你的 AI 自動化工作流程，節省時間精力",
    icon: "🤖",
    fields: [
      { name: "trafficSource", label: "流量來源", placeholder: "例如：Instagram、YouTube、Blog、Facebook..." },
      { name: "product", label: "你的產品", placeholder: "例如：線上課程、電子書、顧問服務..." },
    ],
  },
  {
    id: "scaling-strategy",
    name: "放大策略生成器",
    lessonNumber: 8,
    description: "找到放大你現有成果的最佳策略",
    icon: "🚀",
    fields: [
      { name: "currentContent", label: "現有內容", placeholder: "例如：每週發 3 篇 IG 貼文、有一個 YouTube 頻道..." },
      { name: "currentProduct", label: "現有產品", placeholder: "例如：一個線上課程、月收入約 3 萬..." },
    ],
  },
  {
    id: "income-structure",
    name: "收入結構生成器",
    lessonNumber: 9,
    description: "設計你的多元收入結構，打造被動收入系統",
    icon: "💎",
    fields: [
      { name: "positioning", label: "你的定位", placeholder: "例如：AI 行銷顧問、個人品牌教練..." },
      { name: "audience", label: "你的客群", placeholder: "例如：想用 AI 提升業績的行銷人..." },
    ],
  },
  {
    id: "brand-positioning",
    name: "品牌定位生成器",
    lessonNumber: 10,
    description: "打造你的獨特品牌定位和品牌故事",
    icon: "🎨",
    fields: [
      { name: "skills", label: "你的核心技能", placeholder: "例如：數據分析、內容創作、商業策略..." },
      { name: "audience", label: "你的目標客群", placeholder: "例如：想數位轉型的傳統企業..." },
    ],
  },
  {
    id: "business-integration",
    name: "事業整合生成器",
    lessonNumber: 11,
    description: "整合你的流量、產品和收入，建立完整的事業系統",
    icon: "⚙️",
    fields: [
      { name: "traffic", label: "你的流量來源", placeholder: "例如：IG 5000粉、YouTube 1000訂閱..." },
      { name: "product", label: "你的產品", placeholder: "例如：線上課程、1對1顧問..." },
      { name: "income", label: "目前收入狀況", placeholder: "例如：月收入約 5 萬，主要來自接案..." },
    ],
  },
  {
    id: "life-blueprint",
    name: "人生藍圖生成器",
    lessonNumber: 12,
    description: "設計你的 AI 一人公司完整啟動計畫",
    icon: "🌟",
    fields: [
      { name: "currentState", label: "你的現況", placeholder: "例如：上班族，月薪 5 萬，想建立副業..." },
      { name: "goal", label: "你的目標", placeholder: "例如：半年內建立月收 10 萬的被動收入系統..." },
    ],
  },
];

export function getToolById(id: string): AiToolDef | undefined {
  return AI_TOOLS.find((t) => t.id === id);
}

export function getToolByLessonNumber(lessonNumber: number): AiToolDef | undefined {
  return AI_TOOLS.find((t) => t.lessonNumber === lessonNumber);
}
