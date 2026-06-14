import { db } from "@workspace/db";
import { lessonsTable, lessonContentsTable, coursesTable } from "@workspace/db/schema";
import { eq, sql, isNull } from "drizzle-orm";

const LESSONS = [
  {
    slug: "lesson-1", lessonNumber: 1,
    title: "AI 時代正在淘汰誰？你現在在哪個位置",
    summary: "了解 AI 浪潮對職場的衝擊，找到你目前的定位，並制定你的轉型行動計畫。這堂課將幫助你看清現實、認識機會，並邁出第一步。",
    duration: "45 分鐘", unlocked: true,
    vimeoUrl: "https://vimeo.com/1169875844?fl=ml&fe=ec",
  },
  {
    slug: "lesson-2", lessonNumber: 2,
    title: "AI 創業家的商業模式設計",
    summary: "學習如何用 AI 設計低成本、高效率的創業商業模式。",
    duration: "50 分鐘", unlocked: true,
  },
  {
    slug: "lesson-3", lessonNumber: 3,
    title: "打造你的人生故事，建立信任感",
    summary: "感動公式 · 六個自我介紹元素 · AI整理故事 · 官網靈魂素材，完成你的完整自我介紹故事稿。",
    duration: "55 分鐘", unlocked: false,
  },
  {
    slug: "lesson-4", lessonNumber: 4,
    title: "素材變官網文案",
    summary: "首頁標題 · 關於我 · 服務介紹 · 行動呼籲 · AI 一鍵產出完整官網文案。",
    duration: "50 分鐘", unlocked: false,
  },
  {
    slug: "lesson-5", lessonNumber: 5,
    title: "認識 Replit，生出第一頁",
    summary: "註冊帳號 · 認識介面 · AI 指令實操 · 生出你的第一個網頁。",
    duration: "50 分鐘", unlocked: false,
  },
  {
    slug: "lesson-6", lessonNumber: 6,
    title: "打造完整個人官網",
    summary: "Landing Page · 商品頁 · 課程頁 · 關於我頁面完整建置。",
    duration: "60 分鐘", unlocked: false,
  },
  {
    slug: "lesson-7", lessonNumber: 7,
    title: "金流串接，開始收錢",
    summary: "信用卡 / LINE Pay / Stripe · 註冊→付款→成為會員完整流程。",
    duration: "55 分鐘", unlocked: false,
  },
  {
    slug: "lesson-8", lessonNumber: 8,
    title: "會員系統，自動化流程",
    summary: "會員等級設計 · 自動開通權限 · 點數回饋 · 自動化營運流程。",
    duration: "60 分鐘", unlocked: false,
  },
  {
    slug: "lesson-9", lessonNumber: 9,
    title: "SEO 流量系統｜免費客戶入口",
    summary: "收錄邏輯 · 關鍵字佈局 · AI文章批量生產 · 長期免費流量。",
    duration: "50 分鐘", unlocked: false,
  },
  {
    slug: "lesson-10", lessonNumber: 10,
    title: "GTM 數據追蹤｜客戶行為分析",
    summary: "點擊／註冊／成交追蹤 · 找出轉換斷點 · 數據化決策。",
    duration: "45 分鐘", unlocked: false,
  },
  {
    slug: "lesson-11", lessonNumber: 11,
    title: "META 廣告實戰｜精準流量獲取",
    summary: "冷流量／熱流量／再行銷架構 · AI輔助廣告文案。",
    duration: "55 分鐘", unlocked: false,
  },
  {
    slug: "lesson-12", lessonNumber: 12,
    title: "成交心理學｜流量轉換訂單",
    summary: "銷售頁優化 · 信任建立機制 · 成交話術 · 訂單轉換。",
    duration: "50 分鐘", unlocked: false,
  },
  {
    slug: "lesson-13", lessonNumber: 13,
    title: "自動化成交系統｜LINE + ManyChat",
    summary: "LINE官方帳號 · ManyChat基礎設定 · 自動回覆與成交流程，打造24小時自動成交。",
    duration: "55 分鐘", unlocked: false,
  },
  {
    slug: "lesson-14", lessonNumber: 14,
    title: "ManyChat AI 進階｜打造你的專屬 AI 助理",
    summary: "文字聊天API · 生成圖片API · 大語言系統建立知識庫，打造會說話、會生圖、會賣東西的AI助理。",
    duration: "60 分鐘", unlocked: false,
  },
  {
    slug: "lesson-15", lessonNumber: 15,
    title: "用 AI + 剪映製作你的第一支影片",
    summary: "故事→腳本→AI生圖→剪映剪輯→字幕配樂→發佈短影音。",
    duration: "55 分鐘", unlocked: false,
  },
  {
    slug: "lesson-16", lessonNumber: 16,
    title: "內容複利系統｜一份內容十個平台",
    summary: "AI批量產出 · 多平台分發 · 長效流量滾雪球，持續曝光不費力。",
    duration: "50 分鐘", unlocked: false,
  },
  {
    slug: "lesson-17", lessonNumber: 17,
    title: "AI 創業閉環｜打造你的自動賺錢機器",
    summary: "流量→成交→回購→放大 · 長期營運與擴張策略，完成完整商業閉環。",
    duration: "75 分鐘", unlocked: false,
  },
];

