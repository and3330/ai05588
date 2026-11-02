import test from "node:test";
import assert from "node:assert/strict";
import { assertSafeCohortEdit, csvCell, parseCohortInput, positiveInteger } from "./cohortAdminPolicy";

const input = () => ({
  courseId: 1, name: "Taipei workshop", location: "Taipei", priceTwd: 3200, capacity: 12,
  signupDeadline: "2099-01-01T09:00:00+08:00", status: "open",
  sessions: [{ startsAt: "2099-01-02T09:00:00+08:00", endsAt: "2099-01-02T12:00:00+08:00" }],
});

test("close/cancel booked cohorts ignores JSONB object key order and equivalent date formatting", () => {
  const current = parseCohortInput(input());
  current.sessions = [{ endsAt: "2099-01-02T12:00:00+08:00", startsAt: "2099-01-02T09:00:00+08:00" }];
  for (const status of ["closed", "cancelled"]) {
    const next = parseCohortInput({ ...input(), status });
    assert.doesNotThrow(() => assertSafeCohortEdit(current, next, true, 1));
    assert.throws(() => assertSafeCohortEdit(current, { ...next, sessions: [{ ...next.sessions[0], endsAt: "2099-01-02T05:00:00.000Z" }] }, true, 1), /已有報名/);
  }
});

test("delivery is explicit per cohort, defaults historical data to physical, and is immutable after booking", () => {
  const physical = parseCohortInput(input());
  const live = parseCohortInput({ ...input(), deliveryMode: "live", location: "Zoom" });
  assert.equal(physical.deliveryMode, "physical");
  assert.equal(live.deliveryMode, "live");
  assert.throws(() => parseCohortInput({ ...input(), deliveryMode: "zoom" }), /授課方式/);
  assert.throws(() => parseCohortInput({ ...input(), deliveryMode: null }), /授課方式/);
  assert.throws(() => parseCohortInput({ ...input(), deliveryMode: "live", location: "" }), /直播平台/);
  assert.throws(() => assertSafeCohortEdit(physical, { ...physical, deliveryMode: "live" }, true, 0), /授課方式/);
  assert.doesNotThrow(() => assertSafeCohortEdit(physical, live, false, 0));
});

test("cohort schedules require confirmed dates, explicit timezone, ordered non-overlapping sessions and pre-class cutoff", () => {
  const parsed = parseCohortInput(input());
  assert.equal(parsed.sessions[0].startsAt, "2099-01-02T01:00:00.000Z");
  assert.throws(() => parseCohortInput({ ...input(), sessions: [] }), /確定日期/);
  assert.throws(() => parseCohortInput({ ...input(), signupDeadline: "2099-01-01T09:00:00" }), /時區/);
  assert.throws(() => parseCohortInput({ ...input(), signupDeadline: "2099-01-02T09:00:00+08:00" }), /早於/);
  assert.throws(() => parseCohortInput({ ...input(), sessions: [...input().sessions, ...input().sessions] }), /重疊/);
  assert.equal(parseCohortInput({ ...input(), status: "draft", sessions: [] }).sessions.length, 0);
  assert.throws(() => parseCohortInput(input(), new Date("2100-01-01")), /尚未截止/);
});

test("prices and capacity are positive integer TWD, never coerced from client strings", () => {
  for (const invalid of [-1, 0, 1.1, NaN, Infinity, "500", 2147483648]) {
    assert.throws(() => positiveInteger(invalid, "費用"));
  }
});

test("independent new/alumni prices default explicitly and retain the legacy new-price alias", () => {
  const { priceTwd, ...withoutPrice } = input();
  const defaults = parseCohortInput(withoutPrice);
  assert.equal(defaults.newStudentPriceTwd, 10000);
  assert.equal(defaults.alumniPriceTwd, 8000);
  assert.equal(defaults.priceTwd, 10000);
  const legacy = parseCohortInput(input());
  assert.equal(legacy.newStudentPriceTwd, priceTwd);
  assert.equal(legacy.alumniPriceTwd, 8000);
  const explicit = parseCohortInput({ ...input(), newStudentPriceTwd: 11000, alumniPriceTwd: 7000 });
  assert.equal(explicit.priceTwd, 11000);
  assert.equal(explicit.alumniPriceTwd, 7000);
  for (const field of ["newStudentPriceTwd", "alumniPriceTwd"]) {
    for (const value of [null, 0, -1, 2.5, "8000", true]) assert.throws(() => parseCohortInput({ ...input(), [field]: value }));
  }
});

test("booked cohort schedule/catalog edits cannot rewrite immutable booking promises", () => {
  const current = parseCohortInput(input());
  for (const next of [
    { ...current, location: "Other venue" },
    { ...current, priceTwd: 100 },
    { ...current, newStudentPriceTwd: 11000 },
    { ...current, alumniPriceTwd: 7000 },
    { ...current, courseId: 2 },
    { ...current, name: "Other event" },
    { ...current, signupDeadline: new Date("2098-01-01") },
    { ...current, sessions: [] },
    { ...current, status: "draft" as const },
  ]) assert.throws(() => assertSafeCohortEdit(current, next, true, 3));
  assert.throws(() => assertSafeCohortEdit(current, { ...current, capacity: 2 }, true, 3));
  assert.doesNotThrow(() => assertSafeCohortEdit(current, { ...current, capacity: 20, status: "closed" }, true, 3));
  assert.doesNotThrow(() => assertSafeCohortEdit(current, { ...current, status: "cancelled" }, true, 3));
  assert.throws(() => assertSafeCohortEdit({ ...current, status: "cancelled" }, current, true, 0));
});

test("open cohorts without registrations can change course and delivery", () => {
  const current = parseCohortInput(input());
  const next = parseCohortInput({ ...input(), courseId: 2, deliveryMode: "live", location: "Zoom" });
  assert.doesNotThrow(() => assertSafeCohortEdit(current, next, false, 0));
  assert.throws(() => assertSafeCohortEdit(current, next, true, 0), /已有報名紀錄/);
});

test("CSV formula injection is neutralized including leading whitespace and quoted multiline input", () => {
  for (const value of ["=1+1", "+cmd", "-10", "@SUM(A1)", " \t=IMPORTXML(1)", "\ncommand"]) {
    assert.ok(csvCell(value).startsWith("\"'"), value);
  }
  assert.equal(csvCell('A "quoted" name'), '"A ""quoted"" name"');
  assert.equal(csvCell(null), '""');
  assert.equal(csvCell("ordinary@example.test"), '"ordinary@example.test"');
});