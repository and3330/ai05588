import test, { after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { db, pool } from "@workspace/db";
import { coursesTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { seedCourses } from "../seed-courses";

after(async () => { await pool.end(); });
test("startup preserves administrator course metadata across repeated seeds (rollback)", async () => {
  assert.notEqual(process.env.NODE_ENV, "production");
  assert.notEqual(process.env.REPLIT_DEPLOYMENT, "1");
  const rollback = Symbol();
  try {
    await db.transaction(async tx => {
      await seedCourses(tx);
      await tx.update(coursesTable).set({ title: "Admin title", description: "Admin description", comingSoon: false, subtitle: "Admin subtitle" })
        .where(eq(coursesTable.slug, "ai-video"));
      await seedCourses(tx);
      const [row] = await tx.select().from(coursesTable).where(eq(coursesTable.slug, "ai-video"));
      assert.equal(row.title, "Admin title");
      assert.equal(row.description, "Admin description");
      assert.equal(row.subtitle, "Admin subtitle");
      assert.equal(row.comingSoon, false);
      throw rollback;
    });
  } catch (error) { if (error !== rollback) throw error; }
});
test("test-account bootstrap is explicitly development-only", () => {
  const source = readFileSync(new URL("../index.ts", import.meta.url), "utf8");
  assert.match(source, /async function seedTestAccounts\(\) \{[\s\S]*?if \(process\.env\.NODE_ENV !== "development" \|\| process\.env\.REPLIT_DEPLOYMENT === "1"\) return;/);
});
