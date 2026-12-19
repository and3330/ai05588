import test from "node:test";
import assert from "node:assert/strict";
import { CohortInputError } from "./cohortAdminPolicy";
import { normalizeVimeoUrl, parseNewReplay, parseReplayOrder, parseReplayPatch } from "./cohortReplays";

test("Vimeo links are stored in one form and anything else is refused", () => {
  for (const [given, stored] of [
    ["https://vimeo.com/123456789", "https://vimeo.com/123456789"],
    ["  https://www.vimeo.com/123456789/  ", "https://vimeo.com/123456789"],
    ["https://vimeo.com/123456789/AbCdef0123", "https://vimeo.com/123456789/abcdef0123"],
    ["https://vimeo.com/123456789/abcdef0123?share=copy", "https://vimeo.com/123456789/abcdef0123"],
    ["https://player.vimeo.com/video/123456789?h=abcdef0123&badge=0", "https://vimeo.com/123456789/abcdef0123"],
    ["https://vimeo.com/manage/videos/123456789", "https://vimeo.com/123456789"],
    ["https://vimeo.com/manage/videos/123456789/abcdef0123", "https://vimeo.com/123456789/abcdef0123"],
  ]) assert.equal(normalizeVimeoUrl(given), stored, given);

  for (const bad of [
    "", "vimeo.com/123456789", "http://vimeo.com/123456789", "https://evil.example/vimeo.com/123456789",
    "https://vimeo.com.evil.example/123456789", "https://vimeo.com/user/someone", "https://vimeo.com/123",
    "https://youtu.be/dQw4w9WgXcQ", "javascript:alert(1)", 123456789, null, undefined, `https://vimeo.com/123456789?${"x".repeat(600)}`,
  ]) assert.throws(() => normalizeVimeoUrl(bad), CohortInputError, String(bad));
});

test("a new recording needs a title and a link, and is shown unless told otherwise", () => {
  assert.deepEqual(parseNewReplay({ title: "  第一天  ", vimeoUrl: "https://vimeo.com/123456789" }),
    { title: "第一天", vimeoUrl: "https://vimeo.com/123456789", isPublished: true });
  assert.equal(parseNewReplay({ title: "x", vimeoUrl: "https://vimeo.com/123456789", isPublished: false }).isPublished, false);
  assert.throws(() => parseNewReplay({ title: " ", vimeoUrl: "https://vimeo.com/123456789" }), /標題/);
  assert.throws(() => parseNewReplay({ title: "x".repeat(121), vimeoUrl: "https://vimeo.com/123456789" }), /標題/);
  assert.throws(() => parseNewReplay({ title: "x" }), /Vimeo/);
  assert.throws(() => parseNewReplay({ title: "x", vimeoUrl: "https://vimeo.com/123456789", isPublished: "yes" }), /顯示/);
  assert.throws(() => parseNewReplay(null), CohortInputError);
});

test("an edit changes only what was sent, and an empty edit is refused", () => {
  assert.deepEqual(parseReplayPatch({ isPublished: false }), { isPublished: false });
  assert.deepEqual(parseReplayPatch({ title: " 第二天 ", cohortId: 9, sortOrder: 1 }), { title: "第二天" });
  assert.throws(() => parseReplayPatch({}), /沒有要修改/);
  assert.throws(() => parseReplayPatch({ cohortId: 9 }), /沒有要修改/);
  assert.throws(() => parseReplayPatch({ vimeoUrl: "https://example.com/1" }), /Vimeo/);
});

test("a new order must list every recording of the cohort exactly once", () => {
  assert.deepEqual(parseReplayOrder({ ids: [3, 1, 2] }, [1, 2, 3]), [3, 1, 2]);
  for (const ids of [[1, 2], [1, 2, 2], [1, 2, 4], [1, 2, 3, 4], "1,2,3", undefined]) {
    assert.throws(() => parseReplayOrder({ ids }, [1, 2, 3]), /排序/, JSON.stringify(ids));
  }
  assert.throws(() => parseReplayOrder(null, [1]), /排序/);
});
