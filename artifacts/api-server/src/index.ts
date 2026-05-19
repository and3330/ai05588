import app from "./app";
import { db, pool } from "@workspace/db";
import { usersTable, newsletterCampaignsTable, newsletterSendLogsTable } from "@workspace/db/schema";
import { eq, and, sql } from "drizzle-orm";
import { seedLessons } from "./seed-lessons";
import { seedCrowdfunding } from "./seed-crowdfunding";
import { seedCourses } from "./seed-courses";
import bcrypt from "bcryptjs";

async function cleanupOrphanedCampaigns() {
  try {
    const orphans = await db.select().from(newsletterCampaignsTable).where(eq(newsletterCampaignsTable.status, "sending"));
    for (const c of orphans) {
      const sentRow = await db.select({ n: sql<number>`count(*)` }).from(newsletterSendLogsTable)
        .where(and(eq(newsletterSendLogsTable.campaignId, c.id), eq(newsletterSendLogsTable.status, "sent")));
      const failedRow = await db.select({ n: sql<number>`count(*)` }).from(newsletterSendLogsTable)
        .where(and(eq(newsletterSendLogsTable.campaignId, c.id), eq(newsletterSendLogsTable.status, "failed")));
      await db.update(newsletterCampaignsTable).set({
        status: "cancelled",
        totalSent: Number(sentRow[0]?.n ?? 0),
        totalFailed: Number(failedRow[0]?.n ?? 0),
        updatedAt: new Date(),
      }).where(and(eq(newsletterCampaignsTable.id, c.id), eq(newsletterCampaignsTable.status, "sending")));
      console.log(`Cleanup: campaign ${c.id} marked cancelled (orphaned 'sending' state)`);
    }
  } catch (err) {
    console.error("cleanupOrphanedCampaigns error:", err);
  }
}

const ADMIN_EMAIL = "andy@cms-edu.com";

async function ensureAdmin() {
  try {
    const [user] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.email, ADMIN_EMAIL))
      .limit(1);

    if (user && user.role !== "admin") {
      await db
        .update(usersTable)
        .set({ role: "admin", credits: Math.max(user.credits, 1000) })
        .where(eq(usersTable.id, user.id));
      console.log(`Promoted ${ADMIN_EMAIL} to admin`);
    }
  } catch (err) {
    console.error("ensureAdmin error:", err);
  }
}

const TEST_ACCOUNTS = [
  { name: "測試學員一", email: "student1@test.com", password: "test1234", credits: 100 },
  { name: "測試學員二", email: "student2@test.com", password: "test1234", credits: 100 },
];

async function seedTestAccounts() {
  try {
    for (const acct of TEST_ACCOUNTS) {
      const [existing] = await db
        .select()
        .from(usersTable)
        .where(eq(usersTable.email, acct.email))
        .limit(1);

      if (!existing) {
        const passwordHash = await bcrypt.hash(acct.password, 10);
        await db.insert(usersTable).values({
          name: acct.name,
          email: acct.email,
          passwordHash,
          role: "student",
          credits: acct.credits,
        });
        console.log(`Seed: created test account ${acct.email}`);
      }
    }
  } catch (err) {
    console.error("seedTestAccounts error:", err);
  }
}

async function migrateEmbeddingDimension() {
  const client = await pool.connect();
  try {
    const dimResult = await client.query(
      `SELECT atttypmod FROM pg_attribute WHERE attrelid = 'knowledge_base'::regclass AND attname = 'embedding'`
    );
    const currentDim = dimResult.rows[0]?.atttypmod;
    if (currentDim && currentDim !== 2048) {
      console.log(`Migrating embedding column from ${currentDim} to 2048 dimensions...`);
      await client.query(`DROP INDEX IF EXISTS knowledge_base_embedding_idx`);
      await client.query(`UPDATE knowledge_base SET embedding = NULL WHERE embedding IS NOT NULL`);
      await client.query(`ALTER TABLE knowledge_base ALTER COLUMN embedding TYPE vector(2048)`);
      console.log("Embedding column migrated to 2048 dimensions");
    }
  } catch (err) {
    console.error("migrateEmbeddingDimension error:", err);
  } finally {
    client.release();
  }
}

async function startup() {
  await ensureAdmin();
  await seedTestAccounts();
  await seedLessons();
  await seedCourses();
  await seedCrowdfunding();
  await migrateEmbeddingDimension();
  await cleanupOrphanedCampaigns();
}

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

startup().then(() => {
  app.listen(port, () => {
    console.log(`Server listening on port ${port}`);

    import("./routes/referral").then(({ confirmPendingCommissions }) => {
      confirmPendingCommissions();
      setInterval(confirmPendingCommissions, 60 * 60 * 1000);
    });
  });
});
