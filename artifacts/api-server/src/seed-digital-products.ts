import { db } from "@workspace/db";
import { digitalProductsTable, digitalProductEmailTemplatesTable } from "@workspace/db/schema";
import { and, eq } from "drizzle-orm";
import {
  DEFAULT_DIGITAL_EMAIL, DIGITAL_SEED_PRODUCTS, seedProductUpdates, seedTemplateUpdates,
} from "./lib/digitalProductPolicy";

/**
 * The two "AI Agent 員工包" digital products sold from /ai-employee-pack.
 *
 * New: created as DRAFTS with no files. They cannot be bought until an admin adds the
 * files and puts them on sale.
 *
 * Already there: only values that are still exactly what the first version of this seed
 * wrote (the old "Grok Bot 員工包" names and the placeholder mail) are replaced with the
 * current ones. Anything edited in the admin is left alone, status and files are never
 * touched, and running it again changes nothing. It writes only the digital_* tables: no
 * course, plan or enrollment is created.
 */
export async function seedDigitalProducts(): Promise<{ created: string[]; updated: string[]; skipped: string[] }> {
  const created: string[] = [], updated: string[] = [], skipped: string[] = [];
  try {
    for (const item of DIGITAL_SEED_PRODUCTS) {
      const [existing] = await db.select().from(digitalProductsTable)
        .where(eq(digitalProductsTable.slug, item.slug)).limit(1);
      if (existing) {
        const changed = await db.transaction(async tx => {
          let any = false;
          const productUpdates = seedProductUpdates(existing);
          if (Object.keys(productUpdates).length) {
            await tx.update(digitalProductsTable).set({ ...productUpdates, updatedAt: new Date() })
              .where(eq(digitalProductsTable.id, existing.id));
            any = true;
          }
          const templates = await tx.select().from(digitalProductEmailTemplatesTable)
            .where(eq(digitalProductEmailTemplatesTable.productId, existing.id));
          for (const template of templates) {
            if (template.lang !== "zh" && template.lang !== "en") continue;
            const templateUpdates = seedTemplateUpdates(template.lang, template);
            if (!Object.keys(templateUpdates).length) continue;
            await tx.update(digitalProductEmailTemplatesTable).set({ ...templateUpdates, updatedAt: new Date() })
              .where(and(eq(digitalProductEmailTemplatesTable.productId, existing.id), eq(digitalProductEmailTemplatesTable.lang, template.lang)));
            any = true;
          }
          return any;
        });
        (changed ? updated : skipped).push(item.slug);
        continue;
      }
      await db.transaction(async tx => {
        const [product] = await tx.insert(digitalProductsTable).values({
          ...item, currency: "USD", status: "draft", langZhEnabled: true, langEnEnabled: true,
        }).onConflictDoNothing({ target: digitalProductsTable.slug }).returning({ id: digitalProductsTable.id });
        if (!product) { skipped.push(item.slug); return; }
        for (const lang of ["zh", "en"] as const) {
          await tx.insert(digitalProductEmailTemplatesTable)
            .values({ productId: product.id, lang, subject: DEFAULT_DIGITAL_EMAIL[lang].subject, body: DEFAULT_DIGITAL_EMAIL[lang].body })
            .onConflictDoNothing();
        }
        created.push(item.slug);
      });
    }
    if (created.length) console.log(`Seeded digital products (draft): ${created.join(", ")}`);
    if (updated.length) console.log(`Updated seeded digital products to the current names and mail: ${updated.join(", ")}`);
  } catch (err) {
    // The tables may not exist yet (schema not applied). Never stop the server for this.
    console.error("seedDigitalProducts skipped:", err instanceof Error ? err.message : "unknown error");
  }
  return { created, updated, skipped };
}
