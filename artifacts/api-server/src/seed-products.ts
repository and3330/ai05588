import { db } from "@workspace/db";
import { productsTable, productPlansTable, salesPagesTable } from "@workspace/db/schema";
import { and, eq, isNull, notInArray, sql } from "drizzle-orm";

const PRODUCTS = [
  {
    slug: "ai-video",
    title: "【AI 商業影音實戰】從零打造高質感商業影片",
    subtitle: "10 堂完整直播+錄播課程 · AI 大學限定優惠",
    brandColor: "orange",
    targetCount: 100,
    baseCount: 120,
    deadline: new Date("2026-06-30T23:59:59"),
    originalPrice: 26900,
    currency: "TWD",
    productMatch: "ai-video",
    plans: [
      {
        code: "ai-video-single",
        title: "單堂課程",
        description: "一個人輕鬆入手，掌握 AI 影音實戰",
        price: 5980, originalPrice: 26900, badge: "募資優惠價", sortOrder: 1,
        grantsCourseCodes: ["ai-video"],
        features: ["10 堂完整課程（直播+錄播）", "終身學員社群", "AI 影音工具完整指南", "作業點評與回饋"],
      },
      {
        code: "ai-video-bundle",
        title: "加碼優惠包",
        description: "AI 影音實戰課 ＋ 商用 SKILL 包下載（價值 NT$3,000）",
        price: 6888, originalPrice: 29900, badge: "限量加贈", sortOrder: 2,
        grantsCourseCodes: ["ai-video"],
        features: ["10 堂完整課程", "商用 SKILL 包下載（價值 NT$3,000）", "AI 影音工具完整指南", "終身學員社群"],
      },
      {
        code: "ai-video-startup",
        title: "AI 創業套餐",
        description: "AI 影音實戰 ＋ AI 創業家 Vibecoding 雙課程合購",
        price: 9980, originalPrice: 52700, badge: "最划算", sortOrder: 3,
        grantsCourseCodes: ["ai-video", "vibecoding"],
        features: ["AI 影音實戰（10 堂課，原價 NT$26,900）", "AI 創業家 Vibecoding（原價 NT$25,800）", "兩套課程終身觀看", "終身學員社群"],
      },
    ],
  },
  {
    slug: "vibecoding",
    title: "AI 創業家｜用 AI 打造你的第一個賺錢系統",
    subtitle: "完整課程方案 · 6 大素材包 + 終身學員社群",
    brandColor: "violet",
    targetCount: 100,
    baseCount: 0,
    deadline: new Date("2099-12-31T23:59:59"),
    originalPrice: 25800,
    currency: "TWD",
    productMatch: "vibecoding",
    plans: [] as Array<any>,
  },
];

export async function seedProducts() {
  try {
    for (const product of PRODUCTS) {
      const { plans, ...productData } = product;
      const existing = await db
        .select({ id: productsTable.id })
        .from(productsTable)
        .where(eq(productsTable.slug, productData.slug))
        .limit(1);

      let productId: number;
      if (existing.length > 0) {
        productId = existing[0].id;
        await db
          .update(productsTable)
          .set({
            title: productData.title,
            subtitle: productData.subtitle,
            brandColor: productData.brandColor,
            originalPrice: productData.originalPrice,
            productMatch: productData.productMatch,
            updatedAt: new Date(),
          })
          .where(eq(productsTable.id, productId));
      } else {
        const [inserted] = await db
          .insert(productsTable)
          .values(productData)
          .returning({ id: productsTable.id });
        productId = inserted.id;
        console.log(`[seed-products] Created product "${productData.slug}" (id=${productId})`);
      }

      for (const plan of plans) {
        const existingPlan = await db
          .select({ id: productPlansTable.id })
          .from(productPlansTable)
          .where(eq(productPlansTable.code, plan.code))
          .limit(1);
        if (existingPlan.length === 0) {
          await db.insert(productPlansTable).values({
            productId,
            ...plan,
            isActive: true,
          });
          console.log(`[seed-products] Created plan "${plan.code}"`);
        } else {
          await db
            .update(productPlansTable)
            .set({
              productId,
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
            .where(eq(productPlansTable.id, existingPlan[0].id));
        }
      }

      const canonicalCodes = plans.map((p) => p.code);
      if (canonicalCodes.length > 0) {
        await db
          .update(productPlansTable)
          .set({ isActive: false, updatedAt: new Date() })
          .where(and(eq(productPlansTable.productId, productId), notInArray(productPlansTable.code, canonicalCodes)));
      }
    }

    // Self-heal sales_pages.product_id for pages seeded by migrate-products.sql
    // before the corresponding product existed.
    await db.execute(sql`
      UPDATE sales_pages sp
      SET product_id = p.id, updated_at = now()
      FROM products p
      WHERE sp.product_id IS NULL
        AND (
          (sp.path IN ('/', '/buy', '/vsl', '/global', '/ai-upgrade') AND p.slug = 'vibecoding')
          OR (sp.path = '/course/ai-video' AND p.slug = 'ai-video')
        )
    `);
  } catch (err) {
    console.error("[seed-products] failed:", err);
  }
}
