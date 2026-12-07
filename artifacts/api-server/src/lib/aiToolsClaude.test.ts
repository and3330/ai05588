import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { GenerateAiToolBody } from "@workspace/api-zod";
import { AI_TOOLS, getToolById, type AiToolDef } from "../ai-tools-config";
import { calculateCredits } from "./credit-billing";

const compiled = ts.transpileModule(
  fs.readFileSync(new URL("../routes/ai-tools.ts", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } },
).outputText;

/** Real route, schema, built-in prompts and billing formula; no network or database writes. */
function fixture(options: {
  configured?: boolean; credits?: boolean; failure?: "open" | "stream" | "usage" | "save";
  custom?: AiToolDef; video?: AiToolDef; disabled?: boolean; enrolled?: boolean;
} = {}) {
  const state = {
    requests: [] as any[], saved: [] as any[], reserved: 0, refunded: 0,
    settled: [] as any[], chunks: [] as string[], status: 200, json: null as any, ended: false,
  };
  const handlers = new Map<string, any>();
  const schema = Object.fromEntries(
    ["aiToolResultsTable", "customAiToolsTable", "aiToolOverridesTable", "lessonsTable", "usersTable"]
      .map(name => [name, { name, id: "id", toolId: "toolId" }]),
  );
  const db = {
    select: () => ({ from: (table: any) => {
      const rows = table === schema.usersTable ? [{ role: "admin" }]
        : table === schema.aiToolOverridesTable ? (options.disabled ? [{ enabled: false }] : [])
        : table === schema.customAiToolsTable && options.custom ? [{ ...options.custom, toolId: options.custom.id, enabled: true }]
        : [];
      return { where: () => ({ limit: async () => rows }) };
    } }),
    insert: () => ({ values: (row: any) => ({ returning: async () => {
      if (options.failure === "save") throw new Error("mock save failed");
      state.saved.push(row); return [{ id: 42 }];
    } }) }),
  };
  const modules: Record<string, unknown> = {
    express: { Router: () => ({ post: (path: string, fn: any) => handlers.set(path, fn), get() {} }) },
    "@workspace/db": { db }, "@workspace/db/schema": schema,
    "drizzle-orm": { eq() {}, and() {}, desc() {} },
    "@workspace/api-zod": { GenerateAiToolBody },
    "../ai-tools-config": { getToolById },
    "../video-course-tools-config": { VIDEO_COURSE_TOOLS: [], getVideoToolById: (id: string) => options.video?.id === id ? options.video : undefined },
    "../lib/courseAccess": { isUserEnrolledInCourse: async () => options.enrolled !== false },
    "../lib/credit-billing": {
      calculateCredits,
      reserveCredits: async () => { state.reserved++; return options.credits !== false; },
      refundReservation: async () => { state.refunded++; },
      settleCredits: async (...args: any[]) => { state.settled.push(args); },
    },
    "../lib/anthropic-client": {
      isAnthropicConfigured: () => options.configured !== false, CLAUDE_VISION_MODEL: "claude-sonnet-4-6",
      getAnthropicClient: () => ({ messages: { stream: (request: any) => {
        state.requests.push(request);
        if (options.failure === "open") throw new Error("mock provider rejected request");
        return {
          async *[Symbol.asyncIterator]() {
            yield { type: "content_block_delta", delta: { type: "text_delta", text: "Claude " } };
            if (options.failure === "stream") throw new Error("mock stream interrupted");
            yield { type: "content_block_delta", delta: { type: "thinking_delta", thinking: "not output" } };
            yield { type: "content_block_delta", delta: { type: "text_delta", text: "成果" } };
          },
          finalMessage: async () => {
            if (options.failure === "usage") throw new Error("mock final message failed");
            return { usage: { input_tokens: 1000, output_tokens: 500 } };
          },
        };
      } } }),
    },
  };
  vm.runInNewContext(compiled, {
    exports: {}, console: { error() {} },
    // Any ARK import, network request or real DB module fails this test immediately.
    require: (id: string) => { assert.ok(id in modules, `Unexpected dependency: ${id}`); return modules[id]; },
  });
  const run = async (toolId = "life-positioning", extra: Record<string, unknown> = {}, userId?: number) => {
    const res: any = {
      headersSent: false,
      status(code: number) { state.status = code; return this; },
      json(value: any) { state.json = value; },
      setHeader() {}, flushHeaders() { this.headersSent = true; },
      write(chunk: string) { state.chunks.push(chunk); },
      end() { state.ended = true; },
    };
    await handlers.get("/ai-tools/generate")({
      session: { userId: userId ?? 7 }, body: { toolId, inputs: { skills: "測試技能", whoAmI: "測試介紹" }, ...extra },
    }, res);
    return state;
  };
  return { state, run };
}

