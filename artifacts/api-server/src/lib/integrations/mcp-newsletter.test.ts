import test, { after } from "node:test";
import assert from "node:assert/strict";
import { pool } from "@workspace/db";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createMcpServer } from "./mcp-tools";
import { checkAudience, createNewsletterSchema, parseScheduleTime, scheduleNewsletterSchema, updateNewsletterSchema } from "./mcp-newsletter";
import { cronSecretMatches } from "../newsletterSend";
after(() => pool.end());

const now = Date.parse("2026-11-12T00:00:00Z");

test("schedule time needs a zone and a sane lead time", () => {
  assert.throws(() => parseScheduleTime("2026-11-20T09:00:00", now), /時區/);
  assert.throws(() => parseScheduleTime("not a dateZ", now), /格式/);
  assert.throws(() => parseScheduleTime("2026-11-12T00:05:00Z", now), /10 分鐘/);
  assert.throws(() => parseScheduleTime("2027-06-01T00:00:00Z", now), /90 天/);
  assert.equal(parseScheduleTime("2026-11-20T09:00:00+08:00", now).toISOString(), "2026-11-20T01:00:00.000Z");
});

test("sending to everyone has to be explicit", () => {
  assert.throws(() => checkAudience([], false), /sendToAll/);
  assert.throws(() => checkAudience(["vip"], true), /不能同時/);
  assert.doesNotThrow(() => checkAudience([], true));
  assert.doesNotThrow(() => checkAudience(["vip"], false));
});

test("schemas reject fields agents must not set", () => {
  const base = { name: "11 月電子報", subject: "主旨", html: "<p>hi</p>", targetTags: ["vip"] };
  assert.equal(createNewsletterSchema.parse(base).sendToAll, false);
  assert.throws(() => createNewsletterSchema.parse({ ...base, fromEmail: "x@example.com" }));
  assert.throws(() => createNewsletterSchema.parse({ ...base, status: "sending" }));
  assert.throws(() => updateNewsletterSchema.parse({ id: 1, approvedAt: "now" }));
  assert.throws(() => scheduleNewsletterSchema.parse({ id: 1, scheduledAt: "2026-11-20T09:00:00Z", approve: true }));
  assert.throws(() => createNewsletterSchema.parse({ ...base, html: "   " }));
});

test("cron secret must be long and match", () => {
  const prev = process.env.NEWSLETTER_CRON_SECRET;
  try {
    process.env.NEWSLETTER_CRON_SECRET = "short";
    assert.equal(cronSecretMatches("short"), false);
    process.env.NEWSLETTER_CRON_SECRET = "x".repeat(40);
    assert.equal(cronSecretMatches("x".repeat(40)), true);
    assert.equal(cronSecretMatches("y".repeat(40)), false);
    assert.equal(cronSecretMatches(undefined), false);
  } finally {
    if (prev === undefined) delete process.env.NEWSLETTER_CRON_SECRET; else process.env.NEWSLETTER_CRON_SECRET = prev;
  }
});

async function toolNames(clientId: string) {
  const server = createMcpServer({ id: 1, role: "admin", clientId, scopes: ["courses:read", "forum:read"] });
  const [a, b] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "t", version: "1" });
  await Promise.all([server.connect(a), client.connect(b)]);
  const names = (await client.listTools()).tools.map(t => t.name);
  await client.close();
  return names;
}

test("newsletter tools exist only for the admin key, and none of them sends", async () => {
  const admin = await toolNames("admin-key");
  for (const n of ["list_newsletter_tags", "list_newsletters", "get_newsletter", "create_newsletter_draft",
    "update_newsletter_draft", "schedule_newsletter", "unschedule_newsletter"]) assert.ok(admin.includes(n), n);
  assert.ok(!admin.some(n => /send|approve/.test(n)));
  const oauth = await toolNames("some-oauth-client");
  assert.ok(!oauth.some(n => n.includes("newsletter")));
});
