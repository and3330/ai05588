import { PHYSICAL_CLASSES_BANNER } from "./physicalClassesBanner";

/**
 * Content of the academy home (/academy). Prices and student counts are never
 * written here: the page reads them from the public API so they cannot go stale.
 */

export type AcademyFormat = "online" | "live" | "free";

export const FORMAT_LABEL: Record<AcademyFormat, string> = {
  online: "線上課",
  live: "實體・直播",
  free: "免費體驗",
};

export type Department = {
  id: "founder" | "operator" | "video" | "starter";
  name: string;
  tagline: string;
  forWho: string;
  outcomes: string[];
  href: string;
  image: string;
  /** Slug for /api/course-stats/:slug. */
  courseSlug: string;
};

export const DEPARTMENTS: Department[] = [
  {
    id: "founder",
    name: "AI 創業家",
    tagline: "打造你的第一個賺錢系統",
    forWho: "想把想法變成產品的創業者、接案者、個人品牌",
    outcomes: ["商業模式設計", "無代碼建站與金流", "AI 自動成交流程"],
    href: "/",
    image: "https://ictapro.b-cdn.net/ChatGPT%20Image%202026%E5%B9%B49%E6%9C%8816%E6%97%A5%20%E4%B8%8A%E5%8D%8802_05_01.png",
    courseSlug: "vibecoding",
  },
  {
    id: "operator",
    name: "AI 超級主理人",
    tagline: "讓 AI 員工持續為你創造收入",
    forWho: "事情做不完的老闆、主管、一人公司",
    outcomes: ["建立 AI 員工", "設計 AI 工作流", "把重複工作交出去"],
    href: "/physical-classes",
    image: PHYSICAL_CLASSES_BANNER.src,
    courseSlug: "ai-staff-gorkbot",
  },
  {
    id: "video",
    name: "AI 商業影音課",
    tagline: "讓 AI 做出會成交的商業影片",
    forWho: "需要廣告片、社群短片、品牌影片的人",
    outcomes: ["AI 腳本與分鏡", "AI 配音與剪輯", "高轉換廣告影片"],
    href: "/course/ai-video",
    image: "https://ictapro.b-cdn.net/ChatGPT%20Image%202026%E5%B9%B45%E6%9C%8819%E6%97%A5%20%E4%B8%8B%E5%8D%8804_02_30.png",
    courseSlug: "ai-video",
  },
  // Kept last: the banner artwork and the student counts read the first three by position.
  {
    id: "starter",
    name: "AI 大學幼幼班",
    tagline: "全齡學 AI 的入門必修課",
    forWho: "AI 還不太會用的人、想教長輩或同事的人",
    outcomes: ["聽懂 AI 名詞", "四個手機工具", "第一支 AI 影片"],
    href: "/course/ai-starter",
    image: "/images/ai-starter-cover.svg",
    courseSlug: "ai-starter",
  },
];

export type PriceSource =
  | { kind: "product"; slug: string }
  | { kind: "staff" }
  | { kind: "free" }
  /** Price depends on the session; the card sends people to the page that lists them. */
  | { kind: "see"; label: string };

export type CatalogCourse = {
  id: string;
  department: Department["id"];
  title: string;
  summary: string;
  format: AcademyFormat;
  length: string;
  href: string;
  image: string;
  price: PriceSource;
  /** Slug for the enrolled-student count; omitted for free sessions. */
  statsSlug?: string;
};

const [founder, operator, video] = DEPARTMENTS;

