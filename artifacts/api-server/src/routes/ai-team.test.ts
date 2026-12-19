import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import test from "node:test";
import express from "express";

test("AI team uses Claude and preserves chat validation and follow-ups", async () => {
  const requests: Record<string, any>[] = [];
  const provider = createServer(async (req, res) => {
    let body = "";
    for await (const chunk of req) body += chunk;
    requests.push(JSON.parse(body));
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({
      id: "msg_test", type: "message", role: "assistant",
      model: "claude-sonnet-4-6", stop_reason: "end_turn",
      content: [{ type: "text", text: "建議先配置 AI 客服專員。" }],
      usage: { input_tokens: 1, output_tokens: 1 },
    }));
  });
  provider.listen(0, "127.0.0.1");
  await once(provider, "listening");
  const address = provider.address();
  assert.ok(address && typeof address !== "string");
  const previousBase = process.env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL;
  const previousKey = process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY;
  process.env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL = `http://127.0.0.1:${address.port}/v1`;
  process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY = "local-test-placeholder";
  const { default: router } = await import("./ai-team");
  const app = express();
  app.use(express.json());
  app.use("/api", router);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const appAddress = server.address();
  assert.ok(appAddress && typeof appAddress !== "string");
  const url = `http://127.0.0.1:${appAddress.port}/api/ai-team/chat`;
  try {
    const invalid = await fetch(url, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: [{ role: "user", content: "" }] }),
    });
    assert.equal(invalid.status, 400);
    assert.equal(requests.length, 0);

    // Follow-up avoids the first-turn submission write; no database is used.
    const messages = [
      { role: "user", content: "美甲工作室" },
      { role: "assistant", content: "可以先配置 AI 客服。" },
      { role: "user", content: "客服需要哪些工作說明？" },
    ];
    const response = await fetch(url, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages }),
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      reply: "建議先配置 AI 客服專員。", remainingTurns: 4,
    });
    assert.equal(requests.length, 1);
    assert.equal(requests[0].model, "claude-sonnet-4-6");
    assert.equal(requests[0].max_tokens, 8192);
    assert.match(requests[0].system, /全文 150-220 字，不超過 250 字/);
    assert.match(requests[0].system, /全文 50-100 字、最多 3 個重點/);
    assert.ok(!requests[0].system.includes("600-900"));
    assert.deepEqual(requests[0].messages, messages);
  } finally {
    if (previousBase === undefined) delete process.env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL;
    else process.env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL = previousBase;
    if (previousKey === undefined) delete process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY;
    else process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY = previousKey;
    await Promise.all([
      new Promise<void>((resolve) => server.close(() => resolve())),
      new Promise<void>((resolve) => provider.close(() => resolve())),
    ]);
  }
});
