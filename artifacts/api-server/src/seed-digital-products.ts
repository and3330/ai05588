import { db } from "@workspace/db";
import { digitalProductsTable, digitalProductEmailTemplatesTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { DEFAULT_DIGITAL_EMAIL } from "./lib/digitalProductPolicy";

/**
 * The two "Grok Bot 員工包" digital products sold from /ai-employee-pack.
 *
 * Created once, as DRAFTS with no files: they cannot be bought until an admin uploads the
 * files and puts them on sale. A product that already exists is left completely alone, so
 * running this again never overwrites what was edited in the admin. It writes only the
 * digital_* tables: no course, plan or enrollment is created.
 */
const DIGITAL_PRODUCTS = [
  { slug: "ai-employee-pack-basic", name: "Grok Bot 員工包｜初階版", nameEn: "Grok Bot Employee Pack - Basic", priceUsdCents: 2900, sortOrder: 1 },
  { slug: "ai-employee-pack-advanced", name: "Grok Bot 員工包｜進階版", nameEn: "Grok Bot Employee Pack - Advanced", priceUsdCents: 6900, sortOrder: 2 },
];

export async function seedDigitalProducts(): Promise<{ created: string[]; skipped: string[] }> {
  const created: string[] = [], skipped: string[] = [];
  try {
    for (const item of DIGITAL_PRODUCTS) {
      const [existing] = await db.select({ id: digitalProductsTable.id }).from(digitalProductsTable)
        .where(eq(digitalProductsTable.slug, item.slug)).limit(1);
      if (existing) { skipped.push(item.slug); continue; }
      await db.transaction(async tx => {
        const [product] = await tx.insert(digitalProductsTable).values({
          ...item, currency: "USD", status: "draft", langZhEnabled: true, langEnEnabled: true,
        }).onConflictDoNothing({ target: digitalProductsTable.slug }).returning({ id: digitalProductsTable.id });
        if (!product) { skipped.push(item.slug); return; }
        // Starting text for each language, marked 【待老闆確認】 / [Pending owner approval].
        for (const lang of ["zh", "en"] as const) {
          await tx.insert(digitalProductEmailTemplatesTable)
            .values({ productId: product.id, lang, subject: DEFAULT_DIGITAL_EMAIL[lang].subject, body: DEFAULT_DIGITAL_EMAIL[lang].body })
            .onConflictDoNothing();
        }
        created.push(item.slug);
      });
    }
    if (created.length) console.log(`Seeded digital products (draft): ${created.join(", ")}`);
  } catch (err) {
    // The tables may not exist yet (schema not applied). Never stop the server for this.
    console.error("seedDigitalProducts skipped:", err instanceof Error ? err.message : "unknown error");
  }
  return { created, skipped };
}
