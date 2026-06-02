export interface AiToolField {
  name: string;
  label: string;
  placeholder: string;
  optional?: boolean;
}

export type AiToolImageInput = "none" | "single" | "multiple";

export interface AiToolDef {
  id: string;
  name: string;
  lessonNumber: number;
  description: string;
  icon: string;
  fields: AiToolField[];
  imageInput?: AiToolImageInput;
  imageRequired?: boolean;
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
    description: "用 Business Model You 框架，打造專屬你的 AI 創業商業模式",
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
    id: "self-introduction",
    name: "我的自我介紹生成器",
    lessonNumber: 3,
    description: "用你的故事和經歷，打造一段有溫度、有記憶點的個人品牌自我介紹",
    icon: "✨",
    fields: [
      { name: "whoAmI", label: "我是誰", placeholder: "例如：我是小安，一個熱愛用科技幫助人的創業者..." },
      { name: "education", label: "畢業於哪裡", placeholder: "例如：畢業於台灣大學資訊管理系、曾赴美進修..." },
      { name: "achievements", label: "我有什麼樣的成就", placeholder: "例如：創辦過 3 間公司、幫助 500+ 學員轉型、營收破千萬..." },
      { name: "experience", label: "我有什麼樣的經驗", placeholder: "例如：10 年行銷經驗、曾任上市公司主管、輔導過 200 家企業..." },
      { name: "lifeStory", label: "我的人生故事", placeholder: "例如：從小在鄉下長大、家境不好靠自己打拼、一路從工廠做到創業、中間經歷了無數次失敗..." },
      { name: "worstStory", label: "我人生最悲慘的故事", placeholder: "例如：曾經負債百萬、公司倒閉、被合夥人背叛、生過一場大病..." },
      { name: "bestStory", label: "我人生最成功的那一次", placeholder: "例如：第一次月收入破 50 萬、幫助學員從零到月入 10 萬、獲得國際獎項..." },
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
    description: "設計你的 AI 創業家完整啟動計畫",
    icon: "🌟",
    fields: [
      { name: "currentState", label: "你的現況", placeholder: "例如：上班族，月薪 5 萬，想建立副業..." },
      { name: "goal", label: "你的目標", placeholder: "例如：半年內建立月收 10 萬的被動收入系統..." },
    ],
  },
  {
    id: "prd-generator",
    name: "PRD 網站開發工具",
    lessonNumber: 0,
    description: "輸入你的商業概念，AI 先分析商業模式，再延伸產出完整的網站 PRD 開發文件",
    icon: "📐",
    fields: [
      { name: "productName", label: "產品/服務名稱", placeholder: "例如：小安的 AI 行銷學院、美味食光線上訂餐平台..." },
      { name: "productDescription", label: "產品/服務描述", placeholder: "用一句話說明你的產品或服務做什麼，例如：幫助中小企業主用 AI 自動化行銷流程的線上課程平台" },
      { name: "targetAudience", label: "目標客群", placeholder: "例如：25-45歲想學 AI 行銷的創業者和自由工作者..." },
      { name: "painPoints", label: "要解決的痛點", placeholder: "例如：客戶不知道怎麼用 AI、行銷預算有限但需要大量內容、缺乏系統化的行銷流程..." },
      { name: "coreFeatures", label: "核心功能構想", placeholder: "例如：課程販售、會員訂閱區、預約諮詢系統、部落格、學員社群..." },
      { name: "personalStrength", label: "你的個人優勢/背景", placeholder: "例如：10年數位行銷經驗、曾幫助 200+ 企業做行銷轉型、擅長 AI 工具應用..." },
      { name: "references", label: "參考網站或競品", placeholder: "例如：Hahow 的課程頁面設計很棒、想參考 ConvertKit 的訂閱模式..." },
      { name: "budgetTimeline", label: "預算與時程", placeholder: "例如：預算 5-10 萬、希望 2 個月內上線 MVP..." },
    ],
  },
];

export function getToolById(id: string): AiToolDef | undefined {
  return AI_TOOLS.find((t) => t.id === id);
}

export function getToolByLessonNumber(lessonNumber: number): AiToolDef | undefined {
  return AI_TOOLS.find((t) => t.lessonNumber === lessonNumber);
}
