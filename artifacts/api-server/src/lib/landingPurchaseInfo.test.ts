import test from "node:test";
import assert from "node:assert/strict";
import { landingPurchaseInfo, minorToMajorAmount } from "./landingPurchaseInfo";

// ECPay and NewebPay store purchases.amount as TWD × 100 (pre-order and completion both).
const paidRow = (amount: number | null) => ({
  status: "completed", amount, currency: "twd", productName: "AI創業家｜用AI打造你的第一個賺錢系統",
  planCode: "vibe02", userName: "fixture", userEmail: "fixture@example.invalid",
});

test("ECPay / NewebPay order lookup returns whole TWD, not TWD × 100", () => {
  for (const [stored, expected] of [[598000, "5980"], [698000, "6980"], [1280000, "12800"], [100, "1"]] as const) {
    const info = landingPurchaseInfo(paidRow(stored), undefined, "EC20261216000001");
    assert.equal(info.amount, expected);
    assert.equal(parseFloat(info.amount), stored / 100);
  }
});

test("order lookup keeps status mapping, order number and trusted product identity", () => {
  const info = landingPurchaseInfo(paidRow(598000), { slug: "vibecoding", title: "AI 創業家", planCode: "vibe02", planTitle: "主方案" }, "NW20261216X");
  assert.equal(info.status, "paid");
  assert.equal(info.sessionId, "NW20261216X");
  assert.equal(info.productSlug, "vibecoding");
  assert.equal(info.planCode, "vibe02");
  assert.equal(landingPurchaseInfo({ ...paidRow(598000), status: "pending" }, undefined, "t").status, "pending");
});

test("unknown amount stays empty instead of becoming 0 or NaN", () => {
  assert.equal(minorToMajorAmount(null), "");
  assert.equal(minorToMajorAmount(undefined), "");
  assert.equal(minorToMajorAmount(Number.NaN), "");
  assert.equal(landingPurchaseInfo(paidRow(null), undefined, "t").amount, "");
});
