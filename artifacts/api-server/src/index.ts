import app from "./app";
import { migrateCohortDelivery, migrateReplaysAndSeminars } from "./lib/migrateCohortDelivery";
import { migrateSocialLogin } from "./lib/migrateSocialLogin";
import { migrateNewsletterApproval } from "./lib/newsletterSend";
import { migrateNewsletterSequences } from "./lib/newsletterSequence";
import { db, pool } from "@workspace/db";
import { usersTable, newsletterCampaignsTable, newsletterSendLogsTable } from "@workspace/db/schema";
import { eq, and, sql } from "drizzle-orm";
import { seedLessons } from "./seed-lessons";
import { seedProducts } from "./seed-products";
import { seedDigitalProducts } from "./seed-digital-products";
import { applyConfirmedCatalog } from "./lib/applyConfirmedCatalog";
import { seedCourses } from "./seed-courses";
import { renameStarterCourse } from "./lib/renameStarterCourse";
import bcrypt from "bcryptjs";

/** Campaigns left in "sending" by a restart are resumed by the newsletter scheduler, skipping recipients already sent. */
async function cleanupOrphanedCampaigns() {
  try {
    const orphans = await db.select({ id: newsletterCampaignsTable.id }).from(newsletterCampaignsTable).where(eq(newsletterCampaignsTable.status, "sending"));
    if (orphans.length) console.log(`Newsletter: ${orphans.length} campaign(s) in 'sending' will be resumed by the scheduler`);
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

// Optional development fixtures only. Never keep shared passwords in source/docs.
const TEST_ACCOUNTS = [1, 2].flatMap(i => {
  const email = process.env[`TEST_STUDENT_${i}_EMAIL`];
  const password = process.env[`TEST_STUDENT_${i}_PASSWORD`];
  return email && password ? [{ name: `測試學員 ${i}`, email, password, credits: 100 }] : [];
});

async function seedTestAccounts() {
  // Explicit development-only: a missing NODE_ENV must not enable fixtures.
  if (process.env.NODE_ENV !== "development" || process.env.REPLIT_DEPLOYMENT === "1") return;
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

// Additive migration for the opt-in scoped-level architecture. This has no
// backfill and deliberately never changes existing students, lessons or plans.
async function migrateCourseAccessLevels() {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(`ALTER TABLE course_enrollments ADD COLUMN IF NOT EXISTS access_mode text NOT NULL DEFAULT 'legacy'`);
    await client.query(`CREATE TABLE IF NOT EXISTS course_access_levels (
      id serial PRIMARY KEY, course_id integer NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
      code text NOT NULL, title text NOT NULL, description text, lesson_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
      is_active boolean NOT NULL DEFAULT true, archived_at timestamp,
      created_at timestamp NOT NULL DEFAULT now(), updated_at timestamp NOT NULL DEFAULT now())`);
    await client.query(`CREATE UNIQUE INDEX IF NOT EXISTS course_access_levels_course_code_uniq ON course_access_levels(course_id, code)`);
    await client.query(`CREATE INDEX IF NOT EXISTS course_access_levels_course_idx ON course_access_levels(course_id)`);
    await client.query(`CREATE TABLE IF NOT EXISTS product_plan_course_access_levels (
      id serial PRIMARY KEY, product_plan_id integer NOT NULL REFERENCES product_plans(id) ON DELETE CASCADE,
      course_id integer NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
      access_level_id integer NOT NULL REFERENCES course_access_levels(id) ON DELETE RESTRICT,
      created_at timestamp NOT NULL DEFAULT now(), updated_at timestamp NOT NULL DEFAULT now())`);
    await client.query(`CREATE UNIQUE INDEX IF NOT EXISTS product_plan_course_access_levels_plan_course_uniq ON product_plan_course_access_levels(product_plan_id, course_id)`);
    await client.query(`CREATE TABLE IF NOT EXISTS course_access_entitlements (
      id serial PRIMARY KEY, user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      course_id integer NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
      access_level_id integer REFERENCES course_access_levels(id) ON DELETE SET NULL,
      level_code text NOT NULL, level_title text NOT NULL, lesson_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
      plan_code text NOT NULL, source_key text NOT NULL, created_at timestamp NOT NULL DEFAULT now())`);
    await client.query(`CREATE UNIQUE INDEX IF NOT EXISTS course_access_entitlements_replay_uniq ON course_access_entitlements(user_id, course_id, source_key)`);
    await client.query(`CREATE INDEX IF NOT EXISTS course_access_entitlements_user_course_idx ON course_access_entitlements(user_id, course_id)`);
    await client.query("COMMIT");
  } catch (err) {
    try { await client.query("ROLLBACK"); } catch {}
    // Do not start with a partially initialized access-control schema.
    throw new Error(`migrateCourseAccessLevels failed: ${err instanceof Error ? err.message : String(err)}`);
  } finally {
    client.release();
  }
}

async function startup() {
  // Production schema changes use managed publishing, never runtime DDL.
  if (process.env.NODE_ENV !== "production") {
    await migrateCohortDelivery();
    await migrateReplaysAndSeminars();
    await migrateNewsletterApproval();
    await migrateNewsletterSequences();
    await migrateSocialLogin();
  }
  await ensureAdmin();
  await seedTestAccounts();
  await seedLessons();
  await seedCourses();
  await seedProducts();
  // A failed rename must not stop the site from starting; it is tried again next time.
  await db.transaction(renameStarterCourse).catch(err => console.error("[rename-starter] failed:", err));
  await seedDigitalProducts();
  await migrateEmbeddingDimension();
  await migrateCourseAccessLevels();
  await applyConfirmedCatalog();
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
    import("./lib/newsletterSend").then(({ startNewsletterScheduler }) => startNewsletterScheduler());
    import("./lib/notificationWorker").then(({ startNotificationWorker }) => startNotificationWorker());
  });
});
