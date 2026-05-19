import { db } from "@workspace/db";
import { crowdfundingCampaignsTable, crowdfundingPlansTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";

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
    title: "單套課程・募資優惠價",
    description: "一個人輕鬆入手，掌握 AI 影音實戰",
    price: 5980,
    badge: "最熱門",
    sortOrder: 1,
    features: [
      "10 堂完整課程（直播+錄播）",
      "終身學員社群",
      "AI 影音工具完整指南",
      "作業點評與回饋",
    ],
  },
  {
    code: "ai-video-double",
    title: "雙人團購・最划算",
    description: "揪好友一起學，每人省更多",
    price: 9980,
    badge: "省 NT$1,980",
    sortOrder: 2,
    features: [
      "2 套完整課程（可分享給朋友）",
      "2 個獨立帳號",
      "終身學員社群",
      "平均每人僅 NT$4,990",
    ],
  },
  {
    code: "ai-video-gift",
    title: "課程＋AI 素材包・加碼贈",
    description: "加贈獨家 AI 素材包與範本庫",
    price: 6888,
    badge: "限量加贈",
    sortOrder: 3,
    features: [
      "10 堂完整課程",
      "獨家 AI 素材包（價值 NT$2,000）",
      "商用範本庫",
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
    } else {
      const [inserted] = await db
        .insert(crowdfundingCampaignsTable)
        .values(AI_VIDEO_CAMPAIGN)
        .returning({ id: crowdfundingCampaignsTable.id });
      campaignId = inserted.id;
      console.log(`[seed-crowdfunding] Created campaign "${AI_VIDEO_CAMPAIGN.slug}" (id=${campaignId})`);
    }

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
        });
        console.log(`[seed-crowdfunding] Created plan "${plan.code}"`);
      }
    }
  } catch (err) {
    console.error("[seed-crowdfunding] failed:", err);
  }
}