const LESSON_1_CONTENTS = [
  {
    type: "subtitle" as const, orderIndex: 1,
    title: "AI 正在重塑工作世界",
    body: "過去兩年，生成式 AI 的爆發已經改變了超過 80% 的知識工作者的日常。從文案撰寫、數據分析到客服回覆，AI 正以前所未有的速度取代重複性工作。這不是未來的預測——這是正在發生的現實。了解這場變革的規模，才能找到你的生存策略。",
    icon: "zap",
  },
  {
    type: "subtitle" as const, orderIndex: 2,
    title: "三種人的命運分歧",
    body: "在 AI 時代，職場人大致分成三類：被取代者（只做重複性工作）、共存者（學會用 AI 輔助現有工作）、和駕馭者（用 AI 打造全新的收入模式）。你目前在哪一類？這堂課將幫你判斷你的位置，並規劃從「共存者」升級為「駕馭者」的路徑。",
    icon: "users",
  },
  {
    type: "subtitle" as const, orderIndex: 3,
    title: "AI 創業家的黃金時代",
    body: "AI 讓一個人擁有過去需要一整個團隊才能完成的能力。從行銷、產品開發到客戶服務，AI 工具讓你一人搞定一切。這堂課的最終目標：讓你看見「AI 創業家」的可能性，並開始規劃屬於你的自動賺錢系統。",
    icon: "rocket",
  },
  {
    type: "keypoint" as const, orderIndex: 4,
    title: "90% 的重複性工作將被 AI 取代",
    body: "根據麥肯錫報告，到 2030 年全球約有 3.75 億人需要轉換職業。資料輸入、基礎翻譯、初級文案等工作正在快速消失。但同時，新的機會正在湧現——關鍵是你是否準備好了。",
    icon: "alert-triangle",
  },
  {
    type: "keypoint" as const, orderIndex: 5,
    title: "AI 不會取代人，但會用 AI 的人會取代不用的人",
    body: "真正的威脅不是 AI 本身，而是那些已經學會善用 AI 的競爭者。當你的同行用 AI 30 分鐘完成你 3 天的工作量時，差距已經無法彌補。學會駕馭 AI 不再是選修課——它是生存技能。",
    icon: "shield",
  },
  {
    type: "keypoint" as const, orderIndex: 6,
    title: "AI 創業家年營收突破百萬的案例越來越多",
    body: "從自動化電商、AI 內容創作到 SaaS 微產品，越來越多人靠 AI 工具單打獨鬥實現百萬營收。這些不是天才——他們只是比別人早一步掌握了正確的工具和方法。",
    icon: "trending-up",
  },
  {
    type: "keypoint" as const, orderIndex: 7,
    title: "你的第一步：定位自己在 AI 光譜上的位置",
    body: "完成這堂課後，你需要誠實回答三個問題：你目前的工作有多少比例可以被 AI 取代？你已經在使用哪些 AI 工具？你願意投入多少時間學習新技能？這就是你的起點。",
    icon: "compass",
  },
  {
    type: "keypoint" as const, orderIndex: 8,
    title: "建立你的「AI 技能地圖」",
    body: "知道自己在哪裡之後，下一步是規劃路線。我們會在作業中引導你建立個人的 AI 技能地圖——標出你已經會的、需要學的、和可以立即開始實踐的技能，為接下來的課程打好基礎。",
    icon: "map",
  },
];

const LESSON_2_CONTENTS = [
  {
    type: "keypoint" as const, orderIndex: 1,
    title: "詢問的Prompt",
    body: "請幫我規劃好，我需要用到 Replit AI 去幫我做一個個人的官方網站。\n\n就我的商業模式來說，你覺得我現在需要什麼樣子的商業模式，來優化我自己的整個商業系統，並且能幫我賺到錢？",
    icon: null,
  },
];

export async function seedLessons() {
  try {
    const existingLessons = await db.select().from(lessonsTable);
    const existingByNum = new Map(existingLessons.map((l) => [l.lessonNumber, l]));

    let inserted = 0;
    let updated = 0;

    for (const lesson of LESSONS) {
      const existing = existingByNum.get(lesson.lessonNumber);
      const tierRequired: "starter" | "full" =
        lesson.lessonNumber <= 12 ? "starter" : "full";

      if (!existing) {
        const [row] = await db
          .insert(lessonsTable)
          .values({ ...lesson, tierRequired })
          .returning({ id: lessonsTable.id });

        if (lesson.lessonNumber === 1) {
          await db.insert(lessonContentsTable).values(
            LESSON_1_CONTENTS.map((c) => ({ ...c, lessonId: row.id }))
          );
        }
        if (lesson.lessonNumber === 2) {
          await db.insert(lessonContentsTable).values(
            LESSON_2_CONTENTS.map((c) => ({ ...c, lessonId: row.id }))
          );
        }
        inserted++;
      }
      // NOTE: tier_required is admin-managed via the lesson editor. The seed only
      // sets it on first insert (bootstrap) and must NOT overwrite it on existing
      // lessons — admin reordering decouples lesson_number from this seed's
      // position-based mapping, so clobbering here would mis-tier reordered lessons.
    }

    if (inserted > 0 || updated > 0) {
      console.log(`Seed: inserted ${inserted}, updated ${updated} lessons`);
    } else {
      console.log(`Seed: all ${LESSONS.length} lessons up to date`);
    }

    const [vibe] = await db
      .select({ id: coursesTable.id })
      .from(coursesTable)
      .where(eq(coursesTable.slug, "vibecoding"))
      .limit(1);

    if (vibe) {
      const backfilled = await db
        .update(lessonsTable)
        .set({ courseId: vibe.id })
        .where(isNull(lessonsTable.courseId))
        .returning({ id: lessonsTable.id });
      if (backfilled.length > 0) {
        console.log(`Seed: backfilled courseId=vibecoding on ${backfilled.length} unassigned lessons`);
      }
    }
  } catch (err) {
    console.error("seedLessons error:", err);
  }
}
