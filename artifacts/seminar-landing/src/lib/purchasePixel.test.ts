// Run: pnpm --filter @workspace/api-server exec node --import tsx --test ../seminar-landing/src/lib/purchasePixel.test.ts
import assert from "node:assert/strict";
import test from "node:test";
import { trackPurchaseOnce, purchaseTrackedKey, type KeyValueStore } from "./purchasePixel";

function memoryStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: k => data.get(k) ?? null, setItem: (k, v) => { data.set(k, v); } };
}

test("Purchase is sent once per order, with eventID = order number and the amount in whole TWD", () => {
  const calls: unknown[][] = [];
  const storage = memoryStore();
  const deps = { fbq: (...args: unknown[]) => { calls.push(args); }, storage };
  const input = { orderId: "EC20261216A1", value: 5980, currency: "twd", contentName: "AI創業家", contentIds: ["vibecoding"] };

  assert.equal(trackPurchaseOnce(input, deps), true);
  assert.equal(trackPurchaseOnce(input, deps), false, "same page");
  assert.equal(calls.length, 1);
  const [kind, event, params, options] = calls[0] as [string, string, Record<string, unknown>, Record<string, unknown>];
  assert.equal(kind, "track");
  assert.equal(event, "Purchase");
  assert.deepEqual(options, { eventID: "EC20261216A1" });
  assert.equal(params.value, 5980);
  assert.equal(params.currency, "TWD");
  assert.equal(params.order_id, "EC20261216A1");
  assert.deepEqual(params.content_ids, ["vibecoding"]);
  assert.ok(storage.data.has(purchaseTrackedKey("EC20261216A1")), "kept in localStorage");
});

test("a later visit (new tab, reopened link) does not send the same order again", () => {
  const storage = memoryStore();
  storage.setItem(purchaseTrackedKey("NW20261216B2"), "1");
  const calls: unknown[][] = [];
  const sent = trackPurchaseOnce({ orderId: "NW20261216B2", value: 12800, currency: "TWD", contentName: "x", contentIds: ["x"] },
    { fbq: (...a: unknown[]) => { calls.push(a); }, storage });
  assert.equal(sent, false);
  assert.equal(calls.length, 0);
});

test("an order already counted by the previous sessionStorage scheme is not counted again", () => {
  const legacySession = memoryStore();
  legacySession.setItem("purchase_tracked_cs_legacy_1", "1");
  const calls: unknown[][] = [];
  assert.equal(trackPurchaseOnce({ orderId: "cs_legacy_1", value: 6980, currency: "TWD", contentName: "x", contentIds: ["x"] },
    { fbq: (...a: unknown[]) => { calls.push(a); }, storage: memoryStore(), legacySession }), false);
  assert.equal(calls.length, 0);
});

test("a different order is sent separately; missing order number or zero value is never sent", () => {
  const calls: unknown[][] = [];
  const deps = { fbq: (...a: unknown[]) => { calls.push(a); }, storage: memoryStore() };
  assert.equal(trackPurchaseOnce({ orderId: "order-C3", value: 5980, currency: "TWD", contentName: "x", contentIds: ["x"] }, deps), true);
  assert.equal(trackPurchaseOnce({ orderId: "order-D4", value: 5980, currency: "TWD", contentName: "x", contentIds: ["x"] }, deps), true);
  assert.equal(trackPurchaseOnce({ orderId: "", value: 5980, currency: "TWD", contentName: "x", contentIds: ["x"] }, deps), false);
  assert.equal(trackPurchaseOnce({ orderId: "order-E5", value: 0, currency: "TWD", contentName: "x", contentIds: ["x"] }, deps), false);
  assert.deepEqual(calls.map(c => (c[3] as { eventID: string }).eventID), ["order-C3", "order-D4"]);
});

test("storage failures never block the event or throw", () => {
  const broken: KeyValueStore = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } };
  const calls: unknown[][] = [];
  assert.equal(trackPurchaseOnce({ orderId: "order-F6", value: 100, currency: "TWD", contentName: "x", contentIds: ["x"] },
    { fbq: (...a: unknown[]) => { calls.push(a); }, storage: broken, legacySession: broken }), true);
  assert.equal(calls.length, 1);
});
