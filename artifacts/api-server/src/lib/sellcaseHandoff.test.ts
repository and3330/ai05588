import test from "node:test";
import assert from "node:assert/strict";
import { parseHandoffResult, exchangeHandoff, handoffFunnel, ENTREPRENEUR_WEBINAR_ID } from "./sellcaseHandoff";

const id = "fixture-webinar";
const base = { registrationId: "registration-fixture", webinarId: id, selectedSession: null };
test("finite funnel selection preserves staff default and verifies entrepreneur webinar independently", () => {
  assert.equal(handoffFunnel(undefined), "staff");
  assert.equal(handoffFunnel("staff"), "staff");
  assert.equal(handoffFunnel("entrepreneur"), "entrepreneur");
  for (const invalid of ["other", "", ["entrepreneur"], {}, "https://evil.example"]) {
    assert.throws(() => handoffFunnel(invalid), /報名流程無效/);
  }
  const raw = { ...base, webinarId: ENTREPRENEUR_WEBINAR_ID };
  assert.equal(parseHandoffResult(raw, ENTREPRENEUR_WEBINAR_ID, "AI 創業家").title, "AI 創業家");
  assert.throws(() => parseHandoffResult(base, ENTREPRENEUR_WEBINAR_ID, "AI 創業家"));
});
test("instant relative watch link normalizes; contact discarded", () => {
  const r = parseHandoffResult({ ...base, watchUrl: `/webinar/${id}?watchToken=synthetic`,
    contact: { name: "fixture", email: "fixture@example.invalid" } }, id, "體驗課");
  assert.equal(r.kind, "instant");
  assert.equal(r.watchUrl, `https://icta-webinar.com/webinar/${id}?watchToken=synthetic`);
  assert.equal("contact" in r, false);
});
test("UTC session remains scheduled, optional fields omitted, past is not inferred to be instant", () => {
  const r = parseHandoffResult({ ...base, selectedSession: "2020-12-01T12:00:00.000Z" }, id, "體驗課");
  assert.equal(r.kind, "scheduled");
  assert.equal(r.startsAt, "2020-12-01T12:00:00.000Z");
  assert.equal(r.watchUrl, undefined);
  assert.equal(parseHandoffResult(base, id, "體驗課").watchUrl, undefined);
});
test("reject mismatched webinar, missing time, unsafe watch URLs", () => {
  assert.throws(() => parseHandoffResult(base, "other", "體驗課"));
  assert.throws(() => parseHandoffResult({ ...base, selectedSession: undefined }, id, "體驗課"));
  for (const watchUrl of ["https://evil.example/webinar/x", "//evil.example", "javascript:alert(1)",
    `https://user@icta-webinar.com/webinar/${id}`, "https://icta-webinar.com/webinar/other",
    "https://icta-webinar.com.evil.example/", `http://icta-webinar.com/webinar/${id}`]) {
    assert.throws(() => parseHandoffResult({ ...base, watchUrl }, id, "體驗課"));
  }
});
test("exchange fixed destination, no Origin forwarding, no retries or provider error disclosure", async () => {
  const original = globalThis.fetch;
  let calls = 0;
  try {
    globalThis.fetch = (async (url, options) => {
      calls++;
      assert.equal(url, "https://icta-webinar.com/api/external/handoffs/exchange");
      assert.equal((options!.headers as Record<string,string>)["X-External-Destination"], "https://noncodingai.com");
      assert.equal((options!.headers as Record<string,string>).Origin, undefined);
      assert.equal(options!.redirect, "error");
      return new Response(JSON.stringify(base));
    }) as typeof fetch;
    assert.equal((await exchangeHandoff("synthetic", "fixture-only", id, "課")).kind, "instant");
    assert.equal(calls, 1);
    globalThis.fetch = (async () => { calls++; return new Response('{"message":"sensitive-provider-details"}', { status: 401 }); }) as typeof fetch;
    await assert.rejects(exchangeHandoff("synthetic", "fixture-only", id, "課"), /交接已失效/);
    assert.equal(calls, 2);
    globalThis.fetch = (async () => { calls++; throw new Error("sensitive-network-data"); }) as typeof fetch;
    await assert.rejects(exchangeHandoff("synthetic", "fixture-only", id, "課"), /交接結果無法確認/);
    assert.equal(calls, 3);
  } finally { globalThis.fetch = original; }
});
