// Runs the real inline <head> scripts of index.html in a sandbox (no network, no Meta request).
// Run: node --test artifacts/seminar-landing/tests/pixel-frame-guard.test.mjs
// One registration must count once for custom conversion 1479981350706465 (PageView, URL contains
// /physical-classes/thanks): a thanks page inside the SellCase iframe sends no Meta Pixel event; the
// top-level thanks page sends PageView once; other pages are unchanged.
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const head = html.slice(0, html.indexOf("</head>"));
// The handoff script (defines aiuThanksPage) and the Pixel base code, in document order.
const scripts = [...head.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1])
  .filter(s => s.includes("takeSellCaseHandoff") || s.includes("fbq('init'"));
assert.equal(scripts.length, 2, "handoff script and Pixel base code found in index.html");
assert.ok(scripts[0].includes("takeSellCaseHandoff"), "handoff script runs before the Pixel");

/** framed: false | true | "throws" (cross-origin top access raising). */
function load(pathname, framed, search = "") {
  const inserted = [];
  const ctx = {
    location: { pathname, search },
    history: { state: null, replaceState() {} },
    document: {
      createElement: tag => ({ tag }),
      head: { appendChild() {} },
      getElementsByTagName: () => [{ parentNode: { insertBefore: el => inserted.push(el) } }],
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
  return { ctx, calls, pixelScriptLoaded: inserted.some(el => String(el.src).includes("fbevents.js")) };
}
const count = (calls, event) => calls.filter(c => c[0] === "track" && c[1] === event).length;
const THANKS = ["/physical-classes/thanks", "/physical-classes/thanks/vibecoding", "/physical-classes/thanks/vibecoding/", "/thank-you", "/seminar-thanks/ai-starter"];

for (const path of THANKS) {
  for (const framed of [true, "throws"]) {
    test(`iframe ${path} (top ${framed === true ? "differs" : "access throws"}): no Pixel init, 0 PageView`, () => {
      const { ctx, calls, pixelScriptLoaded } = load(path, framed, "?handoff=synthetic");
      assert.equal(typeof ctx.fbq, "undefined", "fbq not defined inside the iframe");
      assert.equal(calls.length, 0);
      assert.equal(pixelScriptLoaded, false, "fbevents.js not loaded inside the iframe");
      assert.equal(typeof ctx.takeSellCaseHandoff, "function", "handoff is still consumed by the SPA");
      assert.equal(ctx.takeSellCaseHandoff(), "synthetic");
    });
  }
  test(`top-level ${path}: PageView exactly once`, () => {
    const { calls, pixelScriptLoaded } = load(path, false);
    assert.equal(count(calls, "PageView"), 1);
    assert.deepEqual(calls[0], ["init", "800026856512330"]);
    assert.equal(pixelScriptLoaded, true);
  });
}

test("non-thanks pages keep the Pixel even when framed (unchanged behaviour)", () => {
  for (const framed of [false, true]) {
    const { calls } = load("/physical-classes", framed);
    assert.equal(count(calls, "PageView"), 1);
  }
});

test("look-alike paths are not treated as thanks pages", () => {
  for (const path of ["/physical-classes/thanks-x", "/physical-classes/thanks/other", "/seminar-thanks/"]) {
    assert.equal(count(load(path, true).calls, "PageView"), 1, path);
  }
});
