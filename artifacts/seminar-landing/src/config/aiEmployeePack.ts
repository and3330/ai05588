// 「Grok Bot 員工包」一頁式銷售頁（/ai-employee-pack）的設定。
// 規格：市場開發部〈CC-PROMPT-ai-employee-pack-v3〉(2026-11-27)：創辦人精華＋工具→改變→商機。
// 兩個方案：初階 US$29、進階 US$69。結帳先連佔位網址，等老闆在 AI 大學後台建好課程代碼再換。

const env = import.meta.env;

/** 初階結帳網址（佔位）。全頁所有「我要買初階」都用這一個，之後只改這裡。 */
export const CHECKOUT_BASIC = "/checkout?course=【初階課程代碼】";
/** 進階結帳網址（佔位）。全頁所有「我要買進階」都用這一個，之後只改這裡。 */
export const CHECKOUT_ADVANCED = "/checkout?course=【進階課程代碼】";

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
  name: "Grok Bot 員工包",
  brand: "AI大學",
  currency: "USD",
  /** 免費線上說明會報名連結（未定）。沒設定時按鈕不連出去，旁邊顯示【待確認】。 */
  seminarUrl: (env.VITE_AI_EMPLOYEE_PACK_SEMINAR_URL as string | undefined) || "",
  /** 預覽版：頂端顯示預覽說明並加 noindex。老闆核准上線前保持 true。 */
  preview: env.VITE_AI_EMPLOYEE_PACK_PREVIEW !== "false",
} as const;

/** 結帳時要接到網址後面的追蹤參數（只帶這四個）。 */
export const CHECKOUT_UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content"] as const;
