import app from "./app";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { seedLessons } from "./seed-lessons";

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

async function startup() {
  await ensureAdmin();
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
  });
});
