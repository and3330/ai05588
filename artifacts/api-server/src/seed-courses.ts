import { db } from "@workspace/db";
import { coursesTable } from "@workspace/db/schema";

const CANONICAL_COURSES = [
  {
    slug: "vibecoding",
    title: "AI 創業家 Vibecoding",
    subtitle: "用自然語言 + AI 工具打造你的第一個賺錢系統",
    description: "完整的 AI 創業實戰課程，從零到一帶你打造可變現的 AI 產品。",
    comingSoon: false,
    comingSoonMessage: null as string | null,
    sortOrder: 1,
  },
  {
    slug: "ai-video",
    title: "AI 影音實戰",
    subtitle: "從零打造高質感商業影片",
    description: "10 堂完整直播+錄播課程，學會用 AI 工具產出商業等級的影音作品。",
    comingSoon: true,
    comingSoonMessage:
      "課程內容準備中，預計於 2026 年 7 月上線。已購買的學員將自動獲得觀看權限。",
    sortOrder: 2,
  },
];

export async function seedCourses(writer: Pick<typeof db, "insert"> = db) {
  try {
    // Insert once so publishing creates the same course; future admin edits win.
    await writer.insert(coursesTable).values({
      slug: "ai-staff-gorkbot",
      title: "AI 超級員工｜打造你的第一支 AI 數位軍團",
      subtitle: "一人指揮 AI 大軍，從埋頭苦幹到帶隊開賺！",
      description: "Zoom 中文一日實戰課，台北時間 09:30–16:30。從商業模式、AI 員工工作說明書到任務流程，規劃未來 30–90 天的短期目標；直播後提供後台影音學習。",
      landingUrl: "/physical-classes",
      coverImageUrl: "/images/ai-staff-banner.webp",
      comingSoon: true,
      comingSoonMessage: "直播梯次與影音課程準備中，請以報名頁公告為準。",
      sortOrder: 3,
      isActive: true,
    }).onConflictDoNothing({ target: coursesTable.slug });
    // AI 小學 (sold as 幼幼班 until 2026-12-27; see renameStarterCourse): the first of the three stages. Created unopened and with no sale plan;
    // units, plans and the opening are set in the course centre.
    await writer.insert(coursesTable).values({
      slug: "ai-starter",
      title: "AI 小學｜全齡學AI的入門必修課",
      subtitle: "全年齡都能上，一支手機就能學",
      description: "14 支短影片，從 AI 名詞、ChatGPT、Canva、CapCut、NotebookLM 四個工具到 5 個實作，最後用 AI 創意工坊做出你自己的第一支 AI 影片。",
      landingUrl: "/course/ai-starter",
      coverImageUrl: "/images/ai-starter-cover.svg",
      comingSoon: true,
      comingSoonMessage: "課程內容準備中，開課時間請以課程介紹頁公告為準。",
      sortOrder: 0,
      isActive: true,
    }).onConflictDoNothing({ target: coursesTable.slug });
    // AI 大學中學班: sold on /seminar-offer. Lessons are added in the course centre as they are ready.
    await writer.insert(coursesTable).values({
      slug: "ai-middle",
      title: "AI大學中學班｜用 AI 助理做出你的第一個網頁",
      subtitle: "線上課搭配實體課，做出自己的一頁式網站",
      description: "線上課程搭配一堂實體課，跟著老師用 AI 助理做出自己的一頁式網站。",
      landingUrl: "/seminar-offer",
      comingSoon: true,
      comingSoonMessage: "線上課程陸續開放。已報名的學員會自動取得觀看權限，實體課請到「選課與報名」選日期。",
      sortOrder: 1,
      isActive: true,
      // Off by default for this course: an add-on price would undercut its own price.
      crossCourseUpsellEnabled: false,
    }).onConflictDoNothing({ target: coursesTable.slug });
    // Existing titles and publication settings belong to the administrator.
    for (const c of CANONICAL_COURSES) {
        await writer.insert(coursesTable).values({
          slug: c.slug,
          title: c.title,
          subtitle: c.subtitle,
          description: c.description,
          comingSoon: c.comingSoon,
          comingSoonMessage: c.comingSoonMessage,
          sortOrder: c.sortOrder,
          isActive: true,
        }).onConflictDoNothing({ target: coursesTable.slug });
    }
  } catch (err) {
    console.error("[seed-courses] failed:", err);
  }
}
