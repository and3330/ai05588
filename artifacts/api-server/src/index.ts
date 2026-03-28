import app from "./app";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { seedLessons } from "./seed-lessons";
import bcrypt from "bcryptjs";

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

async function startup() {
  await ensureAdmin();
  await seedTestAccounts();
  await seedLessons();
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
