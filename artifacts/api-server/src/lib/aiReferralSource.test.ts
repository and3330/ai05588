import assert from "node:assert/strict";
import test from "node:test";
import { aiReferralLabel, aiSourceFromOrderNote } from "./aiReferralSource";

test("only sources the public site marked are counted as an AI recommendation", () => {
  assert.equal(aiReferralLabel("ai_chatgpt|webout"), "AI 推薦（ChatGPT）");
  for (const source of [null, undefined, "", "webout", "ai_video_checkout", "ai_unknown|webout", "ai_constructor|x"]) assert.equal(aiReferralLabel(source), undefined);
});

test("a course order's note gives its AI mark and nothing else", () => {
  assert.equal(aiSourceFromOrderNote(JSON.stringify({ bundleId: "x", source: "ai_gemini|seminar_offer:kids" })), "ai_gemini|seminar_offer:kids");
  for (const note of [null, "", "ordinary text", '{"ai_', JSON.stringify({ source: "webout" }), JSON.stringify({ source: "ai_video_checkout" }), JSON.stringify({ memo: "ai_chatgpt|x" })]) {
    assert.equal(aiSourceFromOrderNote(note), null);
  }
});
