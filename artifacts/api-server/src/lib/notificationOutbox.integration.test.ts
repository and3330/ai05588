import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import crypto from "node:crypto";
import express from "express";
import { and, eq, sql } from "drizzle-orm";
import { db, pool } from "@workspace/db";
import { notificationEmailsTable as emails, usersTable, ordersTable, courseBundlesTable } from "@workspace/db/schema";
import { enqueueNotification, readNotificationPayload, retryNotification, IDEMPOTENCY_WINDOW_MS } from "./notificationOutbox";
import { dispatchNotifications, resendNotification, notificationDeliveryEnabled, type MailTransport } from "./notificationWorker";
import notificationRouter from "../routes/notification-emails";
import { getBaseUrl } from "./base-url";
import { ListNotificationEmailsResponse } from "@workspace/api-zod";

before(async () => {
  assert.notEqual(process.env.NODE_ENV, "production");
  assert.notEqual(process.env.REPLIT_DEPLOYMENT, "1");
  const result = await pool.query("SELECT current_database() AS name");
  assert.equal(result.rows[0].name, "heliumdb", "Development database only");
});
after(async () => pool.end());
const noWait = async () => {};
const accepted: MailTransport = async () => ({ ok: true, providerId: "mock-provider-id" });
const later = (at: Date, ms: number) => new Date(at.getTime() + ms);
async function fixture(run: (f: {
  userId: number; enqueue: (key?: string) => Promise<string>; read: (id: string) => Promise<typeof emails.$inferSelect>;
}) => Promise<void>) {
  const token = crypto.randomUUID();
  const [user] = await db.insert(usersTable).values({
    name: "<通知測試>", email: `${token}@example.invalid`, passwordHash: "not-a-login-password", role: "student",
  }).returning();
  try {
    await run({
      userId: user.id,
      enqueue: (key = crypto.randomUUID()) => db.transaction(tx => enqueueNotification(tx, {
        eventKey: `notice-fixture:${token}:${key}`, kind: "test", userId: user.id,
        payload: { from: "Test <fixture@example.invalid>", to: user.email, subject: "Mock notification", html: "<p>PRIVATE FIXTURE</p>" },
      })),
      read: async id => (await db.select().from(emails).where(eq(emails.id, id)))[0],
    });
  } finally {
    await db.delete(emails).where(eq(emails.userId, user.id));
    await db.delete(usersTable).where(eq(usersTable.id, user.id));
  }
}

test("notification event deduplication and encrypted payload", async () => fixture(async f => {
  const [a, b] = await Promise.all([f.enqueue("same"), f.enqueue("same")]);
  assert.equal(a, b);
  const row = await f.read(a);
  assert.ok(row.payloadEncrypted && !row.payloadEncrypted.includes("PRIVATE FIXTURE"));
  assert.equal(readNotificationPayload(row.payloadEncrypted).html, "<p>PRIVATE FIXTURE</p>");
  assert.equal(notificationDeliveryEnabled(), false, "Development must not automatically email anyone");
}));

test("business transaction rollback also rolls back its notification", async () => fixture(async f => {
  const eventKey = `rollback:${crypto.randomUUID()}`;
  await assert.rejects(db.transaction(async tx => {
    await enqueueNotification(tx, { eventKey, kind: "test", userId: f.userId,
      payload: { from: "fixture@example.invalid", to: "fixture@example.invalid", subject: "Mock", html: "Mock" } });
    throw new Error("intentional rollback");
  }), /intentional rollback/);
  assert.equal((await db.select().from(emails).where(eq(emails.eventKey, eventKey))).length, 0);
}));

test("accepted mail is recorded once and sensitive body is removed", async () => fixture(async f => {
  const id = await f.enqueue();
  let calls = 0;
  const transport: MailTransport = async (payload, key) => {
    assert.match(payload.to, /@example\.invalid$/);
    assert.equal(key, `notification/${id}`);
    calls++;
    return accepted(payload, key);
  };
  assert.equal(await dispatchNotifications({ onlyIds: [id], transport, wait: noWait }), 1);
  assert.equal(await dispatchNotifications({ onlyIds: [id], transport, wait: noWait }), 0);
  const row = await f.read(id);
  assert.equal(row.status, "sent");
  assert.equal(row.attempts, 1);
  assert.equal(row.payloadEncrypted, null);
  assert.equal(calls, 1);
  assert.equal((await retryNotification(id)).status, 409, "Never retry an already accepted message");
}));

