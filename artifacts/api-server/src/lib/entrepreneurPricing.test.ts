import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

test("創業家新客標準價不受倒數或客戶端價格影響", () => {
  const source=readFileSync(new URL("./seminar-timer.ts",import.meta.url),"utf8");
  assert.match(source,/return founderPrice\(\)/);
  assert.doesNotMatch(source,/BASE_PRICE = \d/);
});

test("五金流標準入口統一使用伺服器價格；前台同價", () => {
  for (const name of ["stripe", "ecpay", "newebpay", "airwallex", "pay4u"]) {
    const source = readFileSync(new URL(`../routes/${name}.ts`, import.meta.url), "utf8");
    assert.match(source, /seminarBasePrice\(req\)/);
    assert.doesNotMatch(source, /seminarExpired \? 9800 : 6888/);
  }
  const front = readFileSync(new URL("../../../seminar-landing/src/components/CountdownTimer.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(front, /SEMINAR_PRICE_BEFORE = \d/);
  const checkout = readFileSync(new URL("../../../seminar-landing/src/pages/Checkout.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(checkout, /SEMINAR_PRICE_BEFORE/);
});
