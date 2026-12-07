// 「AI Agent 員工包」試讀銷售頁的文案資料。文案照〈Grok Bot 員工包｜試讀銷售頁 網頁規格書 v1.0〉原文。
// 圖片在 public/images/employee-pack-preview/，原檔不改、浮水印保留。

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const REDACTED_IMAGES = new Set([
  "04_page-start-here.jpg", "05_flow0-overview.jpg", "10_flow5-overview.jpg",
  "13_sample-step-5-3-blurred.jpg", "14_flow7-overview.jpg", "15_flow8-overview.jpg",
  "16_flow9-overview.jpg", "18_flow11-overview.jpg", "19_flow12-overview.jpg",
]);
export const img = (file: string) => `${BASE}/images/employee-pack-preview/${REDACTED_IMAGES.has(file) ? `redacted-${file.replace(/\.jpg$/, ".webp")}` : file}`;

export const NAV_LINKS = [
  { id: "platforms", label: "平台與能力" },
  { id: "start", label: "怎麼開始" },
  { id: "flows", label: "流程總覽" },
  { id: "sample", label: "試讀一頁" },
  { id: "skills", label: "技能清單" },
  { id: "compare", label: "初階 vs 進階" },
] as const;

export const SECTION_IDS = ["hero", "platforms", "delivery", "intro-video", "start", "flows", "sample", "skills", "adv", "compare", "get", "faq", "final"];

export const HERO_FEATURES: [string, string][] = [
  ["有經營", "跨平台內容與排程"],
  ["有分析", "社群數據與成效報表"],
  ["有投放", "進階版廣告流程"],
  ["有自動客服", "整理訊息、核准回覆"],
];

export type Pt = { mark: string; title: string; body: string };

export const CHECK_PTS: Pt[] = [
  { mark: "1", title: "要有 Grok Bot 的付費方案", body: "X 訂閱的 Premium（每月約 US$30 起）、Super、Ultra 都含 Grok Bot。價格以 xAI 官網為準。" },
  { mark: "2", title: "在 X 上用「@bot」有地區限制", body: "帳號登記在歐盟、英國、澳洲、冰島、列支敦士登、挪威，現在還不能在 X 上用「@bot」。Grok Bot App 照樣能用，這一包的步驟都在 App 裡做。" },
  { mark: "3", title: "中國大陸、俄羅斯實際上用不了", body: "連不到 X 和 grok.com，App Store 也沒有 Grok。" },
  { mark: "4", title: "也可使用其他 AI 平台", body: "技能檔是通用格式。書裡有「其他平台怎麼用」，但「建員工」「排程」要換成替代做法。" },
];

export const START_PTS: Pt[] = [
  { mark: "A", title: "最省事：讓你的 AI 帶你做", body: "把檔案交給你的 AI，它一次教你一步。金鑰、付款、發文，它會停下來讓你自己做。" },
  { mark: "B", title: "照書做：一次一個流程", body: "從流程 0 開始，做完打勾再翻下一個。費用、技能清單、名詞解釋都放在書後附錄，之後再查。" },
];

export type Flow = { file: string; tag: string; title: string; body: string; alt: string };

export const BASIC_FLOWS: Flow[] = [
  { file: "05_flow0-overview.jpg", tag: "流程 0", title: "準備：註冊工具、建好公司", body: "註冊 4 個工具、接社群帳號、建好筆記本和資料夾。", alt: "流程 0 總覽圖" },
  { file: "06_flow1-overview.jpg", tag: "流程 1", title: "安裝技能", body: "把 17 份「工作說明書」裝進 Grok Bot。", alt: "流程 1 總覽圖" },
  { file: "07_flow2-overview.jpg", tag: "流程 2", title: "建立 AI 員工", body: "建好總經理和社群小編團隊。", alt: "流程 2 總覽圖" },
  { file: "08_flow3-overview.jpg", tag: "流程 3", title: "綁定技能和員工", body: "告訴每位員工：你負責哪幾份技能。", alt: "流程 3 總覽圖" },
  { file: "09_flow4-overview.jpg", tag: "流程 4", title: "第一次試跑", body: "給總經理一件小事，看公司動起來。", alt: "流程 4 總覽圖" },
  { file: "10_flow5-overview.jpg", tag: "流程 5", title: "生圖", body: "讓員工幫你做貼文圖（先報價）。", alt: "流程 5 總覽圖" },
  { file: "11_flow6-overview.jpg", tag: "流程 6", title: "發文和回文", body: "你說「可以」才發文、回留言。", alt: "流程 6 總覽圖" },
  { file: "12_other-platforms-overview.jpg", tag: "另附", title: "其他平台怎麼用", body: "其他 AI 平台的串接與替代做法。", alt: "其他平台怎麼用 總覽圖" },
];

