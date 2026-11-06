// Unit tests for the founder-funnel tracking gateway (P0).
// Run: node --test artifacts/seminar-landing/tests/funnel-tracking.test.ts
// (Node >= 23.6 strips TS types natively; the module under test has no imports.)
import { test } from "node:test";
import assert from "node:assert/strict";

// Spy on every production transport BEFORE the module (and its browser singleton) loads.
const calls: { fbq: unknown[][]; gtag: unknown[][]; dataLayer: unknown[] } = { fbq: [], gtag: [], dataLayer: [] };
const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m }; };
const fakeWindow = {
  fbq: (...a: unknown[]) => { calls.fbq.push(a); },
  gtag: (...a: unknown[]) => { calls.gtag.push(a); },
  dataLayer: { push: (x: unknown) => { calls.dataLayer.push(x); } },
  localStorage: mem(), sessionStorage: mem(),
  location: { search: "?utm_source=fb&utm_medium=paid&utm_campaign=120200000000000001&fbclid=IwAR_x-1", pathname: "/physical-classes" },
};
(globalThis as Record<string, unknown>).window = fakeWindow;

const m = await import("../src/lib/funnelTracking.ts");
const { PRODUCTION_IDS, resolveTrackingConfig, makeEventId, createFunnelTracker, createFunnelState, isTrackablePurchase, parseFirstTouch, safeAttributionValue } = m;

const PROD_ID_STRINGS = Object.values(PRODUCTION_IDS);
function mentionsProdId(args: unknown[]) {
  const s = JSON.stringify(args);
  return PROD_ID_STRINGS.some(id => s.includes(id));
}

test("mode resolution fails closed: dev/test/unknown never resolve to prod", () => {
  assert.equal(resolveTrackingConfig(undefined).mode, "noop");
  assert.equal(resolveTrackingConfig({}).mode, "noop");
  assert.equal(resolveTrackingConfig({ DEV: true, PROD: false }).mode, "noop");
  assert.equal(resolveTrackingConfig({ DEV: true, PROD: false, VITE_TRACKING_MODE: "prod" }).mode, "noop");
  assert.equal(resolveTrackingConfig({ DEV: true, PROD: false, VITE_TRACKING_MODE: "test" }).mode, "noop", "test without test pixel → console only");
  assert.deepEqual(resolveTrackingConfig({ DEV: true, VITE_TRACKING_MODE: "test", VITE_TEST_PIXEL_ID: PRODUCTION_IDS.pixel }), { mode: "noop", testPixelId: null }, "production pixel id is refused as a test id");
  assert.deepEqual(resolveTrackingConfig({ DEV: true, VITE_TEST_PIXEL_ID: "1234567890" }), { mode: "test", testPixelId: "1234567890" });
  assert.equal(resolveTrackingConfig({ PROD: true, DEV: false, MODE: "production", VITE_TRACKING_MODE: "test" }).mode, "noop");
  assert.equal(resolveTrackingConfig({ PROD: true, DEV: false, MODE: "production", VITE_TRACKING_MODE: "noop" }).mode, "noop");
  assert.equal(resolveTrackingConfig({ PROD: true, DEV: false, MODE: "production" }).mode, "prod");
});

test("browser singleton outside a Vite production build: 0 calls to production Pixel/GA4/GTM", () => {
  assert.equal(m.trackingConfig.mode, "noop");
  m.initFunnelJourney();
  for (const ev of ["RegisterClick", "CompleteRegistration", "InitiateCheckout", "AddPaymentInfo", "Purchase", "ViewContent"]) {
    const r = m.trackFunnel(ev, { value: 1 }, { key: `k-${ev}` });
    assert.equal(r.channel, "noop");
  }
  assert.equal(calls.fbq.length, 0, "fbq must not be called");
  assert.equal(calls.gtag.length, 0, "gtag must not be called");
  assert.equal(calls.dataLayer.length, 0, "dataLayer (GTM) must not be pushed");
});

test("test mode with a test pixel only uses trackSingle to that pixel — never broadcast, never production id", () => {
  const fbq: unknown[][] = []; const logs: unknown[][] = [];
  const track = createFunnelTracker({ config: resolveTrackingConfig({ DEV: true, VITE_TRACKING_MODE: "test", VITE_TEST_PIXEL_ID: "999000111222" }),
    state: createFunnelState(mem()), getFbq: () => (...a: unknown[]) => { fbq.push(a); }, dedupe: mem(), log: (...a) => { logs.push(a); } });
  track("RegisterClick", {}); track("CompleteRegistration", {}, { key: "registration:r1" }); track("Purchase", { value: 100 }, { key: "bundle:b1" });
  assert.deepEqual(fbq[0], ["init", "999000111222"]);
  for (const call of fbq.slice(1)) {
    assert.ok(call[0] === "trackSingle" || call[0] === "trackSingleCustom", `unexpected fbq method ${String(call[0])}`);
    assert.equal(call[1], "999000111222");
  }
  assert.ok(!fbq.some(c => c[0] === "track" || c[0] === "trackCustom"), "broadcast track/trackCustom would also hit the production pixel");
  assert.ok(!fbq.some(mentionsProdId));
  assert.equal(logs.length, 3);
  assert.equal(logs[0][0], "[tracking:test]");
});

