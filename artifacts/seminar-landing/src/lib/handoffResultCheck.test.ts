// Run: pnpm --filter @workspace/api-server exec node --import tsx --test ../seminar-landing/src/lib/handoffResultCheck.test.ts
import assert from "node:assert/strict";
import test from "node:test";
import { verifiedHandoffResult } from "./handoffResultCheck";

const WEBINAR = "53d161f6-68b7-4876-b2f3-ebba3f61d752";
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
function fake(responses: Array<Response | Error>) {
  const urls: string[] = [];
  const inits: RequestInit[] = [];
  const sleeps: number[] = [];
  return {
    urls, inits, sleeps,
    deps: {
      fetchImpl: async (url: string, init: RequestInit) => {
        urls.push(url); inits.push(init);
        const next = responses.shift();
        if (!next) throw new Error("unexpected extra fetch");
        if (next instanceof Error) throw next;
        return next;
      },
      sleep: async (ms: number) => { sleeps.push(ms); },
    },
  };
}
const ok = () => json(200, { webinarId: WEBINAR, registrationId: "reg-1" });

test("verified result on first try: one session-bound fetch, navigates", async () => {
  const f = fake([ok()]);
  assert.equal(await verifiedHandoffResult("staff", WEBINAR, f.deps), true);
  assert.deepEqual(f.urls, ["/api/sellcase/handoff/result?funnel=staff"]);
  assert.equal(f.inits[0].credentials, "include");
  assert.equal(f.sleeps.length, 0);
});

test("network error then 503 then ok: retried, still navigates", async () => {
  const f = fake([new TypeError("network"), json(503, {}), ok()]);
  assert.equal(await verifiedHandoffResult("staff", WEBINAR, f.deps), true);
  assert.equal(f.urls.length, 3);
  assert.deepEqual(f.sleeps, [800, 1600]);
});

test("transient failures exhaust after 3 attempts: no navigation", async () => {
  const f = fake([json(502, {}), new TypeError("network"), json(500, {})]);
  assert.equal(await verifiedHandoffResult("staff", WEBINAR, f.deps), false);
  assert.equal(f.urls.length, 3);
});

test("4xx is final: no retry, no navigation", async () => {
  const f = fake([json(404, { message: "尚未確認報名資訊" })]);
  assert.equal(await verifiedHandoffResult("staff", WEBINAR, f.deps), false);
  assert.equal(f.urls.length, 1);
});

test("result for another webinar or without registrationId never navigates", async () => {
  assert.equal(await verifiedHandoffResult("staff", WEBINAR, fake([json(200, { webinarId: "other", registrationId: "r" })]).deps), false);
  assert.equal(await verifiedHandoffResult("staff", WEBINAR, fake([json(200, { webinarId: WEBINAR })]).deps), false);
  assert.equal(await verifiedHandoffResult("staff", WEBINAR, fake([new Response("not json", { status: 200 })]).deps), false);
});

test("course funnel is URL-encoded", async () => {
  const f = fake([ok()]);
  await verifiedHandoffResult("course:ai-starter", WEBINAR, f.deps);
  assert.deepEqual(f.urls, ["/api/sellcase/handoff/result?funnel=course%3Aai-starter"]);
});