export const ADV_FLOWS: Flow[] = [
  { file: "14_flow7-overview.jpg", tag: "流程 7", title: "自動開發客戶", body: "找名單、寫開發信，你核准才寄。", alt: "流程 7 總覽圖" },
  { file: "15_flow8-overview.jpg", tag: "流程 8", title: "建立數據小鎮", body: "自己的資料庫＋看板，產出都登記。", alt: "流程 8 總覽圖" },
  { file: "16_flow9-overview.jpg", tag: "流程 9", title: "生成影片", body: "大綱 → 分鏡 → 審核 → 剪輯 → 成片。", alt: "流程 9 總覽圖" },
  { file: "17_flow10-overview.jpg", tag: "流程 10", title: "電商詳情頁", body: "一張商品照 → 6 張圖 → 一整頁。", alt: "流程 10 總覽圖" },
  { file: "18_flow11-overview.jpg", tag: "流程 11", title: "廣告數據和策略", body: "先看別人怎麼投，再出策略。", alt: "流程 11 總覽圖" },
  { file: "19_flow12-overview.jpg", tag: "流程 12", title: "投放廣告", body: "廣告先暫停，你核准才開。", alt: "流程 12 總覽圖" },
];

export const SAMPLE_LEGEND: [string, string][] = [
  ["上", "進度條：你現在在第幾個流程。"],
  ["大編號", "步驟編號和一句標題，翻到哪一頁都知道在做什麼。"],
  ["怎麼做", "最多幾個小動作，照順序做。"],
  ["貼給 AI", "整段複製、貼給 Grok Bot 的句子。"],
  ["做完應該看到", "一項一項打勾，全部打勾才往下。"],
];

export type SkillBatch = { title: string; count: number; summary: string };

export const BASIC_SKILLS: SkillBatch[] = [
  { title: "第 1 批・公司規矩", count: 7,
    summary: "例如：建立 AI 員工組織、總經理派工、整理需求單、成品送審與交付、知識庫查詢與寫回、待核准清單，以及每日工作回報。" },
  { title: "第 2 批・社群經營", count: 9,
    summary: "例如：建立品牌文案口氣、撰寫貼文草稿、製作知識型輪播圖文、規劃 Threads 話題文、留言關鍵字私訊、貼文登記、核准後排程發文、留言與私訊回覆草稿，以及社群數據報告。" },
  { title: "第 3 批・生圖", count: 1,
    summary: "例如：串接你自己的生圖服務帳號製作貼文配圖，生成前先報價，經你同意才執行。" },
];

export const ADV_SKILLS: SkillBatch[] = [
  { title: "公司營運", count: 6,
    summary: "例如：開箱引導、平台連線檢查、聊天接單與需求轉派、季度目標與每週追蹤，以及建立資料庫看板、登記工作產出。" },
  { title: "行政與廣告", count: 2,
    summary: "例如：整理收支、訂閱費與報價單草稿，以及準備廣告文案與預算；不代為付款，廣告經你核准才開啟。" },
  { title: "市場與企劃", count: 5,
    summary: "例如：分析目標客群、整理潛在客戶、撰寫開發訊息草稿、課程銷講稿與專欄，以及規劃短影音口播和剪輯流程。" },
  { title: "影片與設計", count: 11,
    summary: "例如：劇本撰寫與結構分析、分鏡與角色設定、AI 短劇規劃、文字與圖片生影片的畫面描述、多段影片連貫、商品視覺，以及電商詳情頁圖文。" },
  { title: "開發客戶", count: 3,
    summary: "例如：從公開資料尋找潛在客戶、撰寫個人化開發信草稿，以及安排後續跟進草稿；經你同意才寄出，對方回覆就停止跟進。" },
];

/** 比較表：[項目, 初階, 進階]。價格列與購買列在元件內處理。 */
export const COMPARE_ROWS: [string, string, string][] = [
  ["適合", "想先讓 AI 員工幫忙經營社群", "社群之外，還要開發客戶、做影片、電商圖、廣告"],
  ["隨方案提供的平台版本", "GrokBot 版（PDF＋ZIP）", "GrokBot＋Claude Code 兩版（各附 PDF＋ZIP），同價全包"],
  ["流程", "流程 0–6（7 個）", "流程 0–12（13 個）"],
  ["技能", "17 個", "44 個"],
  ["部門", "1 個行銷部（包含社群小編部與客服）", "3 個部門"],
  ["管理架構", "總經理底下有個人助理與行銷部", "總經理直帶個人助理與治理審查員，底下分 3 個部門"],
  ["AI 員工", "7–14 位：固定 7 位，再加平台小組", "22–29 位，依平台配置變動，另有選配角色"],
  ["提示詞", "28 段", "包含初階內容，另附進階流程提示詞；未列固定總段數"],
  ["能完成的工作", "找題材、生圖、寫文、排程、回文、整理私訊與數據調整建議", "初階全部工作＋客戶開發、影片、電商詳情頁、市場分析與廣告流程"],
  ["教材示範的工具", "4 個；書內有推薦工具，也可依需求串接自己的系統", "6 個；書內有推薦工具，也可依需求串接自己的系統"],
  ["圖文教學 PDF", "90 頁", "168 頁"],
  ["其他平台怎麼用", "有，提供替代串接做法", "有，提供替代串接做法"],
  ["內容更新", "—", "持續更新，更新後的版本也會同步寄給已購買進階版的買家"],
];