test("noop mode logs [tracking:test] and calls no transport even if fbq exists", () => {
  let fbqCalls = 0; const logs: unknown[][] = [];
  const track = createFunnelTracker({ config: { mode: "noop", testPixelId: null }, state: createFunnelState(mem()),
    getFbq: () => () => { fbqCalls++; }, dedupe: mem(), log: (...a) => { logs.push(a); } });
  const r = track("CompleteRegistration", { webinar_id: "w" }, { key: "registration:abc" });
  assert.equal(fbqCalls, 0);
  assert.equal(logs[0][0], "[tracking:test]");
  assert.equal(logs[0][1], "CompleteRegistration");
  assert.equal((logs[0][2] as Record<string, unknown>).event_id, r.eventId);
});

test("event_id: distinct per event type, stable per instance, unique per unkeyed instance", () => {
  const key = "bundle:42";
  const ids = ["RegisterClick", "CompleteRegistration", "InitiateCheckout", "AddPaymentInfo", "Purchase"].map(e => makeEventId(e, key));
  assert.equal(new Set(ids).size, ids.length, "different events must never share an event_id");
  assert.equal(makeEventId("Purchase", key), makeEventId("Purchase", key), "retry of same instance reuses id");
  assert.notEqual(makeEventId("Purchase", "bundle:42"), makeEventId("Purchase", "bundle:43"));
  assert.match(makeEventId("Purchase", key), /^pu_[0-9a-f]{16}$/);
  assert.match(makeEventId("CompleteRegistration", "registration:x"), /^cr_[0-9a-f]{16}$/);
  const clicks = new Set(Array.from({ length: 2000 }, () => makeEventId("RegisterClick")));
  assert.equal(clicks.size, 2000, "each RegisterClick instance gets its own id");
  for (const id of clicks) assert.match(id, /^rc_[0-9a-f]{20,32}$/);
});

test("prod mode: same instance sent once, eventID passed to fbq, explicit retry id is reused", () => {
  const fbq: unknown[][] = []; const dedupe = mem();
  const track = createFunnelTracker({ config: { mode: "prod", testPixelId: null }, state: createFunnelState(mem()),
    getFbq: () => (...a: unknown[]) => { fbq.push(a); }, dedupe, log: () => {} });
  const a = track("Purchase", { value: 12800, currency: "TWD" }, { key: "bundle:7" });
  const b = track("Purchase", { value: 12800, currency: "TWD" }, { key: "bundle:7" });
  assert.equal(a.delivered, true); assert.equal(b.skipped, "duplicate"); assert.equal(a.eventId, b.eventId);
  assert.deepEqual(fbq.map(c => [c[0], c[1]]), [["track", "Purchase"]]);
  assert.deepEqual(fbq[0][3], { eventID: a.eventId });
  assert.equal((fbq[0][2] as Record<string, unknown>).event_id, a.eventId);
  // Unkeyed RegisterClick: caller-held id survives a retry.
  const first = track("RegisterClick", {});
  const retry = track("RegisterClick", {}, { eventId: first.eventId });
  assert.equal(retry.eventId, first.eventId);
  assert.notEqual(track("RegisterClick", {}).eventId, first.eventId);
});

test("prod mode without fbq yet: not marked sent, so the verified thanks page can retry with the same id", () => {
  let ready = false; const fbq: unknown[][] = [];
  const track = createFunnelTracker({ config: { mode: "prod", testPixelId: null }, state: createFunnelState(mem()),
    getFbq: () => ready ? (...a: unknown[]) => { fbq.push(a); } : undefined, dedupe: mem(), log: () => {} });
  const r1 = track("CompleteRegistration", {}, { key: "registration:r9" });
  assert.equal(r1.skipped, "no-transport");
  ready = true;
  const r2 = track("CompleteRegistration", {}, { key: "registration:r9" });
  assert.equal(r2.delivered, true); assert.equal(r2.eventId, r1.eventId); assert.equal(fbq.length, 1);
});

test("Purchase guard: pending / held / ATM-awaiting / review never qualify; only confirmed+paid", () => {
  assert.equal(isTrackablePurchase({ status: "held", paymentStatus: "pending", amountTwd: 12800 }), false);
  assert.equal(isTrackablePurchase({ status: "confirmed", paymentStatus: "pending", amountTwd: 12800 }), false);
  assert.equal(isTrackablePurchase({ status: "held", paymentStatus: "paid", amountTwd: 12800 }), false);
  assert.equal(isTrackablePurchase({ status: "confirmed", paymentStatus: "paid", amountTwd: 12800, needsReview: true }), false);
  assert.equal(isTrackablePurchase({ status: "needs_review", paymentStatus: "paid", amountTwd: 12800 }), false);
  assert.equal(isTrackablePurchase({ status: "expired", paymentStatus: "failed", amountTwd: 12800 }), false);
  assert.equal(isTrackablePurchase({ status: "confirmed", paymentStatus: "paid", amountTwd: 0 }), false);
  assert.equal(isTrackablePurchase(null), false);
  assert.equal(isTrackablePurchase({ status: "confirmed", paymentStatus: "paid", amountTwd: 12800 }), true);
});

