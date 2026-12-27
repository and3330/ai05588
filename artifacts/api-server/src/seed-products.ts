import { db } from "@workspace/db";
import { productsTable, productPlansTable } from "@workspace/db/schema";
import { eq, sql } from "drizzle-orm";

const PRODUCTS = [
  {
    slug: "ai-video",
    title: "【AI 商業影音實戰】從零打造高質感商業影片",
    subtitle: "10 堂完整直播+錄播課程 · AI大學|AI University限定優惠",
    brandColor: "orange",
    targetCount: 100,
    baseCount: 120,
    deadline: new Date("2026-06-30T23:59:59"),
    originalPrice: 26900,
    currency: "TWD",
    productMatch: "ai-video",
    plans: [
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
        features: ["AI 影音實戰（10 堂課，原價 NT$26,900）", "AI 創業家 Vibecoding（原價 NT$25,800）", "兩套課程 365 天觀看", "終身學員社群"],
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
  // AI 大學幼幼班. Both plans start off sale (isActive: false): the course has no units yet,
  // so the owner switches them on in the admin when it is ready to sell.
  {
    slug: "ai-starter",
    title: "AI大學幼幼班｜全齡學AI的入門必修課",
    subtitle: "全年齡都能上，一支手機就能學",
    brandColor: "violet",
    targetCount: 100,
    baseCount: 0,
    deadline: new Date("2099-12-31T23:59:59"),
    originalPrice: 3280,
    currency: "TWD",
    productMatch: "ai-starter",
    plans: [
      {
        code: "ai-starter-online",
        title: "幼幼班線上課",
        description: "14 支短影片，用手機隨時看、可以重複看",
        price: 3280, sortOrder: 1, isActive: false,
        grantsCourseCodes: ["ai-starter"],
        // The in-person class is its own plan at the same price, not an add-on to this one.
        allowPhysicalAddon: false,
        features: ["14 支短影片", "ChatGPT、Canva、CapCut、NotebookLM 四個工具", "5 個實作", "結業後開通 AI 創意工坊"],
      },
      {
        code: "ai-starter-physical",
        title: "幼幼班實體課",
        description: "到現場跟著老師一步一步做，付款後到學員後台選上課梯次",
        price: 3280, sortOrder: 2, isActive: false,
        grantsCourseCodes: ["ai-starter"],
        // Sold with a class voucher: pay first, pick the date in the student portal.
        includesPhysicalClass: true, seatDeliveryMode: "physical", allowPhysicalAddon: false,
        features: ["現場實作，老師帶著做", "含線上 14 支短影片", "5 個實作", "結業後開通 AI 創意工坊"],
      },
    ] as Array<any>,
  },
  // AI 大學中學班. Sold only on /seminar-offer (the shared checkout refuses it), so its plan can start on sale.
  {
    slug: "ai-middle",
    title: "AI大學中學班｜用 AI 助理做出你的第一個網頁",
    subtitle: "線上課搭配實體課，做出自己的一頁式網站",
    brandColor: "violet",
    targetCount: 100,
    baseCount: 0,
    deadline: new Date("2099-12-31T23:59:59"),
    originalPrice: 18800,
    currency: "TWD",
    productMatch: "ai-middle",
    plans: [
      {
        code: "ai-middle-physical",
        title: "中學班線上課＋實體課",
        description: "線上課陸續開放，另含一堂實體課，付款後到學員後台選上課梯次",
        price: 18800, sortOrder: 1,
        grantsCourseCodes: ["ai-middle"],
        includesPhysicalClass: true, seatDeliveryMode: "physical", allowPhysicalAddon: false,
        features: ["中學班線上課（陸續開放）", "實體課一堂", "含小學班"],
      },
    ] as Array<any>,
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
        // Existing catalog is admin-owned. Startup must never overwrite it.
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
            isActive: true,
            ...plan,
          });
          console.log(`[seed-products] Created plan "${plan.code}"`);
        }
      }

      // Plans absent from this bootstrap list may be admin-created offers.
      // Retirement is explicit in admin, never inferred from seed membership.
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
