import assert from "node:assert/strict";
import test from "node:test";
import type Anthropic from "@anthropic-ai/sdk";
import { generatePublicAnalysis } from "./publicAnalysisClaude";

function provider(content: unknown[], stop_reason = "end_turn") {
  const requests: unknown[] = [];
  const client = {
    messages: { create: async (request: unknown) => {
      requests.push(request);
      return { content, stop_reason };
    } },
  } as unknown as Anthropic;
  return { client, requests };
}

test("public advisors send system and conversation to Claude", async () => {
  const { client, requests } = provider([
    { type: "thinking", thinking: "not user-facing" },
    { type: "text", text: "  分析" }, { type: "text", text: "結果  " },
  ]);
  const messages = [{ role: "user" as const, content: "我的產業/行業/產品是：餐飲" }];
  assert.equal(await generatePublicAnalysis("產業分析規則", messages, client), "分析結果");
  assert.deepEqual(requests, [{
    model: "claude-sonnet-4-6", max_tokens: 8192,
    system: "產業分析規則", messages,
  }]);
});

test("empty Claude response fails explicitly", async () => {
  const { client } = provider([{ type: "text", text: " " }]);
  await assert.rejects(generatePublicAnalysis("規則", [], client), /no text/);
});

test("truncated Claude response is not presented as complete", async () => {
  const { client } = provider([{ type: "text", text: "未完成" }], "max_tokens");
  await assert.rejects(generatePublicAnalysis("規則", [], client), /truncated/);
});

test("Claude upstream failure propagates without ARK or GPT fallback", async () => {
  let calls = 0;
  const client = { messages: { create: async () => {
    calls++;
    throw new Error("upstream authorization rejected");
  } } } as unknown as Anthropic;
  await assert.rejects(generatePublicAnalysis("規則", [], client), /authorization rejected/);
  assert.equal(calls, 1);
});