for (const toolId of ["life-positioning", "self-introduction"]) {
  test(`${toolId}: Claude text SSE, saved result and token billing without ARK`, async () => {
    const f = fixture(), s = await f.run(toolId);
    assert.equal(s.status, 200); assert.equal(s.requests.length, 1);
    assert.equal(s.requests[0].model, "claude-sonnet-4-6");
    assert.equal(s.requests[0].max_tokens, 8192);
    assert.equal(s.requests[0].system, getToolById(toolId)!.systemPrompt);
    assert.equal(s.saved[0].result, "Claude 成果");
    assert.equal(s.refunded, 0);
    assert.equal(s.settled[0][1], calculateCredits({ promptTokens: 1000, completionTokens: 500, totalTokens: 1500 }));
    const events = s.chunks.map(chunk => JSON.parse(chunk.slice(6)));
    assert.deepEqual(events.slice(0, 2), [{ content: "Claude " }, { content: "成果" }]);
    assert.equal(events[2].done, true); assert.equal(events[2].tokenUsage.totalTokens, 1500);
    assert.equal(s.ended, true);
  });
}

test("all other built-in tools also use Claude", async () => {
  for (const tool of AI_TOOLS.filter(t => !t.imageRequired)) {
    const f = fixture();
    await f.run(tool.id);
    assert.equal(f.state.requests.length, 1, tool.id);
    assert.equal(f.state.requests[0].system, tool.systemPrompt, tool.id);
  }
});

test("custom tools use Claude without changing the configured prompt", async () => {
  const custom: AiToolDef = { id: "custom-fixture", name: "自訂", description: "", systemPrompt: "custom prompt", fields: [], lessonNumber: 0 };
  const f = fixture({ custom });
  await f.run(custom.id);
  assert.equal(f.state.requests[0].system, custom.systemPrompt);
});

test("vision tools keep raw-body images as Claude base64 blocks", async () => {
  const video: AiToolDef = { id: "vision-fixture", name: "圖片工具", description: "", systemPrompt: "vision prompt", fields: [], lessonNumber: 0, imageInput: "multiple", imageRequired: true };
  const f = fixture({ video });
  await f.run(video.id, { images: ["data:image/png;base64,aGVsbG8=", "data:image/svg+xml;base64,invalid"] });
  const content = f.state.requests[0].messages[0].content;
  assert.equal(content.length, 2);
  assert.equal(content[1].source.media_type, "image/png");
  assert.equal(content[1].source.data, "aGVsbG8=");
});

test("missing Claude configuration rejects before reserving credits", async () => {
  const f = fixture({ configured: false }), s = await f.run();
  assert.equal(s.status, 500); assert.equal(s.reserved, 0); assert.equal(s.requests.length, 0);
});

test("insufficient credits never calls Claude", async () => {
  const f = fixture({ credits: false }), s = await f.run();
  assert.equal(s.status, 402); assert.equal(s.requests.length, 0);
});

for (const failure of ["open", "stream", "usage", "save"] as const) {
  test(`${failure} failure refunds once and never signals success or final billing`, async () => {
    const f = fixture({ failure }), s = await f.run();
    assert.equal(s.refunded, 1); assert.equal(s.settled.length, 0);
    const events = s.chunks.map(chunk => JSON.parse(chunk.slice(6)));
    assert.ok(events.some(e => e.error === "AI 生成失敗，請稍後再試"));
    assert.ok(events.every(e => !e.done)); assert.equal(s.ended, true);
    assert.equal(s.saved.length, 0);
  });
}

test("disabled tools still reject before credits and Claude", async () => {
  const f = fixture({ disabled: true }), s = await f.run();
  assert.equal(s.status, 400); assert.equal(s.reserved, 0); assert.equal(s.requests.length, 0);
});
