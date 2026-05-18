import { Router } from "express";
import { eq, and, ilike, count } from "drizzle-orm";
import { db } from "@workspace/db";
import { crowdfundingCampaignsTable, crowdfundingPlansTable, ordersTable } from "@workspace/db/schema";

const router = Router();

router.get("/crowdfunding/:slug", async (req, res) => {
  const slug = req.params.slug;
  try {
    const [campaign] = await db
      .select()
      .from(crowdfundingCampaignsTable)
      .where(and(eq(crowdfundingCampaignsTable.slug, slug), eq(crowdfundingCampaignsTable.isActive, true)))
      .limit(1);

    if (!campaign) {
      res.status(404).json({ message: "Campaign not found" });
      return;
    }

    const plans = await db
      .select()
      .from(crowdfundingPlansTable)
      .where(and(eq(crowdfundingPlansTable.campaignId, campaign.id), eq(crowdfundingPlansTable.isActive, true)));
    plans.sort((a, b) => a.sortOrder - b.sortOrder);

    let realCount = 0;
    if (campaign.productMatch) {
      const [{ value }] = await db
        .select({ value: count() })
        .from(ordersTable)
        .where(and(eq(ordersTable.status, "paid"), ilike(ordersTable.productName, `%${campaign.productMatch}%`)));
      realCount = Number(value) || 0;
    }

    const currentCount = (campaign.baseCount ?? 0) + realCount;
    const percent = campaign.targetCount > 0 ? Math.round((currentCount / campaign.targetCount) * 100) : 0;

    res.json({
      campaign: {
        id: campaign.id,
        slug: campaign.slug,
        title: campaign.title,
        subtitle: campaign.subtitle,
        targetCount: campaign.targetCount,
        baseCount: campaign.baseCount,
        deadline: campaign.deadline.toISOString(),
        originalPrice: campaign.originalPrice,
        currency: campaign.currency,
      },
      plans: plans.map((p) => ({
        id: p.id,
        code: p.code,
        title: p.title,
        description: p.description,
        price: p.price,
        badge: p.badge,
        features: p.features || [],
        sortOrder: p.sortOrder,
      })),
      stats: {
        realCount,
        currentCount,
        percent,
      },
    });
  } catch (err) {
    console.error("Crowdfunding fetch error:", err);
    res.status(500).json({ message: "Failed to fetch campaign" });
  }
});

export default router;
