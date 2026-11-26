import { test } from "node:test";
import assert from "node:assert/strict";
import { collectionChannel } from "./collectionChannel";

test("收款管道以 payment_channel 為準", () => {
  // 網站下單（gateway 預設 stripe）後，管理員改成銀行轉帳。
  assert.deepEqual(collectionChannel("stripe", "bank_transfer"), { code: "bank_transfer", label: "銀行轉帳" });
  assert.equal(collectionChannel("manual", "zhongzu").label, "中租分期");
});

test("沒有 channel 時退回 gateway，不再一律當成 Stripe", () => {
  assert.deepEqual(collectionChannel("newebpay", null), { code: "newebpay", label: "藍新" });
  assert.equal(collectionChannel("pay4u", "").label, "現金分期（Pay4U 無卡）");
  assert.equal(collectionChannel("manual", null).label, "手動建單（未選管道）");
});

test("綠界分期顯示中文與期數，未列入對照表的期數也一樣", () => {
  assert.equal(collectionChannel("ecpay", "ecpay_installment_6").label, "綠界分期（6 期）");
  assert.equal(collectionChannel("ecpay", "ecpay_installment_30").label, "綠界分期（30 期）");
});

test("兩者都沒有時標成未標記", () => {
  assert.deepEqual(collectionChannel(null, undefined), { code: "unknown", label: "未標記" });
});
