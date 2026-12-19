// Runs the real inline <head> scripts of index.html in a sandbox (no network, no Meta/Google request).
// Run: node --test artifacts/seminar-landing/tests/pixel-frame-guard.test.mjs
// One registration must count once for custom conversion 1479981350706465 (PageView, URL contains
// /physical-classes/thanks) and once in GA4: a thanks page inside the SellCase iframe loads no Meta
// Pixel, no gtag.js, no GTM container and sends no gtag config/page_view; the top-level thanks page
// and every other page are unchanged (Pixel PageView 1, GA4 config 1, gtm.js loaded).
// Override the file under test with INDEX_HTML=<path> (used for the reverse check against the old file).
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const html = readFileSync(process.env.INDEX_HTML || new URL("../index.html", import.meta.url), "utf8");
const head = html.slice(0, html.indexOf("</head>"));
// Inline scripts in document order: handoff (defines aiuThanksPage), GTM, GA4 gtag, Pixel base code.
const scripts = [...head.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1])
  .filter(s => ["takeSellCaseHandoff", "GTM-5NBLHJMK", "'config', 'G-GHFET5ZYF3'", "fbq('init'"].some(k => s.includes(k)));
assert.equal(scripts.length, 4, "handoff, GTM, GA4 and Pixel scripts found in index.html");
assert.ok(scripts[0].includes("takeSellCaseHandoff"), "handoff script runs before any analytics");
// Static <script src> tags in <head> always load, whatever the frame is.
const staticSrcs = [...head.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map(m => m[1]);

/** framed: false | true | "throws" (cross-origin top access raising). */
function load(pathname, framed, search = "") {
  const loaded = [...staticSrcs];
  const insert = el => { if (el && el.src) loaded.push(String(el.src)); };
  const ctx = {
    location: { pathname, search },
    history: { state: null, replaceState() {} },
    document: {
      createElement: tag => ({ tag }),
      head: { appendChild: insert },
      getElementsByTagName: () => [{ parentNode: { insertBefore: insert } }],
    },
    URLSearchParams, Date,
  };
  ctx.window = ctx;
  ctx.self = ctx;
  if (framed === "throws") Object.defineProperty(ctx, "top", { get() { throw new Error("SecurityError"); } });
  else ctx.top = framed ? {} : ctx;
  vm.createContext(ctx);
  for (const s of scripts) vm.runInContext(s, ctx);
  const calls = (ctx.fbq?.queue || []).map(a => Array.from(a));
  const dl = (ctx.dataLayer || []).map(e => (e && typeof e.length === "number" ? Array.from(e) : e));
  return {
    ctx, calls, dl,
    pixelScriptLoaded: loaded.some(s => s.includes("fbevents.js")),
    gtagLoaded: loaded.some(s => s.includes("googletagmanager.com/gtag/js")),
    gtmLoaded: loaded.some(s => s.includes("googletagmanager.com/gtm.js")),
  };
}
const count = (calls, event) => calls.filter(c => c[0] === "track" && c[1] === event).length;
const gaConfigs = dl => dl.filter(e => Array.isArray(e) && e[0] === "config").length;
const gaPageViews = dl => dl.filter(e => Array.isArray(e) && e[0] === "event" && e[1] === "page_view").length;
const gtmStarts = dl => dl.filter(e => e && !Array.isArray(e) && e.event === "gtm.js").length;
const THANKS = ["/physical-classes/thanks", "/physical-classes/thanks/vibecoding", "/physical-classes/thanks/vibecoding/", "/thank-you", "/seminar-thanks/ai-starter",
  "/seminar-thanks/ai-starter-kids", "/seminar-thanks/ai-starter-kids/"];

for (const path of THANKS) {
  for (const framed of [true, "throws"]) {
    test(`iframe ${path} (top ${framed === true ? "differs" : "access throws"}): no Pixel, no GA4, no GTM`, () => {
      const r = load(path, framed, "?handoff=synthetic");
      assert.equal(typeof r.ctx.fbq, "undefined", "fbq not defined inside the iframe");
      assert.equal(r.calls.length, 0);
      assert.equal(r.pixelScriptLoaded, false, "fbevents.js not loaded inside the iframe");
      assert.equal(r.gtagLoaded, false, "gtag.js not loaded inside the iframe");
      assert.equal(r.gtmLoaded, false, "gtm.js not loaded inside the iframe");
      assert.equal(gaConfigs(r.dl), 0, "no gtag config inside the iframe");
      assert.equal(gtmStarts(r.dl), 0, "no GTM start event inside the iframe");
      assert.equal(typeof r.ctx.gtag, "function", "SPA gtag calls stay safe");
      r.ctx.gtag("event", "page_view");
      r.ctx.gtag("event", "sign_up", { method: "sellcase" });
      assert.equal(r.ctx.dataLayer.length, 0, "gtag is a no-op inside the iframe");
      assert.equal(typeof r.ctx.takeSellCaseHandoff, "function", "handoff is still consumed by the SPA");
      assert.equal(r.ctx.takeSellCaseHandoff(), "synthetic");
    });
  }
  test(`top-level ${path}: Pixel PageView 1, GA4 config 1, GTM loaded`, () => {
    const r = load(path, false);
    assert.equal(count(r.calls, "PageView"), 1);
    assert.deepEqual(r.calls[0], ["init", "800026856512330"]);
    assert.equal(r.pixelScriptLoaded, true);
    assert.equal(gaConfigs(r.dl), 1);
    assert.equal(gaPageViews(r.dl), 0, "page_view comes from config only, not sent twice");
    assert.deepEqual(r.dl.find(e => Array.isArray(e) && e[0] === "config"), ["config", "G-GHFET5ZYF3"]);
    assert.equal(r.gtagLoaded, true);
    assert.equal(r.gtmLoaded, true);
    assert.equal(gtmStarts(r.dl), 1);
  });
}

test("non-thanks pages keep Pixel, GA4 and GTM even when framed (unchanged behaviour)", () => {
  for (const path of ["/", "/physical-classes"]) {
    for (const framed of [false, true]) {
      const r = load(path, framed);
      assert.equal(count(r.calls, "PageView"), 1, `${path} framed=${framed}`);
      assert.equal(gaConfigs(r.dl), 1, `${path} framed=${framed}`);
      assert.equal(r.gtagLoaded && r.gtmLoaded, true, `${path} framed=${framed}`);
    }
  }
});

test("look-alike paths are not treated as thanks pages", () => {
  for (const path of ["/physical-classes/thanks-x", "/physical-classes/thanks/other", "/seminar-thanks/"]) {
    const r = load(path, true);
    assert.equal(count(r.calls, "PageView"), 1, path);
    assert.equal(gaConfigs(r.dl), 1, path);
    assert.equal(r.gtmLoaded, true, path);
  }
});
