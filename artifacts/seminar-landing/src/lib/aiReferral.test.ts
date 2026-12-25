// Run: pnpm --filter @workspace/api-server run test:ai-referral
import assert from "node:assert/strict";
import test from "node:test";
import { AI_REFERRAL_TTL_MS, captureAiReferral, withAiReferral, type AiReferralDeps } from "./aiReferral";

const NOW = 1_765_800_000_000;
function visitor() {
  const data = new Map<string, string>();
  const store = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v); }, removeItem: (k: string) => { data.delete(k); } };
  const at = (over: Partial<AiReferralDeps>): AiReferralDeps => ({ search: "", referrer: "", store, now: NOW, ...over });
  return { visit: (search = "", referrer = "", now = NOW) => captureAiReferral(at({ search, referrer, now })), source: (now = NOW) => withAiReferral("webout", at({ now })) };
}

test("a visit from an assistant marks a later order, by utm_source or by referrer", () => {
  for (const [search, referrer, id] of [
    ["?utm_source=chatgpt.com", "", "chatgpt"], ["", "https://chatgpt.com/", "chatgpt"],
    ["", "https://www.perplexity.ai/search?q=x", "perplexity"], ["", "https://gemini.google.com/", "gemini"],
  ]) {
    const v = visitor(); v.visit(search, referrer); v.visit(); // the second visit is direct
    assert.equal(v.source(), `ai_${id}|webout`);
  }
});

test("other visitors keep the plain source", () => {
  for (const [search, referrer] of [["", ""], ["", "https://www.google.com/"], ["?utm_source=fb", ""], ["", "https://chatgpt.com.evil.example/"]]) {
    const v = visitor(); v.visit(search, referrer); assert.equal(v.source(), "webout");
  }
});

test("a later ad replaces it, and it ends after 30 days", () => {
  const v = visitor(); v.visit("", "https://chatgpt.com/");
  assert.equal(v.source(NOW + AI_REFERRAL_TTL_MS - 1), "ai_chatgpt|webout");
  assert.equal(v.source(NOW + AI_REFERRAL_TTL_MS), "webout");
  v.visit("?fbclid=abc", "https://l.facebook.com/"); assert.equal(v.source(), "webout");
});

test("blocked or damaged storage never stops a checkout", () => {
  const broken = { getItem: () => { throw new Error("blocked"); }, setItem() {}, removeItem() {} };
  assert.equal(withAiReferral("webout", { search: "", referrer: "", store: broken, now: NOW }), "webout");
  assert.equal(withAiReferral("webout", { search: "", referrer: "", store: null, now: NOW }), "webout");
  assert.equal(withAiReferral("webout", { search: "", referrer: "", store: { ...broken, getItem: () => "{" }, now: NOW }), "webout");
});
