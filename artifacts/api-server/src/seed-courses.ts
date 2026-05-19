import { db } from "@workspace/db";
import { coursesTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";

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