test("transient error is delayed and restart uses identical envelope/idempotency key", async () => fixture(async f => {
  const id = await f.enqueue(), at = new Date();
  const keys: string[] = [], bodies: string[] = [];
  const failing: MailTransport = async (payload, key) => {
    keys.push(key); bodies.push(JSON.stringify(payload));
    return { ok: false, retryable: true, code: "NETWORK_RESPONSE_UNKNOWN" };
  };
  await dispatchNotifications({ onlyIds: [id], transport: failing, now: at, wait: noWait });
  assert.equal((await f.read(id)).status, "retry");
  assert.equal(await dispatchNotifications({ onlyIds: [id], transport: failing, now: later(at, 10_000), wait: noWait }), 0);
  // A new dispatch call has no in-memory state from the first one.
  await dispatchNotifications({ onlyIds: [id], now: later(at, 31_000), wait: noWait, transport: async (p, k) => {
    keys.push(k); bodies.push(JSON.stringify(p)); return accepted(p, k);
  } });
  assert.equal((await f.read(id)).status, "sent");
  assert.equal(keys.length, 2);
  assert.equal(keys[0], keys[1]);
  assert.equal(bodies[0], bodies[1]);
}));

test("429 Retry-After pauses other messages too, across separate dispatch calls", async () => fixture(async f => {
  const a = await f.enqueue(), b = await f.enqueue(), at = new Date();
  await dispatchNotifications({ onlyIds: [a], now: at, wait: noWait,
    transport: async () => ({ ok: false, code: "PROVIDER_429", retryable: true, retryAfterMs: 120_000 }) });
  let calls = 0;
  const transport: MailTransport = async () => { calls++; return { ok: true, providerId: "mock" }; };
  assert.equal(await dispatchNotifications({ onlyIds: [b], now: later(at, 60_000), transport, wait: noWait }), 0);
  assert.equal(calls, 0);
  assert.equal(await dispatchNotifications({ onlyIds: [b], now: later(at, 121_000), transport, wait: noWait }), 1);
  assert.equal(calls, 1);
}));

test("permanent failure supports one explicit retry, retaining its original identity", async () => fixture(async f => {
  const id = await f.enqueue();
  await dispatchNotifications({ onlyIds: [id], wait: noWait,
    transport: async () => ({ ok: false, code: "PROVIDER_403", retryable: false }) });
  assert.equal((await f.read(id)).status, "failed");
  assert.equal((await retryNotification(id)).status, 200);
  assert.equal((await retryNotification(id)).status, 409);
  await dispatchNotifications({ onlyIds: [id], transport: accepted, wait: noWait });
  assert.equal((await f.read(id)).status, "sent");
  assert.equal((await f.read(id)).attempts, 2);
}));

test("automatic attempts are bounded and manual retries cannot reset the counter", async () => fixture(async f => {
  const id = await f.enqueue(), at = new Date();
  await db.update(emails).set({ maxAttempts: 2 }).where(eq(emails.id, id));
  let calls = 0;
  const transport: MailTransport = async () => { calls++; return { ok: false, code: "PROVIDER_503", retryable: true }; };
  await dispatchNotifications({ onlyIds: [id], transport, now: at, wait: noWait });
  await dispatchNotifications({ onlyIds: [id], transport, now: later(at, 31_000), wait: noWait });
  assert.equal((await f.read(id)).status, "failed");
  assert.equal((await f.read(id)).attempts, 2);
  assert.equal(await dispatchNotifications({ onlyIds: [id], transport, now: later(at, 600_000), wait: noWait }), 0);
  assert.equal(calls, 2);
  await db.update(emails).set({ attempts: 12 }).where(eq(emails.id, id));
  assert.equal((await retryNotification(id)).status, 409);
}));

test("rate-limit cooldown begins after a slow response, not before its request", async () => fixture(async f => {
  const id = await f.enqueue();
  let responseAt = 0;
  await dispatchNotifications({ onlyIds: [id], wait: noWait, transport: async () => {
    await new Promise(resolve => setTimeout(resolve, 20));
    responseAt = Date.now();
    return { ok: false, code: "PROVIDER_429", retryable: true, retryAfterMs: 120_000 };
  } });
  const row = await f.read(id);
  assert.ok(row.rateLimitedUntil!.getTime() >= responseAt + 120_000);
  assert.ok(row.nextAttemptAt.getTime() >= responseAt + 120_000);
}));

