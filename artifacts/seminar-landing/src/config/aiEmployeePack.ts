// 「AI Agent 員工包」一頁式銷售頁（/ai-employee-pack）的設定。
// 規格：市場開發部〈CC-PROMPT-ai-employee-pack-v3〉(2026-11-27)：創辦人精華＋工具→改變→商機。
// 兩個方案：初階 US$29、進階 US$69。結帳連到數位商品結帳頁（/digital/<商品代碼>/checkout）。
// 商品在後台「數位商品／電子書」管理，代碼要跟下面 PLANS.*.productId 一致；商品上架前結帳頁會顯示「目前沒有販售」。

const env = import.meta.env;

/** 初階結帳網址。全頁所有「我要買初階」都用這一個。這頁是中文頁，預設中文版；買家在結帳頁可以改選英文版。 */
export const CHECKOUT_BASIC = "/digital/ai-employee-pack-basic/checkout?lang=zh";
/** 進階結帳網址。全頁所有「我要買進階」都用這一個。 */
export const CHECKOUT_ADVANCED = "/digital/ai-employee-pack-advanced/checkout?lang=zh";

export type PlanKey = "basic" | "advanced";

export const PLANS = {
  basic: {
    key: "basic" as const,
    productId: "ai-employee-pack-basic",
    name: "初階版",
    title: "初階版｜AI 社群小編團隊",
    price: 29,
    checkout: CHECKOUT_BASIC,
    skills: 17,
    roles: 10,
    steps: "第 00–06 步",
    pdfPages: 89,
  },
  advanced: {
    key: "advanced" as const,
    productId: "ai-employee-pack-advanced",
    name: "進階版",
    title: "進階版｜整間 AI 公司",
    price: 69,
    checkout: CHECKOUT_ADVANCED,
    skills: 44,
    roles: 27,
    steps: "第 00–12 步",
    pdfPages: 178,
  },
};

export const PACK = {
  name: "AI Agent 員工包",
  brand: "AI大學",
  currency: "USD",
  /** 免費線上說明會報名連結（未定）。沒設定時按鈕不連出去，旁邊顯示【待確認】。 */
  seminarUrl: (env.VITE_AI_EMPLOYEE_PACK_SEMINAR_URL as string | undefined) || "",
  /** 介紹影片 MP4 網址。空字串＝整段不顯示。 */
  introVideoUrl: "https://gork.b-cdn.net/videos/grokbot-skillpack-sales-zh-final-1080p-v2-20261130.mp4",
  /** 預覽版：加 noindex，老闆核准上線前保持 true。 */
  preview: env.VITE_AI_EMPLOYEE_PACK_PREVIEW !== "false",
} as const;

/** 結帳時要接到網址後面的追蹤參數（只帶這四個）。 */
export const CHECKOUT_UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content"] as const;
