import test from "node:test";
import assert from "node:assert/strict";
import { authenticatedSessionUserId, isEligibleCourseAddonSelection, matchesPaidServiceOrder, orderHasCourseEntitlement } from "./serviceCommercePolicy";

const serviceLine = { lineType: "service" as const, amount: 120000, currency: "TWD", quantity: 1 };
const courseLine = { lineType: "course_plan" as const, amount: 798000, currency: "TWD", quantity: 1 };
const good = () => ({
  orderKind: "service", orderUserId: 7, orderCurrency: "TWD", orderAmount: 120000,
  orderSessionId: "cs_ok", metadataUserId: 7, sessionId: "cs_ok", sessionCurrency: "twd",
  sessionAmount: 120000, lines: [serviceLine],
});

test("tampered Stripe amount and wrong session owner are rejected", () => {
  assert.equal(matchesPaidServiceOrder({ ...good(), sessionAmount: 1 }), false);
  assert.equal(matchesPaidServiceOrder({ ...good(), metadataUserId: 8 }), false);
});

test("disabled plan/service and invalid course-addon mapping are rejected", () => {
  const base = { planActive: true, productActive: true, courseActive: true, productMapsToCourse: true, courseCurrency: "TWD", addonIds: [2], mappedActiveServices: [{ id: 2, currency: "TWD" }] };
  assert.equal(isEligibleCourseAddonSelection({ ...base, planActive: false }), false);
  assert.equal(isEligibleCourseAddonSelection({ ...base, mappedActiveServices: [] }), false);
  assert.equal(isEligibleCourseAddonSelection({ ...base, productMapsToCourse: false }), false);
});

test("guest/session ownership, duplicate callback and line snapshots stay safe", () => {
  assert.equal(matchesPaidServiceOrder({ ...good(), orderSessionId: "cs_other" }), false);
  // A second callback cannot transition a non-pending order; the DB conditional
  // update is the replay guard, while this verifies it cannot use another session.
  assert.equal(matchesPaidServiceOrder({ ...good(), sessionId: "cs_replay" }), false);
  assert.equal(matchesPaidServiceOrder({ ...good(), orderAmount: 999 }), false);
});

test("only a positive session user id triggers checkout-status ownership filtering", () => {
  assert.equal(authenticatedSessionUserId(null), null, "a guest null session remains guest");
  assert.equal(authenticatedSessionUserId(undefined), null);
  assert.equal(authenticatedSessionUserId(0), null);
  assert.equal(authenticatedSessionUserId("not-an-id"), null);
  assert.equal(authenticatedSessionUserId("7"), 7);
});

test("service purchases never grant course/global tier; legacy course line remains explicit", () => {
  assert.equal(orderHasCourseEntitlement([serviceLine]), false);
  assert.equal(orderHasCourseEntitlement([courseLine, serviceLine]), true);
});