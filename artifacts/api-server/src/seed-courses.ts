import { db } from "@workspace/db";
import { coursesTable } from "@workspace/db/schema";
import { and, eq, inArray } from "drizzle-orm";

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

export async function seedCourses() {
  try {
    // Insert once so publishing creates the same course; future admin edits win.
    await db.insert(coursesTable).values({
      slug: "ai-staff-gorkbot",
      title: "AI 超級主理人｜打造你的第一支 AI 數位軍團",
      subtitle: "一人指揮 AI 大軍，從埋頭苦幹到帶隊開賺！",
      description: "Zoom 中文一日實戰課，台北時間 09:30–16:30。從商業模式、AI 員工工作說明書到任務流程，規劃未來 30–90 天的短期目標；直播後提供後台影音學習。",
      landingUrl: "/physical-classes",
      coverImageUrl: "/images/ai-staff-banner.webp",
      comingSoon: true,
      comingSoonMessage: "直播梯次與影音課程準備中，請以報名頁公告為準。",
      sortOrder: 3,
      isActive: true,
    }).onConflictDoNothing({ target: coursesTable.slug });
    // Rename the previous seeded name only; preserve subsequent admin overrides.
    await db.update(coursesTable).set({
      title: "AI 超級主理人｜打造你的第一支 AI 數位軍團",
      subtitle: "一人指揮 AI 大軍，從埋頭苦幹到帶隊開賺！",
      updatedAt: new Date(),
    }).where(and(eq(coursesTable.slug, "ai-staff-gorkbot"), inArray(coursesTable.title, [
      "AI員工印刷術｜GORKBOT軍團一日實戰班",
      "AI員工印鈔術｜GORKBOT軍團一日實戰班",
    ])));
    for (const c of CANONICAL_COURSES) {
      const [existing] = await db
        .select({ id: coursesTable.id })
        .from(coursesTable)
        .where(eq(coursesTable.slug, c.slug))
        .limit(1);
      if (existing) {
        // Refresh title/subtitle/description/coming-soon meta — preserve admin
        // overrides to coverImageUrl / landingUrl / isActive / sortOrder by
        // NOT touching them here.
        await db
          .update(coursesTable)
          .set({
            title: c.title,
            subtitle: c.subtitle,
            description: c.description,
            comingSoon: c.comingSoon,
            comingSoonMessage: c.comingSoonMessage,
            updatedAt: new Date(),
          })
          .where(eq(coursesTable.id, existing.id));
      } else {
        await db.insert(coursesTable).values({
          slug: c.slug,
          title: c.title,
          subtitle: c.subtitle,
          description: c.description,
          comingSoon: c.comingSoon,
          comingSoonMessage: c.comingSoonMessage,
          sortOrder: c.sortOrder,
          isActive: true,
        });
        console.log(`[seed-courses] created course "${c.slug}"`);
      }
    }
  } catch (err) {
    console.error("[seed-courses] failed:", err);
  }
}