test("expired processing lease recovers after a crash and concurrent workers cannot double send", async () => fixture(async f => {
  const id = await f.enqueue(), at = new Date();
  await db.update(emails).set({ status: "processing", lockToken: "dead-process",
    lockedUntil: later(at, -1), firstAttemptAt: later(at, -60_000), attempts: 1 }).where(eq(emails.id, id));
  let calls = 0;
  const transport: MailTransport = async () => {
    calls++; await new Promise(r => setTimeout(r, 30)); return { ok: true, providerId: "mock" };
  };
  const results = await Promise.all([0, 1].map(() => dispatchNotifications({ onlyIds: [id], transport, wait: noWait })));
  assert.equal(results.reduce((a, b) => a + b, 0), 1);
  assert.equal(calls, 1);
  assert.equal((await f.read(id)).attempts, 2);
}));

test("ambiguous messages stop before Resend's dedupe key expires", async () => fixture(async f => {
  const id = await f.enqueue(), at = new Date();
  await db.update(emails).set({ firstAttemptAt: later(at, -IDEMPOTENCY_WINDOW_MS - 1),
    attempts: 1, status: "retry" }).where(eq(emails.id, id));
  let calls = 0;
  await dispatchNotifications({ onlyIds: [id], now: at, wait: noWait,
    transport: async () => { calls++; return { ok: true, providerId: "must-not-send" }; } });
  assert.equal(calls, 0);
  assert.equal((await f.read(id)).status, "needs_review");
  assert.equal((await retryNotification(id)).status, 409);
}));

test("party invitations are marked invited only after provider acceptance, not after failure", async () => fixture(async f => {
  const reference = `COH${crypto.randomBytes(8).toString("hex")}`, bundleId = crypto.randomUUID();
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, f.userId));
  const [order] = await db.insert(ordersTable).values({ userId: f.userId, orderNumber: reference,
    productName: "Mock party", amount: 8800, status: "paid" }).returning();
  try {
    await db.insert(courseBundlesTable).values({
      id: bundleId, userId: f.userId, orderId: order.id, gateway: "stripe", reference,
      requestKey: reference, items: [], amountTwd: 8800, name: user.name, email: user.email,
      expiresAt: later(new Date(), 3_600_000), status: "confirmed", paymentStatus: "paid",
      checkoutData: { partyMembers: [{ userId: f.userId, name: user.name, email: user.email,
        created: false, planCode: "fixture", invitedAt: null, inviteQueuedAt: new Date().toISOString() }] },
    });
    const id = await db.transaction(tx => enqueueNotification(tx, {
      eventKey: `fixture-party:${reference}`, kind: "party_invite", reference: bundleId, userId: f.userId,
      payload: { from: "fixture@example.invalid", to: user.email, subject: "Mock invitation", html: "<p>Mock</p>" },
    }));
    const at = new Date();
    const members = async () => ((await db.select().from(courseBundlesTable).where(eq(courseBundlesTable.id, bundleId)))[0]
      .checkoutData.partyMembers as { invitedAt?: string }[]);
    await dispatchNotifications({ onlyIds: [id], now: at, wait: noWait,
      transport: async () => ({ ok: false, code: "PROVIDER_503", retryable: true }) });
    assert.equal((await members())[0].invitedAt, null);
    await dispatchNotifications({ onlyIds: [id], now: later(at, 31_000), wait: noWait, transport: accepted });
    assert.equal(typeof (await members())[0].invitedAt, "string");
    assert.equal((await f.read(id)).status, "sent");
  } finally {
    await db.delete(courseBundlesTable).where(and(eq(courseBundlesTable.id, bundleId), eq(courseBundlesTable.reference, reference)));
    await db.delete(ordersTable).where(and(eq(ordersTable.id, order.id), eq(ordersTable.orderNumber, reference)));
  }
}));

test("normal welcome template queues durably without contacting a provider", async () => fixture(async f => {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, f.userId));
  const { sendWelcomeEmail } = await import("./email");
  const original = globalThis.fetch;
  let network = 0;
  try {
    globalThis.fetch = async () => { network++; throw new Error("External network forbidden in this test"); };
    assert.equal(await sendWelcomeEmail({ to: user.email, name: user.name,
      loginUrl: "https://example.invalid/student-portal/login", userSetPassword: true }), true);
    const rows = await db.select().from(emails).where(eq(emails.userId, f.userId));
    assert.equal(rows.length, 1);
    assert.equal(rows[0].status, "pending");
    assert.equal(network, 0);
  } finally { globalThis.fetch = original; }
}));

