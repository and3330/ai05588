// 「一包帶走的 AI 員工」一頁式銷售頁的開關與連結。
// 規格：馬丁〈一頁式銷售頁架構說明書 v1〉(2026-11-21)。老闆確認前，待確認項目一律顯示黃底佔位或隱藏。
// 連結都從環境變數讀，不寫死；沒設定時按鈕會顯示「尚未開放」，不會連到任何結帳頁。

const env = import.meta.env;

export const PACK = {
  productId: "ai-employee-pack-v1",
  name: "一包帶走的 AI 員工",
  price: 29,
  currency: "USD",
  /** 結帳連結（金流平台未定）。沒設定就不能買。 */
  checkoutUrl: (env.VITE_AI_EMPLOYEE_PACK_CHECKOUT_URL as string | undefined) || "",
  /** 免費線上說明會報名連結（未定）。 */
  seminarUrl: (env.VITE_AI_EMPLOYEE_PACK_SEMINAR_URL as string | undefined) || "",
  /** 預覽版：顯示黃底【待確認】並加 noindex。老闆核准上線前保持 true。 */
  preview: env.VITE_AI_EMPLOYEE_PACK_PREVIEW !== "false",
  /** 待確認 #1：是否公開「這一頁是 AI 寫的」。false 會改用備用 Hero 與最後 CTA 文案。 */
  showAiWrote: env.VITE_AI_EMPLOYEE_PACK_AI_WROTE !== "false",
  /** 待確認 #16（風險 R2）：學術專欄改寫、角色聖經產生器的來源。設計稿（2026-11-21 PDF）列 16 個，預設列出；
   *  確認不能賣就設 VITE_AI_EMPLOYEE_PACK_INCLUDE_UNCONFIRMED=false，技能數自動變 14。 */
  includeUnconfirmedSkills: env.VITE_AI_EMPLOYEE_PACK_INCLUDE_UNCONFIRMED !== "false",
  /** 待確認 #7、#8：廣告數字與學員見證。沒有佐證前一律隱藏。 */
  showAdProof: false,
  showTestimonials: false,
} as const;

export type Skill = { name: string; what: string; unconfirmed?: boolean };
export type SkillGroup = { title: string; skills: Skill[] };

export const SKILL_GROUPS: SkillGroup[] = [
  {
    title: "① 讓 AI 員工有規矩（管理與規則）",
    skills: [
      { name: "知識庫先查後寫回", what: "開工前先查你的資料，不會亂猜；做完把重點記回去，越用越懂你。" },
      { name: "需求單欄位與分派", what: "交辦之前先把需求寫清楚：要圖、要影片、要廣告，各要填什麼，交給誰。" },
      { name: "聊天需求接單", what: "需求從同一個聊天入口進來，整理成需求單，結果回到同一串。" },
      { name: "成品交件與審稿", what: "成品放雲端、設共用、送審、登記，做完這些才算交件。" },
      { name: "發文登記", what: "每篇貼文都有紀錄：誰寫的、哪個平台、什麼狀態、連結在哪。" },
    ],
  },
  {
    title: "② 行銷與社群",
    skills: [
      { name: "行銷文案草稿風格", what: "去掉 AI 腔、列出禁用詞、統一品牌名寫法，變成你自己的文案風格卡。" },
      { name: "社群寫手通用流程", what: "Threads、FB、IG、X 貼文照口氣卡寫，先查證、自審，審稿和發布分開。" },
      { name: "Threads 爭議型爆文", what: "先看熱門文、拆解為什麼有人互動，再用你的口氣寫 2–3 版，結尾帶提問。" },
      { name: "知識型懶人包圖文", what: "點子、寫手、審稿、出圖、排程分工，產出一篇主文加 5–10 張卡片。" },
      { name: "留言關鍵字導流", what: "「留言『XX』我傳給你」整套流程：教學文章加自動私訊，啟用前要你核准。" },
    ],
  },
  {
    title: "③ 影音與設計",
    skills: [
      { name: "短影音口播腳本", what: "30–75 秒直式口播：鉤子、共鳴、故事、轉折、金句。原本是我的口氣，你要換成你的。" },
      { name: "短影音剪輯標準流程", what: "收素材 → 分鏡 → 故事板 → 剪輯 → 配音 → 封面 → 自審 → 定稿。" },
      { name: "電商詳情頁六張圖", what: "一張商品照，做出風格一致的六張詳情頁圖，不亂編規格（你的 AI 要會生圖）。" },
    ],
  },
  {
    title: "④ 銷售與內容創作",
    skills: [
      { name: "六段式課程銷講腳本", what: "確認、差異、信任、價值、過渡、銷售，產出能直接念的逐字稿；見證和數字留空給你填真的。" },
      { name: "學術專欄改寫", what: "把很硬的學術或哲學內容，改成 1,200 字、五段、少術語的專欄。", unconfirmed: true },
      { name: "角色聖經產生器", what: "給一點點需求，就能長出有心理深度、也有缺點的角色設定。", unconfirmed: true },
    ],
  },
];

export const ROLE_CARDS = [
  "總經理", "部門主管", "點子王", "平台寫手", "排程官", "數據分析師", "私訊管家", "短影音腳本寫手", "分鏡導演", "動態提示詞工程師",
  "視覺設計師", "專案組營運", "廣告投放專員", "成長策略師", "工程師", "治理審查員", "財務行政助理", "課程教學設計師", "市場開發專員", "個人助理",
];

export function visibleSkillGroups(): SkillGroup[] {
  return SKILL_GROUPS
    .map(g => ({ ...g, skills: g.skills.filter(s => PACK.includeUnconfirmedSkills || !s.unconfirmed) }))
    .filter(g => g.skills.length > 0);
}

export const SKILL_COUNT = visibleSkillGroups().reduce((n, g) => n + g.skills.length, 0);
