import { db } from "../src/index";
import { lessonsTable, lessonContentsTable } from "./schema/lessons";

const LESSONS_DATA = [
  {
    slug: "lesson-1",
    lessonNumber: 1,
    title: "AI 時代正在淘汰誰？你現在在哪個位置",
    summary: "了解 AI 浪潮對職場的衝擊，找到你目前的定位，並制定你的轉型行動計畫。這堂課將幫助你看清現實、認識機會，並邁出第一步。",
    duration: "45 分鐘",
    unlocked: true,
  },
  { slug: "lesson-2", lessonNumber: 2, title: "一人公司的商業模式設計", summary: "學習如何用 AI 設計低成本、高效率的一人公司商業模式。", duration: "50 分鐘", unlocked: false },
  { slug: "lesson-3", lessonNumber: 3, title: "AI 工具總覽與核心操作", summary: "掌握 ChatGPT、Claude、Gemini 等主流 AI 工具的特性與使用技巧。", duration: "55 分鐘", unlocked: false },
  { slug: "lesson-4", lessonNumber: 4, title: "Prompt 工程：讓 AI 聽懂你的話", summary: "學會撰寫精準的 Prompt 指令，讓 AI 產出專業級內容。", duration: "50 分鐘", unlocked: false },
  { slug: "lesson-5", lessonNumber: 5, title: "AI 自動化工作流程設計", summary: "結合 Zapier、Make 與 AI，打造 24 小時自動化工作流程。", duration: "60 分鐘", unlocked: false },
  { slug: "lesson-6", lessonNumber: 6, title: "AI 內容創作與品牌經營", summary: "用 AI 批量產出圖文、短影音、部落格內容，建立個人品牌。", duration: "55 分鐘", unlocked: false },
  { slug: "lesson-7", lessonNumber: 7, title: "AI 客服與銷售自動化", summary: "建立 AI 聊天機器人，自動回覆客戶、跟進銷售流程。", duration: "50 分鐘", unlocked: false },
  { slug: "lesson-8", lessonNumber: 8, title: "無代碼網站與產品頁建置", summary: "不寫程式也能建立專業網站、銷售頁與收款系統。", duration: "60 分鐘", unlocked: false },
  { slug: "lesson-9", lessonNumber: 9, title: "數據分析與決策優化", summary: "用 AI 分析數據、追蹤指標，做出更精準的商業決策。", duration: "45 分鐘", unlocked: false },
  { slug: "lesson-10", lessonNumber: 10, title: "被動收入產品設計", summary: "設計數位產品、線上課程、模板，建立被動收入來源。", duration: "55 分鐘", unlocked: false },
  { slug: "lesson-11", lessonNumber: 11, title: "規模化與外包策略", summary: "學習如何用 AI 輔助管理外包團隊，擴大營運規模。", duration: "50 分鐘", unlocked: false },
  { slug: "lesson-12", lessonNumber: 12, title: "實戰專案：打造你的自動賺錢系統", summary: "整合所有所學，完成你的一人公司自動賺錢系統部署。", duration: "75 分鐘", unlocked: false },
];

const LESSON_1_CONTENTS = [
  {
    type: "subtitle" as const,
    orderIndex: 1,
    title: "AI 正在重塑工作世界",
    body: "過去兩年，生成式 AI 的爆發已經改變了超過 80% 的知識工作者的日常。從文案撰寫、數據分析到客服回覆，AI 正以前所未有的速度取代重複性工作。這不是未來的預測——這是正在發生的現實。了解這場變革的規模，才能找到你的生存策略。",
    icon: "zap",
  },
  {
    type: "subtitle" as const,
    orderIndex: 2,
    title: "三種人的命運分歧",
    body: "在 AI 時代，職場人大致分成三類：被取代者（只做重複性工作）、共存者（學會用 AI 輔助現有工作）、和駕馭者（用 AI 打造全新的收入模式）。你目前在哪一類？這堂課將幫你判斷你的位置，並規劃從「共存者」升級為「駕馭者」的路徑。",
    icon: "users",
  },
  {
    type: "subtitle" as const,
    orderIndex: 3,
    title: "一人公司的黃金時代",
    body: "AI 讓一個人擁有過去需要一整個團隊才能完成的能力。從行銷、產品開發到客戶服務，AI 工具讓你一人搞定一切。這堂課的最終目標：讓你看見「一人公司」的可能性，並開始規劃屬於你的自動賺錢系統。",
    icon: "rocket",
  },
  {
    type: "keypoint" as const,
    orderIndex: 4,
    title: "90% 的重複性工作將被 AI 取代",
    body: "根據麥肯錫報告，到 2030 年全球約有 3.75 億人需要轉換職業。資料輸入、基礎翻譯、初級文案等工作正在快速消失。但同時，新的機會正在湧現——關鍵是你是否準備好了。",
    icon: "alert-triangle",
  },
  {
    type: "keypoint" as const,
    orderIndex: 5,
    title: "AI 不會取代人，但會用 AI 的人會取代不用的人",
    body: "真正的威脅不是 AI 本身，而是那些已經學會善用 AI 的競爭者。當你的同行用 AI 30 分鐘完成你 3 天的工作量時，差距已經無法彌補。學會駕馭 AI 不再是選修課——它是生存技能。",
    icon: "shield",
  },
  {
    type: "keypoint" as const,
    orderIndex: 6,
    title: "一人公司年營收突破百萬的案例越來越多",
    body: "從自動化電商、AI 內容創作到 SaaS 微產品，越來越多人靠 AI 工具單打獨鬥實現百萬營收。這些不是天才——他們只是比別人早一步掌握了正確的工具和方法。",
    icon: "trending-up",
  },
  {
    type: "keypoint" as const,
    orderIndex: 7,
    title: "你的第一步：定位自己在 AI 光譜上的位置",
    body: "完成這堂課後，你需要誠實回答三個問題：你目前的工作有多少比例可以被 AI 取代？你已經在使用哪些 AI 工具？你願意投入多少時間學習新技能？這就是你的起點。",
    icon: "compass",
  },
  {
    type: "keypoint" as const,
    orderIndex: 8,
    title: "建立你的「AI 技能地圖」",
    body: "知道自己在哪裡之後，下一步是規劃路線。我們會在作業中引導你建立個人的 AI 技能地圖——標出你已經會的、需要學的、和可以立即開始實踐的技能，為接下來 11 堂課打好基礎。",
    icon: "map",
  },
];

async function seed() {
  console.log("Seeding lessons...");

  for (const lesson of LESSONS_DATA) {
    const [inserted] = await db
      .insert(lessonsTable)
      .values(lesson)
      .onConflictDoNothing()
      .returning();

    if (inserted && lesson.slug === "lesson-1") {
      for (const content of LESSON_1_CONTENTS) {
        await db
          .insert(lessonContentsTable)
          .values({ ...content, lessonId: inserted.id })
          .onConflictDoNothing();
      }
    }
  }

  console.log("Seeding complete.");
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  });
