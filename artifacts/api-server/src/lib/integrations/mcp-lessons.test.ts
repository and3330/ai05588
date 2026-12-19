import test, { after, mock } from "node:test";
import assert from "node:assert/strict";
import { pool } from "@workspace/db";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createMcpServer, type McpActor } from "./mcp-tools";
import { createLesson, createLessonSchema, durationText, updateLesson, updateLessonSchema, vimeoId } from "./mcp-lessons";
after(() => pool.end());

const LESSON_TOOLS = ["create_lesson", "get_lesson", "list_lessons", "update_lesson"];
const actor: McpActor = { id: 1, role: "admin", clientId: "test-lessons", scopes: ["lessons:read", "lessons:write"] };

test("vimeo urls: only real vimeo video links, same video in any form has the same id", () => {
  assert.equal(vimeoId("https://vimeo.com/1169875844?fl=ml&fe=ec"), "1169875844");
  assert.equal(vimeoId("https://vimeo.com/1169875844/abc123def"), "1169875844");
  assert.equal(vimeoId("https://player.vimeo.com/video/1169875844?h=abc"), "1169875844");
  assert.equal(vimeoId("http://vimeo.com/1169875844"), null);
  assert.equal(vimeoId("https://vimeo.com.evil.test/1169875844"), null);
  assert.equal(vimeoId("https://youtube.com/watch?v=1169875844"), null);
  assert.equal(vimeoId("https://vimeo.com/showcase/1169875844"), null);
  assert.equal(vimeoId("not a url"), null);
});

test("duration is stored the way the site shows it", () => {
  assert.equal(durationText(2700), "45 分鐘");
  assert.equal(durationText(20), "1 分鐘");
  assert.equal(durationText(89), "1 分鐘");
  assert.equal(durationText(90), "2 分鐘");
});

test("schemas reject fields agents must not set", () => {
  const base = { courseId: 1, title: "第一堂", summary: "摘要", durationSeconds: 600, vimeoUrl: "https://vimeo.com/1169875844" };
  assert.doesNotThrow(() => createLessonSchema.parse(base));
  for (const extra of [{ unlocked: true }, { isPublic: true }, { tierRequired: "full" }, { lessonNumber: 1 }, { slug: "x" }]) {
    assert.throws(() => createLessonSchema.parse({ ...base, ...extra }), JSON.stringify(extra));
    assert.throws(() => updateLessonSchema.parse({ id: 1, title: "x", ...extra }), JSON.stringify(extra));
  }
  assert.throws(() => createLessonSchema.parse({ ...base, vimeoUrl: "https://example.com/1" }));
  assert.throws(() => updateLessonSchema.parse({ id: 1 }), /至少/);
  assert.doesNotThrow(() => updateLessonSchema.parse({ id: 1, durationSeconds: 60 }));
});

test("lesson tools: admin only, split by read and write scope", async () => {
  const list = async (a: McpActor) => {
    const server = createMcpServer(a);
    const [x, y] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "t", version: "1" });
    await Promise.all([server.connect(x), client.connect(y)]);
    try { return (await client.listTools()).tools.map(t => t.name).filter(n => LESSON_TOOLS.includes(n)).sort(); }
    catch { return []; } finally { await client.close(); }
  };
  assert.deepEqual(await list(actor), LESSON_TOOLS);
  assert.deepEqual(await list({ ...actor, scopes: ["lessons:read"] }), ["get_lesson", "list_lessons"]);
  assert.deepEqual(await list({ ...actor, scopes: ["courses:read", "finance:write"] }), []);
  assert.deepEqual(await list({ ...actor, role: "sub_admin" }), []);
});

