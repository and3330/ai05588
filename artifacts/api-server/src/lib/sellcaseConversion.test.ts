// Fake-payment tests for the SellCase paid-conversion postback. No DB, no network:
// fetch is a mock, rows are in-memory "orders" moved through pending → paid.
import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import {
  sanitizeSellcaseRef, sellcaseCheckoutData, conversionEventId, resolveConversionConfig, buildPaidConversion,
  signConversion, postConversion, createPaidConversionDispatcher, type PaidRow, type ConversionConfig,
} from "./sellcaseConversion";

const SECRET = "test-only-" + crypto.randomBytes(16).toString("hex"); // ephemeral, never a real secret
const CONFIG: ConversionConfig = { url: "https://sellcase-dev.example.test/hooks/conversion", secret: SECRET };
const REF = "scr_7f3a9c2b1e4d";
const EMAIL = "buyer@example.invalid", PHONE = "0912345678";

type Call = { url: string; init: RequestInit };
function mockFetch(statuses: (number | "network")[]) {
  const calls: Call[] = [];
  const fn = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    const s = statuses[Math.min(calls.length - 1, statuses.length - 1)];
    if (s === "network") throw new TypeError("fetch failed");
    return new Response("{}", { status: s });
  }) as unknown as typeof fetch;
  return { fn, calls };
}
const noSleep = async () => {};

/** In-memory fake order store simulating finalizeCohortPayment state transitions. */
function fakeOrders() {
  const rows = new Map<string, PaidRow & { kind: "bundle" | "cohort"; id: string; email: string; phone: string }>();
  return {
    rows,
    create(reference: string, checkoutData: Record<string, unknown>) {
      rows.set(reference, { kind: "bundle", id: `id-${reference}`, reference, amountTwd: 36800, currency: "TWD",
        status: "held", paymentStatus: "pending", needsReview: false, paidAt: null, checkoutData, email: EMAIL, phone: PHONE });
    },
    pay(reference: string, opts: { review?: boolean } = {}) {
      const r = rows.get(reference)!;
      Object.assign(r, { paymentStatus: "paid", status: opts.review ? "needs_review" : "confirmed", needsReview: !!opts.review,
        paidAt: new Date("2026-11-07T02:00:00.000Z") });
    },
    fail(reference: string) { Object.assign(rows.get(reference)!, { paymentStatus: "failed", status: "cancelled" }); },
    async loadRow(_g: string, reference: string) { return rows.get(reference) ?? null; },
    async markSent(_k: "bundle" | "cohort", id: string, eventId: string) {
      const r = [...rows.values()].find(x => x.id === id)!;
      r.checkoutData = { ...r.checkoutData, sellcasePostback: { eventId, sentAt: new Date().toISOString() } };
    },
  };
}

test("token sanitize: allow-listed opaque token only, no PII, noop when missing", () => {
  assert.equal(sanitizeSellcaseRef(REF), REF);
  assert.equal(sanitizeSellcaseRef(undefined), undefined);
  for (const bad of [EMAIL, PHONE, "+886912345678", "0912-345-678", "12345678901", "short", "x".repeat(129), "a b c d e f g h", "<script>x</script>", "abc%40def.com"]) {
    assert.equal(sanitizeSellcaseRef(bad), undefined, bad);
  }
  assert.deepEqual(sellcaseCheckoutData(REF), { ref: REF });
  assert.equal(sellcaseCheckoutData(""), undefined);
  assert.equal(sellcaseCheckoutData({ ref: REF }), undefined);
});

test("config: unset → null (no outbound); production SellCase host and plain http refused", () => {
  assert.equal(resolveConversionConfig({}), null);
  assert.equal(resolveConversionConfig({ SELLCASE_CONVERSION_WEBHOOK_URL: CONFIG.url }), null);
  assert.equal(resolveConversionConfig({ SELLCASE_CONVERSION_WEBHOOK_URL: CONFIG.url, SELLCASE_CONVERSION_HMAC_SECRET: "short" }), null);
  for (const url of ["https://icta-webinar.com/api/conv", "https://www.icta-webinar.com/x", "http://sellcase-dev.example.test/x", "https://u:p@sellcase-dev.example.test/x", "not a url"]) {
    assert.equal(resolveConversionConfig({ SELLCASE_CONVERSION_WEBHOOK_URL: url, SELLCASE_CONVERSION_HMAC_SECRET: SECRET }), null, url);
  }
  assert.deepEqual(resolveConversionConfig({ SELLCASE_CONVERSION_WEBHOOK_URL: CONFIG.url, SELLCASE_CONVERSION_HMAC_SECRET: SECRET }), CONFIG);
  assert.ok(resolveConversionConfig({ SELLCASE_CONVERSION_WEBHOOK_URL: "http://localhost:4010/conv", SELLCASE_CONVERSION_HMAC_SECRET: SECRET }));
});

