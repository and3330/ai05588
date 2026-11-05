import { test } from "node:test";
import assert from "node:assert/strict";
import { inferCourse, isCourseOrder } from "../src/lib/adminOrderCourse.ts";

test("staff purchase plan and legacy cohort titles classify without amounts", () => {
  assert.equal(inferCourse("學員加購課程", "ai-staff-gorkbot"), "ai-staff-gorkbot");
  assert.equal(inferCourse("AI 超級主理人｜實體班 + 贈品每月直播一年", null), "ai-staff-gorkbot");
  assert.equal(inferCourse("積分", null), null);
  assert.equal(inferCourse("AI創業家", null), "vibecoding");
  assert.equal(inferCourse("AI 影音", null), "ai-video");
  assert.equal(inferCourse("超級主理人", "ai-video"), "ai-video", "explicit plan takes priority");
});
test("display course type keeps purchase/order source intact", () => {
  const order = {source:"order", orderNumber:"COH-test", productName:"AI 超級主理人"};
  assert.equal(isCourseOrder(order), true);
  assert.equal(order.source, "order");
  assert.equal(isCourseOrder({source:"order", productName:"積分充值"}), false);
  assert.equal(isCourseOrder({source:"purchase"}), true);
});
