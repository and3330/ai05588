// Run: node --test scripts/easy-mode.test.ts  (pure functions, no network/DB)
import test from "node:test";
import assert from "node:assert/strict";
import { courseProgress, courseToResume, lessonStep, parseView, spokenDay, spokenRange, spokenTime } from "../src/lib/easy-mode.ts";

test("a missing, broken or unknown preference asks again and never throws", () => {
  for (const raw of [null, "", "{", "null", "[]", '{"mode":"other"}']) assert.deepEqual(parseView(raw), { mode: null, size: "large" });
  assert.deepEqual(parseView('{"mode":"easy","size":"xlarge"}'), { mode: "easy", size: "xlarge" });
});

const course = (over = {}) => ({ completedLessons: 0, totalLessons: 10, enrolled: true, comingSoon: false, accessibleLessons: 10, ...over });
test("progress counts only lessons the student may watch", () => {
  assert.deepEqual(courseProgress(course({ completedLessons: 7, accessibleLessons: 5 })), { done: 5, total: 5 });
  assert.deepEqual(courseProgress(course({ completedLessons: 3, accessibleLessons: null })), { done: 3, total: 10 });
});
test("resume picks the first held course with lessons left", () => {
  const finished = course({ completedLessons: 10 }), open = course({ completedLessons: 2 });
  assert.equal(courseToResume([course({ enrolled: false }), course({ comingSoon: true }), finished, open]), open);
  assert.equal(courseToResume([finished]), finished);
  assert.equal(courseToResume([course({ enrolled: false })]), null);
});

test("lesson page offers exactly one next step", () => {
  const now = Date.parse("2026-12-23T00:00:00Z");
  const done = { completed: true, submitted: false, requireAssignment: false }, open = { unlocked: true }, shut = { unlocked: false };
  assert.equal(lessonStep({ ...done, completed: false }, open, now), "finish");
  assert.equal(lessonStep({ ...done, requireAssignment: true }, open, now), "assignment");
  assert.equal(lessonStep({ ...done, requireAssignment: true, submitted: true }, open, now), "next");
  assert.equal(lessonStep(done, null, now), "end");
  assert.equal(lessonStep(done, { ...shut, tierLocked: true }, now), "not-included");
  assert.equal(lessonStep(done, { ...shut, releaseDate: "2027-01-01T00:00:00Z" }, now), "waiting");
  assert.equal(lessonStep(done, { ...shut, releaseDate: "2026-01-01T00:00:00Z" }, now), "locked");
});

test("class times are said in Taipei time", () => {
  assert.equal(spokenTime("2027-01-16T06:00:00Z"), "下午 2:00");
  assert.equal(spokenTime("2027-01-16T01:30:00Z"), "上午 9:30");
  assert.equal(spokenTime("2027-01-16T04:00:00Z"), "中午 12:00");
  assert.equal(spokenTime("2027-01-16T16:05:00Z"), "凌晨 12:05");
  assert.equal(spokenRange("2027-01-16T06:00:00Z", "2027-01-16T09:00:00Z"), "下午 2:00 到 5:00");
  assert.equal(spokenRange("2027-01-16T01:30:00Z", "2027-01-16T08:30:00Z"), "上午 9:30 到 下午 4:30");
  assert.match(spokenDay("2027-01-15T17:00:00Z"), /1月16日.*星期六/);
});