test("event_id: deterministic per order, distinct across orders, not a Pixel Purchase id", () => {
  assert.equal(conversionEventId("COHaaaa"), conversionEventId("COHaaaa"));
  assert.notEqual(conversionEventId("COHaaaa"), conversionEventId("COHbbbb"));
  assert.match(conversionEventId("COHaaaa"), /^scp_[0-9a-f]{32}$/);
  assert.doesNotMatch(conversionEventId("COHaaaa"), /^pu_/); // browser Purchase ids are pu_*
});

test("eligibility: pending / failed / needs_review / no token never qualify", () => {
  const base: PaidRow = { reference: "COH1", amountTwd: 36800, currency: "TWD", status: "confirmed", paymentStatus: "paid",
    needsReview: false, paidAt: "2026-11-07T02:00:00.000Z", checkoutData: { sellcase: { ref: REF } } };
  assert.ok(buildPaidConversion(base));
  assert.equal(buildPaidConversion({ ...base, status: "held", paymentStatus: "pending" }), null);
  assert.equal(buildPaidConversion({ ...base, status: "cancelled", paymentStatus: "failed" }), null);
  assert.equal(buildPaidConversion({ ...base, status: "needs_review", needsReview: true }), null);
  assert.equal(buildPaidConversion({ ...base, needsReview: true }), null);
  assert.equal(buildPaidConversion({ ...base, amountTwd: 0 }), null);
  assert.equal(buildPaidConversion({ ...base, checkoutData: {} }), null);
  assert.equal(buildPaidConversion({ ...base, checkoutData: { sellcase: { ref: EMAIL } } }), null);
});

test("fake payment: pending sends nothing, paid sends exactly once, gateway redelivery does not resend", async () => {
  const orders = fakeOrders(), { fn, calls } = mockFetch([200]);
  const dispatch = createPaidConversionDispatcher({ config: CONFIG, fetch: fn, sleep: noSleep, loadRow: orders.loadRow, markSent: orders.markSent });
  orders.create("COHpaid0001", { sellcase: { ref: REF }, attribution: { utm_source: "sellcase" } });

  assert.deepEqual(await dispatch("newebpay", "COHpaid0001"), { status: "skipped", reason: "not-eligible" }); // ATM pending
  assert.equal(calls.length, 0);

  orders.pay("COHpaid0001");
  const r1 = await dispatch("newebpay", "COHpaid0001");
  assert.equal(r1.status, "sent");
  assert.equal(calls.length, 1);
  assert.deepEqual(await dispatch("newebpay", "COHpaid0001"), { status: "skipped", reason: "already-sent" });
  assert.equal(calls.length, 1);

  const call = calls[0];
  assert.equal(call.url, CONFIG.url);
  const body = String(call.init.body);
  const payload = JSON.parse(body);
  assert.deepEqual(Object.keys(payload).sort(), ["amount", "currency", "event", "event_id", "order_id", "paid_at", "sc_ref"]);
  assert.deepEqual(payload, { event: "purchase.paid", event_id: conversionEventId("COHpaid0001"), order_id: "COHpaid0001",
    sc_ref: REF, amount: 36800, currency: "TWD", paid_at: "2026-11-07T02:00:00.000Z" });
  // No PII in URL, headers or body.
  const headers = call.init.headers as Record<string, string>;
  for (const text of [call.url, body, JSON.stringify(headers)]) {
    assert.ok(!text.includes(EMAIL) && !text.includes(PHONE) && !text.includes("@"), "no email/phone");
    assert.ok(!text.includes(SECRET), "secret never transmitted");
  }
  // HMAC verifies with the shared secret over `${timestamp}.${rawBody}`.
  const ts = Number(headers["X-SellCase-Timestamp"]);
  assert.equal(headers["X-SellCase-Signature"], signConversion(body, SECRET, ts));
  const expected = "sha256=" + crypto.createHmac("sha256", SECRET).update(`${ts}.${body}`).digest("hex");
  assert.equal(headers["X-SellCase-Signature"], expected);
  assert.equal(headers["Idempotency-Key"], payload.event_id);
  assert.equal(call.init.redirect, "error");
});

test("fake payment: failed and needs_review orders are never posted", async () => {
  const orders = fakeOrders(), { fn, calls } = mockFetch([200]);
  const dispatch = createPaidConversionDispatcher({ config: CONFIG, fetch: fn, sleep: noSleep, loadRow: orders.loadRow, markSent: orders.markSent });
  orders.create("COHfail", { sellcase: { ref: REF } }); orders.fail("COHfail");
  orders.create("COHreview", { sellcase: { ref: REF } }); orders.pay("COHreview", { review: true });
  orders.create("COHnoref", {}); orders.pay("COHnoref");
  for (const ref of ["COHfail", "COHreview", "COHnoref", "COHunknown"]) assert.equal((await dispatch("ecpay", ref)).status, "skipped");
  assert.equal(calls.length, 0);
});

