// Run: node --test scripts/student-new.test.ts  (pure functions, no network/DB)
import test from "node:test";
import assert from "node:assert/strict";
import * as s from "../src/lib/student-new.ts";
import { adminNavForRole, findAdminChild } from "../src/lib/admin-nav.ts";

const lesson = (id: number, lessonNumber: number, over = {}): s.NewLesson => ({ id, courseId: 1, slug: `l-${id}`, lessonNumber, title: `第 ${id} 堂`, summary: "摘要", duration: "20 分鐘", isPublic: false, releaseDate: null, vimeoUrl: null, ...over });

test("a course that is off but has students is not a draft", () => {
  const of = (isActive: boolean, comingSoon: boolean, enrollmentCount: number) => s.courseState({ isActive, comingSoon, enrollmentCount });
  assert.equal(of(false, false, 0), "draft");
  assert.equal(of(false, false, 3), "stopped");
  assert.equal(of(true, true, 0), "soon");
  assert.equal(of(true, false, 3), "open");
});

test("codes are valid for the API and never collide", () => {
  for (const title of ["AI 客服實作班", "全中文課名", "AI Video -- 2027!"]) assert.match(s.newCourseSlug(title, []), /^[a-z0-9]+(-[a-z0-9]+)*$/);
  let n = 0;
  const random = () => (n++ < 6 ? 0 : 0.5);
  assert.equal(s.newLessonSlug("ai", ["ai-aaaaaa"], random), `ai-${s.randomCode(6, () => 0.5)}`);
});

test("pasting many units keeps the title and reads trailing minutes", () => {
  assert.deepEqual(s.parseBulkLessons("整理常見問題 18\n\n 把問題交給 AI，25 分鐘\r\n用 GPT-5 寫文案\n第 3 課 12分"), [
    { title: "整理常見問題", duration: "18 分鐘" }, { title: "把問題交給 AI", duration: "25 分鐘" },
    { title: "用 GPT-5 寫文案", duration: "" }, { title: "第 3 課", duration: "12 分鐘" },
  ]);
  assert.equal(s.normalizeDuration("1 小時"), "1 小時");
  assert.equal(s.normalizeDuration("0"), "");
});

test("numbering and moving", () => {
  assert.equal(s.hasNumberGap([lesson(1, 1), lesson(2, 2)]), false);
  assert.equal(s.hasNumberGap([lesson(1, 1), lesson(2, 3)]), true);
  assert.equal(s.nextLessonNumber([lesson(1, 1), lesson(2, 5)]), 6);
  assert.deepEqual(s.moveItem(["a", "b", "c"], 0, 2), ["b", "c", "a"]);
  assert.deepEqual(s.moveItem(["a"], 0, 1), ["a"]);
});

test("only live access levels that leave units out are reported, with their plans", () => {
  const level = (id: number, lessonIds: number[], over = {}) => ({ id, title: `L${id}`, lessonIds, isActive: true, archivedAt: null, ...over });
  const products = [{ isActive: true, currency: "TWD", plans: [{ title: "入門", price: 1, isActive: true, grantsCourseCodes: ["x"], courseAccessLevels: [{ accessLevelId: 1 }] }] }];
  const out = s.levelsMissingLessons([level(1, [1]), level(2, [1, 2]), level(3, [1], { isActive: false }), level(4, [], { archivedAt: "2026-01-01" })], [lesson(1, 1), lesson(2, 2)], products);
  assert.deepEqual(out.map((row) => [row.level.id, row.missing.map((l) => l.id), row.plans]), [[1, [2], ["入門"]]]);
});

test("list price is the lowest plan on sale, TWD first", () => {
  const plan = (price: number, isActive = true, codes = ["x"]) => ({ title: "p", price, isActive, grantsCourseCodes: codes });
  assert.deepEqual(s.coursePrice([{ isActive: true, currency: "twd", plans: [plan(500), plan(300), plan(1, false), plan(2, true, ["y"])] }, { isActive: true, currency: "USD", plans: [plan(9)] }], "x"), { amount: 300, currency: "TWD", many: true });
  assert.equal(s.coursePrice([{ isActive: false, currency: "TWD", plans: [plan(500)] }], "x"), null);
});

test("saving a unit sends only what changed", () => {
  const before = s.lessonForm(lesson(1, 1, { releaseDate: "2027-01-01T02:00:00.000Z" }));
  assert.deepEqual(s.lessonPatch(before, before), {});
  assert.deepEqual(s.lessonPatch(before, { ...before, duration: "30", vimeoUrl: " " }), { duration: "30 分鐘", vimeoUrl: null });
  assert.deepEqual(s.lessonPatch({ ...before, releaseDate: "" }, before), { releaseDate: "2027-01-01T02:00:00.000Z" });
  assert.deepEqual(Object.keys(s.lessonFormErrors(s.lessonForm(null))), ["title", "summary", "duration"]);
  assert.ok(s.lessonFormErrors({ ...before, vimeoUrl: "https://youtube.com/1" }).vimeoUrl);
});

test("only the owner role sees the page in the menu", () => {
  const hrefs = (role: string) => adminNavForRole(role).flatMap((group) => group.sections.flatMap((section) => section.children.map((child) => child.href)));
  assert.ok(hrefs("admin").includes(s.STUDENT_NEW_PATH));
  assert.ok(!hrefs("sub_admin").includes(s.STUDENT_NEW_PATH));
  assert.deepEqual(findAdminChild(s.STUDENT_NEW_PATH)?.child.roles, ["admin"]);
  assert.equal(findAdminChild("/my-courses"), null);
});