test("Resend adapter uses fixed HTTPS, timeout, stable key and HTTP status; all calls are mocked", async () => {
  const payload = { from: "fixture@example.invalid", to: "fixture@example.invalid", subject: "Mock", html: "Mock" };
  for (const status of [200, 400, 403, 429, 503]) {
    const result = await resendNotification(payload, "stable-test-key", { apiKey: "not-a-real-key", request: async (url, init) => {
      assert.equal(url, "https://api.resend.com/emails");
      assert.ok(init?.signal);
      assert.equal((init?.headers as Record<string, string>)["Idempotency-Key"], "stable-test-key");
      return new Response(JSON.stringify(status === 200 ? { id: "mock" } : {}), { status, headers: { "Retry-After": "120" } });
    } });
    assert.equal(result.ok, status === 200);
    if (!result.ok) {
      assert.equal(result.retryable, [429, 503].includes(status));
      assert.equal(result.code, `PROVIDER_${status}`);
      assert.equal(result.retryAfterMs, 120_000);
    }
  }
  const missing = await resendNotification(payload, "mock", { request: async () => { throw new Error("must not run"); } });
  assert.equal(missing.ok, false);
});

test("notification admin API enforces roles, origin, body safety, pagination and hides ciphertext", async () => fixture(async f => {
  const actorIds: number[] = [];
  let server: ReturnType<ReturnType<typeof express>["listen"]> | undefined;
  try {
    const actors: Record<string, number> = { student: f.userId };
    for (const role of ["admin", "sub_admin"] as const) {
      const [actor] = await db.insert(usersTable).values({ name: "Fixture", email: `${crypto.randomUUID()}@example.invalid`,
        passwordHash: "fixture", role, isActive: true }).returning();
      actors[role] = actor.id; actorIds.push(actor.id);
    }
    for (let i = 0; i < 12; i++) {
      const id = await f.enqueue();
      await db.update(emails).set({ status: "failed" }).where(eq(emails.id, id));
    }
    const id = (await db.select().from(emails).where(eq(emails.userId, f.userId)))[0].id;
    const app = express(); app.use(express.json());
    app.use((req, _res, next) => { req.session = { userId: actors[String(req.headers["x-fixture-role"])] } as any; next(); });
    app.use("/api", notificationRouter);
    server = app.listen(0, "127.0.0.1"); await new Promise<void>(r => server!.once("listening", r));
    const base = `http://127.0.0.1:${(server.address() as any).port}`;
    const get = (path: string, role = "") => fetch(`${base}/api/admin/notification-emails${path}`, { headers: { "x-fixture-role": role } });
    assert.equal((await get("")).status, 401);
    assert.equal((await get("", "student")).status, 403);
    for (const role of ["admin", "sub_admin"]) {
      const response = await get("?status=failed&page=1", role); assert.equal(response.status, 200);
      const data = ListNotificationEmailsResponse.parse(await response.json()); assert.equal(data.items.length, 10);
      assert.ok(data.total >= 12); assert.equal(data.deliveryEnabled, false);
      assert.ok(!JSON.stringify(data).includes("payloadEncrypted") && !JSON.stringify(data).includes("PRIVATE FIXTURE"));
    }
    assert.equal((await get("?page=0", "admin")).status, 400);
    await db.update(usersTable).set({ isActive: false }).where(eq(usersTable.id, actors.sub_admin));
    assert.equal((await get("", "sub_admin")).status, 403, "Disabled staff cannot read mail metadata");
    await db.update(usersTable).set({ isActive: true }).where(eq(usersTable.id, actors.sub_admin));
    const retry = (origin: string, body = {}) => fetch(`${base}/api/admin/notification-emails/${id}/retry`, {
      method: "POST", headers: { "Content-Type": "application/json", Origin: origin, "x-fixture-role": "sub_admin" }, body: JSON.stringify(body),
    });
    assert.equal((await retry("https://evil.invalid")).status, 403);
    assert.equal((await retry(getBaseUrl(), { to: "attacker@example.invalid" })).status, 400);
    assert.equal((await retry(getBaseUrl())).status, 200);
    assert.equal((await retry(getBaseUrl())).status, 409);
  } finally {
    if (server) await new Promise<void>(r => server!.close(() => r()));
    for (const id of actorIds) await db.delete(usersTable).where(eq(usersTable.id, id));
  }
}));