export const GET_ITEMS: [string, string, string][] = [
  ["①", "圖文教學 PDF", "給你看的，一步一頁，每頁印上你的授權 email。"],
  ["②", "交給 AI 帶你做.txt", "最省事：讓你的 AI 一步一步帶你做。"],
  ["③", "給 AI 讀的資料", "技能檔和提示詞，給 AI 讀的，你不用自己打開。"],
];

/** ld：給 FAQPage 結構化資料；佔位答案為 null，不放進去。 */
export const FAQ: { q: string; a: string; ld: boolean }[] = [
  { q: "為什麼 AI 員工人數不是固定的？", a: "初階版固定 7 位，每經營一個社群平台多建 2 位；有 Facebook 或 Instagram 時再多 1 位共用角色。例如只經營 Threads 是 9 位；經營 Threads、Instagram、Facebook 是 14 位。初階為 1 個行銷部、7–14 位；進階為 3 個部門、22–29 位，另有選配角色。這些是依教材建立的 AI 工作角色，不是真人員工；實際配置依平台與需求調整，對外發文、回覆、寄信與廣告仍須依核准流程執行。", ld: true },
  { q: "一個價格包含哪兩種版本？", a: "進階版一次購買，即可取得所選語言的 GrokBot 與 Claude Code 兩種平台版本，各附 PDF 操作手冊與 ZIP 檔案，不必分開購買。初階版提供 GrokBot 版。這裡的「兩版」是指平台版本，不是合併初階與進階，也不代表同時購買中英文。AI 平台訂閱與第三方工具費用另計。", ld: true },
  { q: "除了這一包，還要花什麼錢？", a: "AI 平台與第三方串接工具的訂閱費或用量費須另付，以各平台規定為準。教材內提供推薦工具，也可依需求串接自己的系統。每次生圖前員工會先報價，你同意才生。", ld: true },
  { q: "AI 員工會不會自己亂發文、亂回訊息？", a: "這一包的技能都寫明：發文、回覆、寄信、開廣告一律先出草稿，你說「可以」才送出。剛開始建議每一則都看過再核准。", ld: true },
  { q: "GrokBot、Claude、Codex 都可以使用嗎？", a: "可以，GrokBot（推薦）／Claude／Codex 皆可使用。技能檔是通用格式，教材以 GrokBot 示範；「建員工」「排程」及第三方串接需依各平台支援的功能與授權調整，不代表所有平台的操作完全相同。AI 平台與第三方工具費用另計。", ld: true },
  { q: "可以分享給朋友嗎？", a: "授權限購買者本人或其公司內部使用，不可轉售、轉傳或公開分享。", ld: true },
  { q: "可以退款嗎？", a: "數位商品一經售出，恕不退款。", ld: true },
  { q: "生成圖片、影片，需要分別訂閱很多模型嗎？", a: "教材會介紹支援 600+ AI 模型的整合平台，涵蓋圖片、影片生成等需求，讓 AI 員工透過串接選用全球頂尖模型，不必逐一訂閱各家模型服務。依任務比較價格與效果，用更划算的成本完成創作。模型平台須自行註冊，使用費不包含在員工包售價中；實際模型數量、可用範圍與計費方式以平台當時公告為準，生成前請先確認報價。", ld: true },
  { q: "買了員工包，還需要上課嗎？", a: "兩者解決不同需求。員工包讓已有 AI 工具基礎、願意自行設定的人，拿現成的工作規則與技能開始實作；課程則可依你的學習目標，幫助你循序理解原理、學會設計與調整自己的系統。你可以先實作，再針對想深入的主題學習，兩者不是互相取代。員工包不包含課程權益、客製導入或代操服務，課程實際內容依各方案說明。", ld: true },
];

export const FOOTER_LINES = [
  "© AI大學 noncodingai.com｜本頁為試讀內容，圖片含浮水印，禁止轉載。",
  "本頁提及的平台與工具名稱為各自公司的商標，本產品與這些公司沒有合作或背書關係。",
  "價格與平台規定以各官網為準（查詢日期 2026-11）。",
];