/** 假的資料庫連線：記下每一句 SQL，依內容回固定結果。 */
function fakeDb(lessons: { id: number; courseId: number; slug: string; lessonNumber: number; vimeoUrl: string | null; unlocked?: boolean }[]) {
  const log: { sql: string; args: unknown[] }[] = [];
  const conn = {
    release() {},
    async query(sql: string, args: unknown[] = []) {
      log.push({ sql, args });
      const rows = (r: unknown[]) => ({ rows: r, rowCount: r.length });
      if (/FROM courses/.test(sql)) return rows(args[0] === 7 ? [{}] : []);
      if (/MAX\(lesson_number\)/.test(sql)) return rows([{ next: Math.max(0, ...lessons.map(l => l.lessonNumber)) + 1 }]);
      if (/^SELECT slug/.test(sql)) return rows(lessons.map(l => ({ slug: l.slug })));
      if (/^INSERT INTO lessons/.test(sql)) return rows([{ id: 99, courseId: args[0], slug: args[1], lessonNumber: args[2], title: args[3], duration: args[5], unlocked: false, isPublic: false, vimeoUrl: args[6] }]);
      if (/FOR UPDATE/.test(sql)) return rows(lessons.filter(l => l.id === args[0]));
      if (/^SELECT vimeo_url/.test(sql)) return rows(lessons.filter(l => l.id !== args[1] && l.vimeoUrl).map(l => ({ vimeo_url: l.vimeoUrl })));
      if (/^UPDATE lessons/.test(sql)) return rows([{ ...lessons.find(l => l.id === args[0]), title: args[1] }]);
      if (/FROM lessons WHERE course_id/.test(sql)) return rows(lessons.filter(l => l.vimeoUrl));
      if (/MAX\(order_index\)/.test(sql)) return rows([{ base: 3 }]);
      return rows([]);
    },
  };
  mock.method(pool, "connect", async () => conn);
  return log;
}
const input = { courseId: 7, title: "新的一堂", summary: "摘要", durationSeconds: 754, vimeoUrl: "https://vimeo.com/222222222" };

test("create: appended after the last lesson, always locked, keypoints saved", async () => {
  const log = fakeDb([
    { id: 1, courseId: 7, slug: "lesson-1", lessonNumber: 1, vimeoUrl: "https://vimeo.com/111111111" },
    { id: 2, courseId: 7, slug: "lesson-3", lessonNumber: 2, vimeoUrl: null },
  ]);
  const out = await createLesson(actor, { ...input, keypoints: [{ title: "重點一", body: "內容" }] });
  assert.equal(out.status, "created");
  const insert = log.find(q => q.sql.startsWith("INSERT INTO lessons"))!;
  assert.deepEqual(insert.args, [7, "lesson-3-2", 3, "新的一堂", "摘要", "13 分鐘", "https://vimeo.com/222222222"]);
  assert.match(insert.sql, /false,false/, "new lessons are never unlocked or public");
  assert.deepEqual(log.find(q => q.sql.startsWith("INSERT INTO lesson_contents"))!.args, [99, 4, "重點一", "內容"]);
  assert.ok(log.some(q => q.sql === "COMMIT") && log.some(q => /integration_audit/.test(q.sql)));
  mock.restoreAll();
});

test("create: same video in the same course is reported, not added again", async () => {
  const log = fakeDb([{ id: 1, courseId: 7, slug: "lesson-1", lessonNumber: 1, vimeoUrl: "https://player.vimeo.com/video/222222222?h=x" }]);
  const out = await createLesson(actor, input);
  assert.equal(out.status, "duplicate");
  assert.equal(out.lesson.id, 1);
  assert.equal(log.some(q => q.sql.startsWith("INSERT INTO lessons")), false);
  mock.restoreAll();
});

test("create: unknown course is refused and rolled back", async () => {
  const log = fakeDb([]);
  await assert.rejects(createLesson(actor, { ...input, courseId: 8 }), /找不到課程/);
  assert.ok(log.some(q => q.sql === "ROLLBACK"));
  mock.restoreAll();
});

test("update: warns when the lesson is already open, refuses a video another lesson uses", async () => {
  const lessons = [
    { id: 1, courseId: 7, slug: "lesson-1", lessonNumber: 1, vimeoUrl: "https://vimeo.com/111111111", unlocked: true },
    { id: 2, courseId: 7, slug: "lesson-2", lessonNumber: 2, vimeoUrl: "https://vimeo.com/222222222" },
  ];
  let log = fakeDb(lessons);
  const out = await updateLesson(actor, { id: 1, title: "改標題" });
  assert.equal(out.status, "updated");
  assert.match(out.warning ?? "", /學員會立刻看到/);
  assert.doesNotMatch(log.find(q => q.sql.startsWith("UPDATE lessons"))!.sql.split("WHERE")[0], /unlocked|is_public|tier_required|lesson_number/);
  mock.restoreAll();
  log = fakeDb(lessons);
  await assert.rejects(updateLesson(actor, { id: 1, vimeoUrl: "https://vimeo.com/222222222" }), /另一個單元/);
  await assert.rejects(updateLesson(actor, { id: 5, title: "x" }), /找不到/);
  mock.restoreAll();
});