export const CATALOG: CatalogCourse[] = [
  {
    id: "ai-starter",
    department: "starter",
    title: "AI大學幼幼班｜全齡學AI的入門必修課",
    summary: "從 AI 名詞、ChatGPT、Canva、CapCut、NotebookLM 到 5 個實作，用手機做出你的第一支 AI 影片。",
    format: "online",
    length: "14 支短影片",
    href: "/course/ai-starter",
    image: "/images/ai-starter-cover.svg",
    // Not on sale in the system yet, so the card only leads to the introduction page.
    price: { kind: "see", label: "看課程介紹" },
  },
  {
    id: "vibecoding",
    department: "founder",
    title: "AI創業家｜打造你的第一個賺錢系統",
    summary: "從商業模式、無代碼建站、金流到 AI 自動成交，一條龍做出能營運的事業。",
    format: "online",
    length: "17 堂課",
    href: "/",
    image: founder.image,
    price: { kind: "product", slug: "vibecoding" },
    statsSlug: "vibecoding",
  },
  {
    id: "ai-staff",
    department: "operator",
    title: "AI超級主理人｜讓AI員工持續為你創造收入",
    summary: "建立自己的 AI 員工與工作流，可選實體到場或線上直播，老師親自陪跑。",
    format: "live",
    length: "實體或線上直播",
    href: "/physical-classes",
    image: operator.image,
    price: { kind: "staff" },
    statsSlug: "ai-staff-gorkbot",
  },
  {
    id: "ai-video",
    department: "video",
    title: "AI商業影音課｜讓AI做出會成交的商業影片",
    summary: "腳本、配音、剪輯到上字幕，學會用 AI 產出廣告影片、社群短片與品牌故事。",
    format: "online",
    length: "10 堂直播＋錄播",
    href: "/course/ai-video",
    image: video.image,
    price: { kind: "product", slug: "ai-video" },
    statsSlug: "ai-video",
  },
  {
    id: "seminar",
    department: "founder",
    title: "AI 創業家免費線上說明會",
    summary: "30 分鐘看懂形象網站、自動收款、LINE Bot、AI 客服怎麼用 AI 做出來。",
    format: "free",
    length: "30 分鐘",
    href: "/seminar",
    image: founder.image,
    price: { kind: "free" },
  },
  {
    id: "ai-staff-trial",
    department: "operator",
    title: "AI 超級主理人免費體驗課",
    summary: "30 分鐘認識 AI 員工能替你做哪些事，再決定要不要上正式課。",
    format: "free",
    length: "30 分鐘",
    href: "/physical-classes",
    image: operator.image,
    price: { kind: "free" },
  },
  {
    id: "physical",
    department: "founder",
    title: "AI 創業家實作班（實體梯次）",
    summary: "到現場跟著做，當天把系統做出來。開放梯次與剩餘名額請看報名頁。",
    format: "live",
    length: "實體梯次",
    href: "/physical-classes/register",
    image: founder.image,
    price: { kind: "see", label: "查看梯次與價格" },
  },
];

export type Tool = { dept: string; name: string; what: string; href?: string };

/** The four systems students run their business on after the courses. */
export const TOOLBOX: Tool[] = [
  { dept: "內容部", name: "AI 創意工坊", what: "選人像、服裝、姿勢，一鍵生成整套寫真、圖片與影片。", href: "https://cmai-marker.com" },
  { dept: "社群部", name: "AI 客戶小鎮", what: "照你的品牌口吻寫貼文、排一週內容，核准後自動發布。" },
  { dept: "業務部", name: "SELLCASE 開賣啦", what: "錄一次說明會，天天自動開講、自動追蹤、自動成交。", href: "https://icta-webinar.com" },
  { dept: "營運部", name: "AI ERP", what: "報價、發票、收款、對帳、薪資，每筆收支都歸到專案。", href: "https://yubonerp.com" },
];

export const TOOLBOX_FLOW = ["做內容", "經營社群", "成交收款", "後台管帳"];

/** "Where do I start": one situation per course, in the order of the three stages. */
export const START_HERE: { stage: string; situation: string; department: Department["id"] }[] = [
  { stage: "第一階・會用", situation: "AI 還不太會用，頂多拿來問問問題。", department: "starter" },
  { stage: "第二階・做出來", situation: "AI 工具買了一堆，還沒做出屬於自己的東西。", department: "founder" },
  { stage: "第三階・交出去", situation: "已經有網站或系統，想讓 AI 接手每天的工作。", department: "operator" },
  { stage: "專修・影音", situation: "想靠影片接案、做內容，或幫產品拍廣告。", department: "video" },
];

/** Student stories, as told in the course briefings. Add one only when the student has agreed. */
export const STUDENT_STORIES: { who: string; course: string; story: string }[] = [
  { who: "島島永續柑仔店", course: "AI 創業家", story: "用 AI 做出自己的網站，再用這個網站向企業募到一台 150 萬的海廢教育胖卡。" },
  { who: "鴛姐", course: "AI 超級主理人", story: "現在每天跟一整排 AI 助理一起工作：程式助理、設計助理、報價助理、會計助理。她說：「真的好用。」" },
];
