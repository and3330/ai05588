import { db } from "@workspace/db";
import { commerceSettingsTable as settings, coursesTable, productsTable, productPlansTable } from "@workspace/db/schema";
import { eq, sql } from "drizzle-orm";
import { STARTER_COURSE } from "./multiCoursePricing";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
const KEY = "starter_course_renamed_2026_12_27";
export const newStarterName = (title: string) => title.replace(/(AI ?大學 ?)?幼幼班/g, "AI 小學");

/**
 * The paid course 幼幼班 is now called AI 小學 (幼幼班 is the free session). Runs once, so a name
 * the admin sets later is kept. Only titles change: slug, plan codes, prices and past orders stay.
 */
export async function renameStarterCourse(tx: Tx) {
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${KEY}))`);
  if ((await tx.select().from(settings).where(eq(settings.key, KEY))).length) return;
  for (const table of [coursesTable, productsTable] as const) {
    const [row] = await tx.select({ id: table.id, title: table.title }).from(table).where(eq(table.slug, STARTER_COURSE));
    if (row && newStarterName(row.title) !== row.title) await tx.update(table).set({ title: newStarterName(row.title) }).where(eq(table.id, row.id));
  }
  const plans = await tx.select({ id: productPlansTable.id, title: productPlansTable.title }).from(productPlansTable)
    .innerJoin(productsTable, eq(productsTable.id, productPlansTable.productId)).where(eq(productsTable.slug, STARTER_COURSE));
  for (const plan of plans) if (newStarterName(plan.title) !== plan.title) {
    await tx.update(productPlansTable).set({ title: newStarterName(plan.title), updatedAt: new Date() }).where(eq(productPlansTable.id, plan.id));
  }
  await tx.execute(sql`INSERT INTO commerce_settings(key,value) VALUES (${KEY},'{"applied":true}'::jsonb)`);
}
