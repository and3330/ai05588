// /physical-classes 銷售敘事設定檔。
// 規則：所有欄位預設為 null 或空陣列；未設定的項目在頁面上「整段不顯示」，不會出現任何佔位文字。
// 請只填寫真實、可查證的資訊。不要填入範例數字、假見證或假媒體。

/** 使用者確認本次講座已有的報名人數；不是出席或購課人數。
 * SellCase 尚未接入新增報名統計，不可把其歷史總數再次加上此數值。
 */
export const STAFF_WEBINAR_CONFIRMED_REGISTRATIONS = 235;

/** 沿用報名頁「每個方案都包含」文字；本設定僅影響課程介紹，不改變訂單權益。 */
export const STAFF_PACKAGE_INCLUDES: readonly string[] = [
  "AI 超級主理人與 AI創業家錄播課程，自付款成功起觀看一年（實際內容依課程上架進度）",
  "一堂對應上課方式的課程梯次（實體或直播擇一）",
  "可現在選日期，或付款後到學員後台再選，選日期不會再收費",
  "贈送每月直播課年度方案，付款成功起一年內有效；不含 AI商業影音實戰班",
];

export const STAFF_BONUS_ITEMS = [
  "現成的員工 SKILL 和現成的 SOP",
  "AI 影片行銷流的完整模板",
  "百萬 token 的 AI 資源模板庫",
  "精美講義",
  "老師一對一聊天 30 分鐘（需預約）",
  "每月直播更新升級說明會（1 年都陪著你）",
  "一年內無限回放",
] as const;

export type Testimonial = {
  /** 學員姓名或公開暱稱（須取得本人同意） */
  name: string;
  /** 身分描述，例如經營項目；可為 null */
  role: string | null;
  /** 學員原話，請勿改寫或誇大 */
  quote: string;
};

export type PhysicalClassesSalesConfig = {
  /** 每個包含項目的參考價值（新台幣整數），索引對應 STAFF_PACKAGE_INCLUDES；null = 該項不顯示金額 */
  valueItemAmountsTwd: (number | null)[];
  /** 總參考價值（新台幣整數）；null = 不顯示 */
  totalValueTwd: number | null;
  /** 本課優惠價（新台幣整數）；null = 不顯示。實際應付金額仍以報名頁伺服器為準 */
  offerPriceTwd: number | null;
  /** 退費／保證說明文字；null 或空字串 = 整段不顯示 */
  guaranteeText: string | null;
  /** 早鳥截止時間（ISO 字串，例如台北時間請加 +08:00）；null = 不顯示 */
  earlyDeadlineIso: string | null;
  /** 早鳥價（新台幣整數）；null = 不顯示 */
  earlyPriceTwd: number | null;
  /** 限額說明（例如本梯限額人數）；null = 不顯示 */
  limitedSeats: number | null;
  /** 若要顯示某梯次的「剩餘名額」，填入該梯次 ID；名額一律由 /api/cohorts 的 remainingSeats 讀取；null = 不顯示 */
  remainingSeatsCohortId: number | null;
  /** 示範影片嵌入網址（https，例如 Vimeo/YouTube embed 網址）；與截圖皆為空時整段不顯示 */
  demoVideoUrl: string | null;
  /** 示範截圖網址（public/images 下的路徑或 https）；可為 null */
  demoScreenshotUrl: string | null;
  /** 示範截圖替代文字 */
  demoScreenshotAlt: string | null;
  /** 學員見證；空陣列 = 整段不顯示 */
  testimonials: Testimonial[];
  /** 本頁使用的 AI 工具名稱；頁面上所有工具名稱（主視覺、成果、團隊、講師、側欄、FAQ）都讀這個欄位 */
  toolName: string;
  /** 主視覺副標題下方的 16:9 影片嵌入網址（僅接受 https 的 YouTube/Vimeo embed 網址，不可含帳密）；null = 不顯示，也不留空白 */
  heroVideoUrl: string | null;
  /** 主視覺四張資訊卡（桌機一排四張、手機 2x2）；工具卡內容由 toolName 自動帶入 */
  heroFacts: { mode: string; time: string; replay: string };
};

export const PHYSICAL_CLASSES_SALES_CONFIG: PhysicalClassesSalesConfig = {
  valueItemAmountsTwd: [null, null, null, null],
  totalValueTwd: null,
  offerPriceTwd: null,
  guaranteeText: null,
  earlyDeadlineIso: null,
  earlyPriceTwd: null,
  limitedSeats: null,
  remainingSeatsCohortId: null,
  demoVideoUrl: null,
  demoScreenshotUrl: null,
  demoScreenshotAlt: null,
  testimonials: [],
  // 工具名稱：改這裡即可更新整頁
  toolName: "Grok Bot",
  // 主視覺影片：HTTPS MP4（9:16）或 YouTube/Vimeo 嵌入網址；null 不顯示
  heroVideoUrl: "https://gork.b-cdn.net/videos/2026-11-03/ai-employee-free-time-1.mp4",
  // 主視覺資訊卡文字（「工具」卡會自動使用 toolName）
  heroFacts: {
    mode: "線上直播或實體到場，依需求選擇",
    time: "09:30–16:30（課程共 6 小時）",
    replay: "一年內無限回放，含新知識更新",
  },
};

/** 管理者設定的影片嵌入網址：支援 YouTube、Vimeo 等 HTTPS 來源，不可含帳號密碼。 */
export function safeEmbedUrl(raw: string | null): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== "https:" || u.username || u.password) return null;
    return u.toString();
  } catch { return null; }
}
