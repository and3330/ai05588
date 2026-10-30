import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { SEMINAR_BASE_PRICE, SEMINAR_EXPIRED_PRICE, seminarBasePrice } from "./seminar-timer";
import type { Request } from "express";

test("創業家新客標準價不受倒數或客戶端價格影響", () => {
  assert.equal(SEMINAR_BASE_PRICE, 8888);
  assert.equal(SEMINAR_EXPIRED_PRICE, 8888);
  assert.equal(seminarBasePrice({ body: { price: 1, priceExpired: false } } as Request), 8888);
});

test("五金流標準入口統一使用伺服器價格；前台同價", () => {
  for (const name of ["stripe", "ecpay", "newebpay", "airwallex", "pay4u"]) {
    const source = readFileSync(new URL(`../routes/${name}.ts`, import.meta.url), "utf8");
    assert.match(source, /seminarBasePrice\(req\)/);
    assert.doesNotMatch(source, /seminarExpired \? 9800 : 6888/);
  }
  const front = readFileSync(new URL("../../../seminar-landing/src/components/CountdownTimer.tsx", import.meta.url), "utf8");
  assert.match(front, /SEMINAR_PRICE_BEFORE = 8888/);
  assert.match(front, /SEMINAR_PRICE_AFTER = SEMINAR_PRICE_BEFORE/);
  const checkout = readFileSync(new URL("../../../seminar-landing/src/pages/Checkout.tsx", import.meta.url), "utf8");
  assert.match(checkout, /physicalPlan.price : SEMINAR_PRICE_BEFORE/);
});
