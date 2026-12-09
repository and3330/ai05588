import test from "node:test";
import assert from "node:assert/strict";
import { parseSeminarInput, parseLiveRoomRef, seminarSlug } from "./courseSeminar";
import { handoffFunnel } from "./sellcaseHandoff";

const id = "0b6f6c1e-3a52-4c1d-9a44-5f1f2f8f7a10";

test("a live room is read from a bare ID or a link on the SellCase site, and nowhere else", () => {
  assert.equal(parseLiveRoomRef(id), id);
  assert.equal(parseLiveRoomRef(`  ${id.toUpperCase()}  `), id);
  assert.equal(parseLiveRoomRef(`https://icta-webinar.com/form/${id}`), id);
  assert.equal(parseLiveRoomRef(`https://icta-webinar.com/embed/register/${id}?utm_source=line`), id);
  assert.equal(parseLiveRoomRef(`https://icta-webinar.com/webinar/${id}/`), id);
  for (const bad of [
    "", "   ", "not a link", 42, null, undefined,
    `https://evil.example/form/${id}`, `http://icta-webinar.com/form/${id}`, `https://icta-webinar.com.evil.example/form/${id}`,
    `https://user:pass@icta-webinar.com/form/${id}`, "https://icta-webinar.com/form/no-id-here",
    `https://icta-webinar.com/${id}/${id.replace("0b", "1b")}`, `javascript:alert('${id}')`,
  ]) assert.throws(() => parseLiveRoomRef(bad), /SellCase|直播間/, String(bad));
});

test("seminar mode needs a live room and a name; purchase mode needs neither", () => {
  assert.deepEqual(parseSeminarInput({ mode: "seminar", webinar: id, title: " 幼幼班說明會 " }), { mode: "seminar", webinarId: id, title: "幼幼班說明會" });
  assert.throws(() => parseSeminarInput({ mode: "seminar", webinar: id, title: "  " }), /說明會名稱/);
  assert.throws(() => parseSeminarInput({ mode: "seminar", webinar: "", title: "說明會" }), /直播間/);
  assert.throws(() => parseSeminarInput({ mode: "seminar", webinar: id, title: "字".repeat(121) }), /120/);
  assert.deepEqual(parseSeminarInput({ mode: "purchase" }), { mode: "purchase", webinarId: null, title: null });
  assert.deepEqual(parseSeminarInput({ mode: "purchase", webinar: id, title: "留著" }), { mode: "purchase", webinarId: id, title: "留著" });
  for (const bad of [{}, null, { mode: "free" }, { mode: ["seminar"] }]) assert.throws(() => parseSeminarInput(bad), /報名方式無效/);
});

test("course slugs and course funnels accept only plain slugs", () => {
  assert.equal(seminarSlug("ai-starter"), "ai-starter");
  for (const bad of ["", "AI-Starter", "a/b", "../x", "-x", "x-", "a b", "x".repeat(101), 3]) assert.throws(() => seminarSlug(bad), /課程代碼無效/);
  assert.equal(handoffFunnel("course:ai-starter"), "course:ai-starter");
  for (const bad of ["course:", "course:AI", "course:a/b", "course:a?x=1", "course:-a", "courses:ai-starter", "course:a b"]) {
    assert.throws(() => handoffFunnel(bad), /報名流程無效/);
  }
});