test("journey keys: journey_id persists, registration/order ids attach, events carry them", () => {
  const store = mem(); let now = 1_000_000;
  const state = createFunnelState(store, () => now);
  const j = state.journeyId();
  assert.match(j, /^j_[0-9a-f]{16,40}$/);
  assert.equal(state.journeyId(), j);
  state.remember("registration_id", "reg-uuid-1");
  state.remember("order_id", "bundle:55");
  state.remember("order_id", "evil@example.com"); // rejected
  assert.deepEqual(state.keys(), { journey_id: j, registration_id: "reg-uuid-1", order_id: "bundle:55" });
  const track = createFunnelTracker({ config: { mode: "noop", testPixelId: null }, state, getFbq: () => undefined, dedupe: mem(), log: () => {} });
  const r = track("Purchase", {}, { key: "bundle:55" });
  assert.equal(r.payload.journey_id, j); assert.equal(r.payload.registration_id, "reg-uuid-1"); assert.equal(r.payload.order_id, "bundle:55");
  now += 31 * 86400_000; // expired → new journey, old keys dropped
  const j2 = state.journeyId();
  assert.notEqual(j2, j);
  assert.deepEqual(state.keys(), { journey_id: j2 });
});

test("first-touch UTM: stored once, PII and query strings excluded", () => {
  const store = mem(); const state = createFunnelState(store, () => 5_000);
  const t = state.captureFirstTouch("?utm_source=meta&utm_medium=cpc&utm_campaign=120200000000000001&utm_content=a@b.com&utm_term=0912345678&fbclid=IwAR0abc&email=x@y.z", "/physical-classes");
  assert.deepEqual(t, { captured_at: 5_000, utm_source: "meta", utm_medium: "cpc", utm_campaign: "120200000000000001", fbclid: "IwAR0abc", landing_path: "/physical-classes" });
  state.captureFirstTouch("?utm_source=google", "/other"); // later touch does not overwrite
  assert.equal(state.firstTouch()?.utm_source, "meta");
  const att = state.attribution();
  assert.equal(att.utm_source, "meta"); assert.ok(att.journey_id.startsWith("j_"));
  assert.ok(!JSON.stringify(att).includes("@")); assert.ok(!JSON.stringify(att).includes("0912345678"));
  assert.equal(parseFirstTouch("?foo=1", "/", 1), null);
  assert.equal(safeAttributionValue("+886 912 345 678"), undefined);
  assert.equal(safeAttributionValue("someone%40mail.com"), undefined);
  assert.equal(safeAttributionValue("春季_說明會"), "春季_說明會");
});

test("SellCase scRef: captured from checkout URL, short-lived, PII refused, missing → noop, never in Pixel payload", () => {
  const { parseSellcaseRef, safeSellcaseRef } = m;
  let t = 1_000_000;
  const store = mem(), s = createFunnelState(store, () => t);
  assert.equal(s.sellcaseRef(), undefined);
  assert.equal(s.captureSellcaseRef("?utm_source=x"), null, "no param → noop");
  assert.equal(s.sellcaseRef(), undefined);
  assert.equal(s.captureSellcaseRef("?scRef=scr_7f3a9c2b1e4d&plan=x"), "scr_7f3a9c2b1e4d");
  assert.equal(s.sellcaseRef(), "scr_7f3a9c2b1e4d");
  assert.equal(parseSellcaseRef("?sc_ref=abcDEF12_-x"), "abcDEF12_-x");
  for (const bad of ["?scRef=a%40b.com", "?scRef=buyer@example.invalid", "?scRef=0912345678", "?scRef=%2B886912345678", "?scRef=short", "?scRef=" + "x".repeat(200), "?email=a@b.com&phone=0912345678"]) {
    assert.equal(parseSellcaseRef(bad), undefined, bad);
  }
  assert.equal(safeSellcaseRef(42), undefined);
  // Tracker payloads (Pixel/test channel) never carry the correlation token.
  const logs: unknown[][] = [];
  const track = createFunnelTracker({ config: { mode: "noop", testPixelId: null }, state: s, getFbq: () => undefined, dedupe: mem(), log: (...a) => logs.push(a) });
  track("Purchase", { value: 100, currency: "TWD" }, { key: "bundle:1" });
  assert.ok(!JSON.stringify(logs).includes("scr_7f3a9c2b1e4d"));
  assert.ok(!JSON.stringify(s.attribution()).includes("scr_7f3a9c2b1e4d"));
  t += 8 * 86400_000; // TTL 7 days
  assert.equal(s.sellcaseRef(), undefined);
});
