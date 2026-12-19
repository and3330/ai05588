import test, { after } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import express from "express";
import { unsubscribeToken } from "./newsletterUnsubscribe";

const hasDb = Boolean(process.env.DATABASE_URL);
let cleanup: Array<() => Promise<unknown>> = [];
after(async () => { for (const fn of cleanup.reverse()) await fn().catch(() => undefined); });

test("the unsubscribe link works without login and only on POST", async (t) => {
  if (!hasDb) { t.skip("DATABASE_URL is required for integration coverage"); return; }
  const { db, pool } = await import("@workspace/db");
  const { newsletterSubscribersTable } = await import("@workspace/db/schema");
  const { eq } = await import("drizzle-orm");
  const { default: newsletterRouter } = await import("../routes/newsletter");
  const { campaignAudience } = await import("./newsletterSend");
  cleanup.push(() => pool.end());

  const tag = `unsub-test-${Date.now()}`;
  const [sub] = await db.insert(newsletterSubscribersTable)
    .values({ email: `${tag}@example.test`, tags: [tag], source: "test" }).returning();
  cleanup.push(() => db.delete(newsletterSubscribersTable).where(eq(newsletterSubscribersTable.id, sub.id)));

  const app = express();
  app.use(express.urlencoded({ extended: true }));
  app.use("/api", newsletterRouter);
  const server = app.listen(0);
  cleanup.push(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/newsletter/unsubscribe`;
  const row = async () => (await db.select().from(newsletterSubscribersTable).where(eq(newsletterSubscribersTable.id, sub.id)))[0];
  const inAudience = async () => (await campaignAudience({ id: -1, targetTags: [tag], targetCourseIds: [] })).total;

  assert.equal(await inAudience(), 1);

  // A forged or missing token changes nothing.
  for (const bad of ["", `?t=${sub.id}.forged`, `?t=${unsubscribeToken(sub.id + 1).replace(/^\d+/, String(sub.id))}`]) {
    assert.equal((await fetch(base + bad, { method: "POST" })).status, 400);
    assert.equal((await fetch(base + bad)).status, 400);
  }
  assert.equal((await row()).status, "subscribed");

  // Opening the link (as a mail scanner would) only shows the confirm page.
  const url = `${base}?t=${unsubscribeToken(sub.id)}`;
  const page = await fetch(url);
  assert.equal(page.status, 200);
  assert.match(page.headers.get("content-type") ?? "", /text\/html/);
  assert.match(await page.text(), /確認取消訂閱/);
  assert.equal((await row()).status, "subscribed");

  // One-click POST from a mail app, with no session and no origin.
  const done = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: "List-Unsubscribe=One-Click",
  });
  assert.equal(done.status, 200);
  assert.match(await done.text(), /已取消訂閱/);
  const first = await row();
  assert.equal(first.status, "unsubscribed");
  assert.ok(first.unsubscribedAt);
  assert.equal(await inAudience(), 0);

  // Pressing again keeps the original date.
  assert.equal((await fetch(url, { method: "POST" })).status, 200);
  assert.equal((await row()).unsubscribedAt?.getTime(), first.unsubscribedAt?.getTime());
});
