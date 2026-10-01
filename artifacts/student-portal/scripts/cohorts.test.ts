// Run: node --test scripts/cohorts.test.ts  (pure functions, no network/DB)
import test from "node:test";
import assert from "node:assert/strict";
import {
  taipeiLocalToIso, isoToTaipeiLocal, physicalClassStatusHref, validateCohortForm, formToInput, emptyCohortForm, classifyBooking,
} from "../src/lib/cohorts.ts";

test("Taipei local -> ISO independent of TZ", () => {
  assert.equal(taipeiLocalToIso("2025-03-01T19:00"), "2025-03-01T11:00:00.000Z");
  assert.equal(taipeiLocalToIso("2025-03-01T03:00"), "2025-02-28T19:00:00.000Z");
  assert.equal(taipeiLocalToIso("bad"), null);
  assert.equal(isoToTaipeiLocal("2025-02-28T19:00:00.000Z"), "2025-03-01T03:00");
});

test("validation: open requires full spec, end>start, deadline<=first start", () => {
  const v = { ...emptyCohortForm(), courseId: "1", name: "台北一梯", status: "open" as const };
  assert.ok(validateCohortForm(v).length >= 4);
  // backend requires these even for drafts
  assert.ok(validateCohortForm({ ...emptyCohortForm(), courseId: "1", name: "d" }).length >= 4);
  const ok = { ...v, location: "台北", priceTwd: "3600", capacity: "20", signupDeadline: "2099-03-01T12:00",
    sessions: [{ startsAt: "2099-03-02T09:00", endsAt: "2099-03-02T17:00" }, { startsAt: "2099-03-01T13:00", endsAt: "2099-03-01T17:00" }] };
  assert.deepEqual(validateCohortForm(ok), []);
  assert.ok(validateCohortForm({ ...ok, signupDeadline: "2099-03-01T13:00" }).some((e) => e.includes("截止")));
  assert.ok(validateCohortForm({ ...ok, sessions: [{ startsAt: "2099-03-02T09:00", endsAt: "2099-03-02T08:00" }] }).some((e) => e.includes("晚於開始")));
  assert.equal(formToInput(ok).sessions[0].startsAt, "2099-03-01T05:00:00.000Z");
  assert.deepEqual(validateCohortForm({ ...ok, status: "draft", sessions: [{ startsAt: "", endsAt: "" }] }), []);
  assert.ok(validateCohortForm({ ...ok, priceTwd: "0" }).length > 0);
  assert.ok(validateCohortForm({ ...ok, sessions: [{ startsAt: "2099-03-02T09:00", endsAt: "2099-03-02T17:00" }, { startsAt: "2099-03-02T16:00", endsAt: "2099-03-02T18:00" }] }).some((e) => e.includes("重疊")));
  assert.ok(validateCohortForm({ ...ok, signupDeadline: "2001-01-01T00:00", sessions: [{ startsAt: "2002-01-01T00:00", endsAt: "2002-01-01T02:00" }] }).some((e) => e.includes("未來")));
});

test("booking classification", () => {
  const base = { id: "9b2f-uuid", cohortId: 1, courseSlug: "a", courseTitle: "", cohortName: "", location: "", sessions: [], paymentStatus: "", amountTwd: 0, createdAt: "", needsReview: false };
  assert.equal(classifyBooking({ ...base, status: "held", expiresAt: "2099-01-01T00:00:00Z" }), "pending");
  assert.equal(classifyBooking({ ...base, status: "held", expiresAt: "2000-01-01T00:00:00Z" }), "expired");
  assert.equal(classifyBooking({ ...base, status: "confirmed", expiresAt: null }), "confirmed");
  assert.equal(classifyBooking({ ...base, status: "held", expiresAt: null, needsReview: true }), "review");
  assert.equal(classifyBooking({ ...base, status: "needs_review", expiresAt: null }), "review");
  assert.equal(classifyBooking({ ...base, status: "cancelled", expiresAt: null, needsReview: true }), "cancelled");
});

test("pending resume link targets status page by registration UUID", () => {
  assert.equal(physicalClassStatusHref("3f1c2a9e-0000-4000-8000-000000000001"), "/physical-class/status?registrationId=3f1c2a9e-0000-4000-8000-000000000001");
  assert.equal(physicalClassStatusHref("legacy-child", null), "/physical-class/status?registrationId=legacy-child");
});

test("two pending bundle children resume one parent payment, never the child payment", () => {
  const bundleId = "fixture-shared-bundle";
  for (const id of ["fixture-vibecoding-seat", "fixture-ai-video-seat"]) {
    assert.equal(physicalClassStatusHref(id, bundleId), "/physical-class/status?bundleId=fixture-shared-bundle");
  }
  assert.equal(physicalClassStatusHref("unused-child", "bundle id/?"), "/physical-class/status?bundleId=bundle%20id%2F%3F");
  assert.equal(physicalClassStatusHref("legacy id/?"), "/physical-class/status?registrationId=legacy%20id%2F%3F");
});
