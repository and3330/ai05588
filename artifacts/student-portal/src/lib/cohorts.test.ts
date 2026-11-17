import test from "node:test";
import assert from "node:assert/strict";
import { newPhysicalCohortForm, type Cohort } from "./cohorts";

const template: Cohort = {
  id: 7, version: 3, courseId: 2, courseSlug: "fixture", courseTitle: "Fixture",
  name: "舊梯次", deliveryMode: "physical", location: "原教室",
  newStudentPriceTwd: 12800, alumniPriceTwd: 8800, capacity: 20,
  signupDeadline: "2026-01-01T00:00:00Z", status: "open",
  sessions: [{ startsAt: "2026-02-01T01:00:00Z", endsAt: "2026-02-01T08:00:00Z" }],
  notes: "攜帶筆電", confirmedCount: 5, heldCount: 2, registrationCount: 7, remainingSeats: 13,
};

test("new physical draft inherits approved configuration, not old identity, dates or registrations", () => {
  const form = newPhysicalCohortForm(template);
  assert.equal(form.courseId, "2");
  assert.equal(form.deliveryMode, "physical");
  assert.equal(form.newStudentPriceTwd, "12800");
  assert.equal(form.alumniPriceTwd, "8800");
  assert.equal(form.location, "原教室");
  assert.equal(form.capacity, "20");
  assert.equal(form.notes, "攜帶筆電");
  assert.equal(form.status, "draft");
  assert.equal(form.name, "");
  assert.equal(form.signupDeadline, "");
  assert.deepEqual(form.sessions, [{ startsAt: "", endsAt: "" }]);
  for (const key of ["id", "version", "confirmedCount", "heldCount", "registrationCount"]) {
    assert.equal(key in form, false);
  }
  assert.equal(template.status, "open");
  assert.equal(template.name, "舊梯次");
});

test("a live-course template cannot seed a new physical class", () => {
  assert.throws(() => newPhysicalCohortForm({ ...template, deliveryMode: "live" }), /請選擇實體課/);
  assert.equal(newPhysicalCohortForm({ ...template, deliveryMode: undefined }).deliveryMode, "physical");
});