test("retry: network + 5xx retried with backoff, same event_id and body every attempt", async () => {
  const { fn, calls } = mockFetch(["network", 503, 502, 200]);
  const sleeps: number[] = [];
  const conv = buildPaidConversion({ reference: "COHretry", amountTwd: 1200, currency: "twd", status: "confirmed", paymentStatus: "paid",
    paidAt: null, checkoutData: { sellcase: { ref: REF } } })!;
  const r = await postConversion(conv, { config: CONFIG, fetch: fn, sleep: async ms => { sleeps.push(ms); }, backoffMs: [10, 20, 40] });
  assert.deepEqual(r, { status: "sent", attempts: 4, httpStatus: 200 });
  assert.deepEqual(sleeps, [10, 20, 40]);
  const ids = calls.map(c => JSON.parse(String(c.init.body)).event_id);
  assert.equal(new Set(ids).size, 1);
  assert.equal(ids[0], conversionEventId("COHretry"));
  assert.equal(new Set(calls.map(c => String(c.init.body))).size, 1);
  assert.equal(JSON.parse(String(calls[0].init.body)).currency, "TWD");
});

test("retry: bounded attempts; 4xx not retried; unsent order retried later with the same event_id", async () => {
  const down = mockFetch([500]);
  const conv = buildPaidConversion({ reference: "COHdown", amountTwd: 1200, currency: "TWD", status: "confirmed", paymentStatus: "paid",
    paidAt: null, checkoutData: { sellcase: { ref: REF } } })!;
  assert.deepEqual(await postConversion(conv, { config: CONFIG, fetch: down.fn, sleep: noSleep, maxAttempts: 3 }), { status: "failed", attempts: 3, httpStatus: 500 });
  assert.equal(down.calls.length, 3);

  const bad = mockFetch([400]);
  assert.deepEqual(await postConversion(conv, { config: CONFIG, fetch: bad.fn, sleep: noSleep }), { status: "rejected", attempts: 1, httpStatus: 400 });
  assert.equal(bad.calls.length, 1);

  // Not marked sent after exhaustion → a later gateway redelivery re-posts with the SAME event_id.
  const orders = fakeOrders(); orders.create("COHlater", { sellcase: { ref: REF } }); orders.pay("COHlater");
  const first = mockFetch([503]), second = mockFetch([200]);
  const d1 = createPaidConversionDispatcher({ config: CONFIG, fetch: first.fn, sleep: noSleep, maxAttempts: 2, loadRow: orders.loadRow, markSent: orders.markSent });
  assert.equal((await d1("stripe", "COHlater")).status, "failed");
  const d2 = createPaidConversionDispatcher({ config: CONFIG, fetch: second.fn, sleep: noSleep, loadRow: orders.loadRow, markSent: orders.markSent });
  assert.equal((await d2("stripe", "COHlater")).status, "sent");
  const ids = [...first.calls, ...second.calls].map(c => JSON.parse(String(c.init.body)).event_id);
  assert.equal(new Set(ids).size, 1);
});

test("not configured: no DB lookup and no outbound call even for a paid order", async () => {
  let loads = 0;
  const { fn, calls } = mockFetch([200]);
  const dispatch = createPaidConversionDispatcher({ config: null, fetch: fn, sleep: noSleep,
    loadRow: async () => { loads++; return null; }, markSent: async () => {} });
  assert.deepEqual(await dispatch("newebpay", "COHany"), { status: "skipped", reason: "not-configured" });
  assert.equal(loads, 0);
  assert.equal(calls.length, 0);
});

test("logs never contain the token or the secret", async () => {
  const lines: string[] = [];
  const conv = buildPaidConversion({ reference: "COHlog", amountTwd: 1200, currency: "TWD", status: "confirmed", paymentStatus: "paid",
    paidAt: null, checkoutData: { sellcase: { ref: REF } } })!;
  await postConversion(conv, { config: CONFIG, fetch: mockFetch([500]).fn, sleep: noSleep, maxAttempts: 2,
    log: (m, meta) => lines.push(m + JSON.stringify(meta)) });
  await postConversion(conv, { config: CONFIG, fetch: mockFetch([401]).fn, sleep: noSleep, log: (m, meta) => lines.push(m + JSON.stringify(meta)) });
  assert.equal(lines.length, 2);
  for (const l of lines) assert.ok(!l.includes(REF) && !l.includes(SECRET));
});
