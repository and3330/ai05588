// Run: pnpm --filter @workspace/api-server exec node --import tsx --test ../seminar-landing/src/lib/adAttribution.test.ts
import assert from "node:assert/strict";
import test from "node:test";
import {
  captureAdTouch, currentAdAttribution, withAdAttribution, parseAdTouch,
  FIRST_TOUCH_KEY, VISIT_TOUCH_KEY, FIRST_TOUCH_TTL_MS, type KeyValueStore, type AdAttributionDeps,
} from "./adAttribution";

const store = (): KeyValueStore & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, getItem: k => data.get(k) ?? null, setItem: (k, v) => { data.set(k, v); } };
};
const NOW = 1_765_800_000_000; // 2025-12-15, milliseconds
const deps = (over: Partial<AdAttributionDeps> = {}): AdAttributionDeps =>
  ({ search: "", cookie: "", local: store(), session: store(), now: NOW, ...over });

test("AI 員工 ad landing: utm and fbclid are kept and fbc is built in Meta format when no _fbc cookie", () => {
  const d = deps({ search: "?utm_source=fb&utm_content=test&fbclid=abc&email=a@b.c" });
  captureAdTouch(d);
  const later = { ...d, search: "", now: NOW + 60_000 }; // SPA navigation dropped the query
  const attribution = currentAdAttribution(later);
  assert.deepEqual(attribution, { utm_source: "fb", utm_content: "test", fbclid: "abc", fbc: `fb.1.${NOW}.abc` });
  assert.equal(JSON.stringify([...d.local!.data, ...d.session!.data]).includes("@"), false, "no unrelated query params stored");
});

test("_fbc and _fbp cookies are used as Meta set them", () => {
  const cookie = "a=1; _fbc=fb.1.1765000000000.IwAR_cookie-1; _fbp=fb.1.1765000000001.123456789";
  const attribution = currentAdAttribution(deps({ search: "?fbclid=abc", cookie }));
  assert.equal(attribution.fbc, "fb.1.1765000000000.IwAR_cookie-1");
  assert.equal(attribution.fbp, "fb.1.1765000000001.123456789");
  assert.equal(currentAdAttribution(deps({ cookie: "_fbp=<script>; _fbc=javascript:x" })).fbp, undefined);
});

test("priority: current URL > this visit > first touch (90 days)", () => {
  const local = store(), session = store();
  captureAdTouch(deps({ search: "?utm_source=first&utm_campaign=A", local, session }));
  captureAdTouch(deps({ search: "?utm_source=second", local, session, now: NOW + 1000 }));
  assert.equal(JSON.parse(local.data.get(FIRST_TOUCH_KEY)!).utm_source, "first", "first touch is not overwritten");
  assert.equal(JSON.parse(session.data.get(VISIT_TOUCH_KEY)!).utm_source, "second");
  assert.equal(currentAdAttribution(deps({ local, session })).utm_source, "second");
  assert.equal(currentAdAttribution(deps({ local, session, search: "?utm_source=now" })).utm_source, "now");
  assert.equal(currentAdAttribution(deps({ local, session: store() })).utm_source, "first", "new tab falls back to first touch");
  assert.deepEqual(currentAdAttribution(deps({ local, session: store(), now: NOW + FIRST_TOUCH_TTL_MS })), {}, "expired after 90 days");
  captureAdTouch(deps({ search: "?utm_source=fresh", local, session: store(), now: NOW + FIRST_TOUCH_TTL_MS }));
  assert.equal(JSON.parse(local.data.get(FIRST_TOUCH_KEY)!).utm_source, "fresh", "expired first touch is replaced");
});

test("unsafe values are dropped and long values are cut to 255 characters", () => {
  const touch = parseAdTouch(`?utm_source=${"x".repeat(400)}&utm_medium=%3Cscript%3E&fbclid=a%20b&utm_campaign=${encodeURIComponent("雙12 課程")}`, NOW)!;
  assert.equal(touch.utm_source!.length, 255);
  assert.equal(touch.utm_medium, undefined);
  assert.equal(touch.fbclid, undefined);
  assert.equal(touch.utm_campaign, "雙12 課程");
  assert.equal(parseAdTouch("?handoff=secret&email=x", NOW), null);
});

test("registration URL: visitor's ad values override the configured URL's utm, others are kept", () => {
  const url = new URL("https://icta-webinar.com/embed/register/id?utm_source=admin&utm_medium=site");
  withAdAttribution(url, { utm_source: "fb", fbclid: "abc", fbc: "fb.1.1.abc", fbp: "fb.1.1765000000001.1" });
  assert.equal(url.searchParams.get("utm_source"), "fb");
  assert.equal(url.searchParams.get("utm_medium"), "site");
  assert.equal(url.searchParams.get("fbclid"), "abc");
  assert.equal(url.searchParams.get("fbp"), "fb.1.1765000000001.1");
});

test("blocked storage never throws", () => {
  const broken: KeyValueStore = { getItem: () => { throw new Error("x"); }, setItem: () => { throw new Error("x"); } };
  assert.doesNotThrow(() => captureAdTouch(deps({ search: "?utm_source=fb", local: broken, session: broken })));
  assert.deepEqual(currentAdAttribution(deps({ local: broken, session: broken })), {});
});
