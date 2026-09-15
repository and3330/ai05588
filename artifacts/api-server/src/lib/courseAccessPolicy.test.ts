import assert from "node:assert/strict";
import test from "node:test";
import { isScopedLessonUnlocked } from "./courseAccessPolicy";
import { isUnlockedForCourseAccess } from "../routes/lessons";

test("scoped prerequisite skips excluded units but preserves selected ordering", () => {
  const lessons = [
    { id: 101, lessonNumber: 1 },
    { id: 102, lessonNumber: 2, requireAssignment: true },
    { id: 103, lessonNumber: 3 },
  ];
  // A level selecting 1 and 3 must not deadlock on omitted #2.
  assert.equal(isScopedLessonUnlocked(lessons[2], lessons, new Set([101, 103]), new Set([101]), new Set()), true);
  // When #2 is selected it remains a real prerequisite, including assignment.
  assert.equal(isScopedLessonUnlocked(lessons[2], lessons, new Set([101, 102, 103]), new Set([101, 102]), new Set()), false);
  assert.equal(isScopedLessonUnlocked(lessons[2], lessons, new Set([101, 102, 103]), new Set([101, 102]), new Set([102])), true);
});

test("legacy tier plus a scoped snapshot sequences over effective rights", () => {
  const lessons = [
    { id: 201, lessonNumber: 1, tierRequired: "starter" as const },
    { id: 202, lessonNumber: 2, tierRequired: "full" as const },
    { id: 203, lessonNumber: 3, tierRequired: "full" as const },
  ];
  const legacyWithSnapshot = {
    enrolled: true, mode: "legacy" as const, lessonIds: new Set([201, 203]),
    legacyTier: "starter" as const, accessLevel: null,
  };
  assert.equal(isUnlockedForCourseAccess(lessons[2], lessons, new Set([201]), new Set(), legacyWithSnapshot), true,
    "a purchased full lesson skips an inaccessible preceding full lesson");
  const legacyOnly = { ...legacyWithSnapshot, lessonIds: null };
  assert.equal(isUnlockedForCourseAccess(lessons[2], lessons, new Set([201]), new Set(), legacyOnly), false,
    "legacy-only courses retain historical strict n-1 sequencing");
});