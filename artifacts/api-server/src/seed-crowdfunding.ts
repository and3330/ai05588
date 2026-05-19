import { db } from "@workspace/db";
import { crowdfundingCampaignsTable, crowdfundingPlansTable } from "@workspace/db/schema";
import { and, eq, notInArray } from "drizzle-orm";

const AI_VIDEO_CAMPAIGN = {
  slug: "ai-video",
  title: "【AI 影音實戰】從零打造高質感商業影片",
  subtitle: "10 堂完整直播+錄播課程 · AI 大學限定募資優惠",
  targetCount: 100,
  baseCount: 120,
  deadline: new Date("2026-06-30T23:59:59"),
  originalPrice: 26900,
  currency: "TWD",
  productMatch: "ai-video",
};

const AI_VIDEO_PLANS = [
  {
    code: "ai-video-single",
    title: "單堂課程",
    description: "一個人輕鬆入手，掌握 AI 影音實戰",
    price: 5980,
    originalPrice: 26900,
    badge: "募資優惠價",
    sortOrder: 1,
    grantsCourseCodes: ["ai-video"],
    features: [
      "10 堂完整課程（直播+錄播）",
      "終身學員社群",
      "AI 影音工具完整指南",
      "作業點評與回饋",
    ],
  },
  {
    code: "ai-video-bundle",
    title: "加碼優惠包",
    description: "AI 影音實戰課 ＋ 商用 SKILL 包下載（價值 NT$3,000）",
    price: 6888,
    originalPrice: 29900,
    badge: "限量加贈",
    sortOrder: 2,
    grantsCourseCodes: ["ai-video"],
    features: [
      "10 堂完整課程",
      "商用 SKILL 包下載（價值 NT$3,000）",
      "AI 影音工具完整指南",
      "終身學員社群",
    ],
  },
  {
    code: "ai-video-startup",
    title: "AI 創業套餐",
    description: "AI 影音實戰 ＋ AI 創業家 Vibecoding 雙課程合購",
    price: 9980,
    originalPrice: 52700,
    badge: "最划算",
    sortOrder: 3,
    grantsCourseCodes: ["ai-video", "vibecoding"],
    features: [
      "AI 影音實戰（10 堂課，原價 NT$26,900）",
      "AI 創業家 Vibecoding（原價 NT$25,800）",
      "兩套課程終身觀看",
      "終身學員社群",
    ],
  },
];

export async function seedCrowdfunding() {
  try {
    const existing = await db
      .select({ id: crowdfundingCampaignsTable.id })
      .from(crowdfundingCampaignsTable)
      .where(eq(crowdfundingCampaignsTable.slug, AI_VIDEO_CAMPAIGN.slug))
      .limit(1);

    let campaignId: number;
    if (existing.length > 0) {
      campaignId = existing[0].id;
      // Refresh campaign-level meta (idempotent)
      await db
        .update(crowdfundingCampaignsTable)
        .set({
          title: AI_VIDEO_CAMPAIGN.title,
          subtitle: AI_VIDEO_CAMPAIGN.subtitle,
          originalPrice: AI_VIDEO_CAMPAIGN.originalPrice,
          productMatch: AI_VIDEO_CAMPAIGN.productMatch,
          updatedAt: new Date(),
        })
        .where(eq(crowdfundingCampaignsTable.id, campaignId));
    } else {
      const [inserted] = await db
        .insert(crowdfundingCampaignsTable)
        .values(AI_VIDEO_CAMPAIGN)
        .returning({ id: crowdfundingCampaignsTable.id });
      campaignId = inserted.id;
      console.log(`[seed-crowdfunding] Created campaign "${AI_VIDEO_CAMPAIGN.slug}" (id=${campaignId})`);
    }

    // Upsert each plan (insert if missing, update content otherwise)
    for (const plan of AI_VIDEO_PLANS) {
      const existingPlan = await db
        .select({ id: crowdfundingPlansTable.id })
        .from(crowdfundingPlansTable)
        .where(eq(crowdfundingPlansTable.code, plan.code))
        .limit(1);
      if (existingPlan.length === 0) {
        await db.insert(crowdfundingPlansTable).values({
          campaignId,
          ...plan,
          isActive: true,
        });
        console.log(`[seed-crowdfunding] Created plan "${plan.code}"`);
      } else {
        await db
          .update(crowdfundingPlansTable)
          .set({
            campaignId,
            title: plan.title,
            description: plan.description,
            price: plan.price,
            originalPrice: plan.originalPrice,
            badge: plan.badge,
            features: plan.features,
            grantsCourseCodes: plan.grantsCourseCodes,
            sortOrder: plan.sortOrder,
            isActive: true,
            updatedAt: new Date(),
          })
          .where(eq(crowdfundingPlansTable.id, existingPlan[0].id));
      }
    }

    // Deactivate any other plans on this campaign that are no longer in the
    // canonical list. Soft (isActive=false) so order history stays valid.
    const canonicalCodes = AI_VIDEO_PLANS.map((p) => p.code);
    await db
      .update(crowdfundingPlansTable)
      .set({ isActive: false, updatedAt: new Date() })
      .where(
        and(
          eq(crowdfundingPlansTable.campaignId, campaignId),
          notInArray(crowdfundingPlansTable.code, canonicalCodes),
        ),
      );
  } catch (err) {
    console.error("[seed-crowdfunding] failed:", err);
  }
}
