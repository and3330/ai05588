// AI 大學幼幼班 thanks page (/seminar-thanks/ai-starter-kids): Meta Pixel 800026856512330.
// Run: node --test artifacts/seminar-landing/tests/ai-starter-kids-thanks.test.mjs
// No network and no real Meta request: the real inline <head> scripts of index.html and the real
// src/lib/aiStarterKidsPixel.ts + staffPixel.ts (transpiled in memory) run in a sandbox with a fake fbq.
// The page's effect is `useEffect(() => startAiStarterKidsThanks(), [])`; React StrictMode is
// simulated as effect -> cleanup -> effect.
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const read = rel => readFileSync(new URL(rel, import.meta.url), "utf8");
const PIXEL_ID = "800026856512330";
const PATHS = ["/seminar-thanks/ai-starter-kids", "/seminar-thanks/ai-starter-kids/"];

// ---------- index.html: PageView ----------
const html = read("../index.html");
const head = html.slice(0, html.indexOf("</head>"));
const headScripts = [...head.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1])
  .filter(s => s.includes("takeSellCaseHandoff") || s.includes("fbq('init'"));
assert.equal(headScripts.length, 2, "handoff and Pixel scripts found in index.html");

function loadHead(pathname, framed) {
  const loaded = [];
  const insert = el => { if (el && el.src) loaded.push(String(el.src)); };
  const ctx = {
    location: { pathname, search: "" },
    history: { state: null, replaceState() {} },
    document: {
      createElement: tag => ({ tag }),
      head: { appendChild: insert },
      getElementsByTagName: () => [{ parentNode: { insertBefore: insert } }],
    },
    URLSearchParams,
  };
  ctx.window = ctx;
  ctx.self = ctx;
  ctx.top = framed ? {} : ctx;
  vm.createContext(ctx);
  for (const s of headScripts) vm.runInContext(s, ctx);
  return { ctx, calls: Array.from(ctx.fbq?.queue || [], a => Array.from(a)), pixelLoaded: loaded.some(s => s.includes("fbevents.js")) };
}

for (const path of PATHS) {
  test(`index.html top-level ${path}: init ${PIXEL_ID} once, PageView once`, () => {
    const r = loadHead(path, false);
    assert.deepEqual(r.calls.filter(c => c[0] === "init"), [["init", PIXEL_ID]]);
    assert.deepEqual(r.calls.filter(c => c[0] === "track"), [["track", "PageView"]]);
    assert.equal(r.pixelLoaded, true);
  });
  test(`index.html iframe ${path}: Pixel not loaded`, () => {
    const r = loadHead(path, true);
    assert.equal(typeof r.ctx.fbq, "undefined");
    assert.equal(r.calls.length, 0);
    assert.equal(r.pixelLoaded, false);
  });
}

// ---------- page effect: CompleteRegistration ----------
const sources = { "./aiStarterKidsPixel": read("../src/lib/aiStarterKidsPixel.ts"), "./staffPixel": read("../src/lib/staffPixel.ts") };
const compiled = Object.fromEntries(Object.entries(sources).map(([name, source]) =>
  [name, ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText]));

/** One page load: fresh module state. framed: false | true | "throws"; fbq: "ready" | "late" | "never". */
function pageLoad({ framed = false, fbq = "ready" } = {}) {
  const events = [];
  const storage = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), size: () => m.size }; };
  const timers = new Map();
  let nextTimer = 1;
  const assigned = [];
  const win = {
    location: { href: "https://noncodingai.com/seminar-thanks/ai-starter-kids/", pathname: "/seminar-thanks/ai-starter-kids/" },
  };
  win.self = win;
  if (framed === "throws") Object.defineProperty(win, "top", { get() { throw new Error("SecurityError"); } });
  else win.top = framed ? { location: { assign: url => assigned.push(url) } } : win;
  const realFbq = (...args) => events.push(args);
  if (fbq === "ready") win.fbq = realFbq;
  const ctx = {
    window: win, localStorage: storage(), sessionStorage: storage(), Set,
    setInterval: fn => { const id = nextTimer++; timers.set(id, fn); return id; },
    clearInterval: id => { timers.delete(id); },
  };
  vm.createContext(ctx);
  const cache = {};
  const load = name => {
    if (cache[name]) return cache[name].exports;
    assert.ok(compiled[name], `unexpected import ${name}`);
    const module = cache[name] = { exports: {} };
    vm.runInContext(`(function (exports, require, module) {${compiled[name]}\n})`, ctx)(module.exports, load, module);
    return module.exports;
  };
  const lib = load("./aiStarterKidsPixel");
  return {
    lib, events, assigned, timers, ctx,
    tick: () => { for (const fn of [...timers.values()]) fn(); },
    fbqArrives: () => { win.fbq = realFbq; },
  };
}
const registrations = events => events.filter(e => e[0] === "track" && e[1] === "CompleteRegistration");
const strictModeMount = lib => { const cleanup = lib.startAiStarterKidsThanks(); cleanup(); return lib.startAiStarterKidsThanks(); };

test("page is wired to the tracker and routed before /seminar-thanks/:slug", () => {
  const page = read("../src/pages/AiStarterKidsThanks.tsx");
  assert.match(page, /useEffect\(\(\) => startAiStarterKidsThanks\(\), \[\]\)/);
  assert.doesNotMatch(page, /fbq|PhysicalClassesBanner|loadHandoff/, "page sends pixel events only through the tracker and verifies no handoff");
  const app = read("../src/App.tsx");
  const slug = app.indexOf('path="/seminar-thanks/:slug"');
  for (const path of PATHS) {
    const at = app.indexOf(`<Route path="${path}" component={AiStarterKidsThanks} />`);
    assert.ok(at > 0 && at < slug, `${path} registered before the :slug route`);
  }
});

test("top-level mount under StrictMode sends CompleteRegistration exactly once, with a clean payload", () => {
  const p = pageLoad();
  strictModeMount(p.lib);
  p.lib.startAiStarterKidsThanks(); // a later remount in the same page load
  p.tick();
  const sent = registrations(p.events);
  assert.equal(sent.length, 1);
  assert.equal(p.events.length, 1, "the page sends nothing else (PageView comes from index.html)");
  assert.equal(sent[0].length, 3, "no eventID or extra argument");
  assert.deepEqual(JSON.parse(JSON.stringify(sent[0][2])), {
    content_name: "AI 大學幼幼班 實體說明會", content_ids: ["ai-starter-kids"], content_type: "product", currency: "TWD", value: 0,
  });
  assert.doesNotMatch(JSON.stringify(sent[0]), /@|token|handoff|https?:|\?|email|phone/i, "no personal data, token or URL");
  assert.equal(p.timers.size, 0, "no timer left running");
  assert.equal(p.ctx.localStorage.size() + p.ctx.sessionStorage.size(), 0, "nothing stored, so a reload sends again");
});

test("a reload (new page load) sends again", () => {
  assert.equal(registrations(pageLoad().events).length, 0);
  for (let i = 0; i < 2; i++) { const p = pageLoad(); strictModeMount(p.lib); assert.equal(registrations(p.events).length, 1); }
});

test("fbq not ready yet: polls, sends once when it arrives, then stops", () => {
  const p = pageLoad({ fbq: "late" });
  strictModeMount(p.lib);
  assert.equal(p.timers.size, 1, "StrictMode cleanup cleared the first timer");
  p.tick();
  assert.equal(p.events.length, 0);
  p.fbqArrives();
  p.tick(); p.tick();
  assert.equal(registrations(p.events).length, 1);
  assert.equal(p.timers.size, 0);
});

test("unmount before fbq arrives clears the timer and sends nothing; polling gives up eventually", () => {
  const p = pageLoad({ fbq: "late" });
  p.lib.startAiStarterKidsThanks()();
  assert.equal(p.timers.size, 0);
  p.fbqArrives();
  p.tick();
  assert.equal(p.events.length, 0);
  const q = pageLoad({ fbq: "never" });
  q.lib.startAiStarterKidsThanks();
  for (let i = 0; i < 100; i++) q.tick();
  assert.equal(q.timers.size, 0);
});

test("inside a same-origin iframe: no event, top window is sent to the thanks URL once", () => {
  const p = pageLoad({ framed: true });
  strictModeMount(p.lib);
  p.tick();
  assert.equal(p.events.length, 0);
  assert.deepEqual(p.assigned, ["https://noncodingai.com/seminar-thanks/ai-starter-kids/"]);
  assert.equal(p.timers.size, 0);
});

test("inside a cross-origin iframe (top access throws): no event, no error", () => {
  const p = pageLoad({ framed: "throws" });
  assert.doesNotThrow(() => strictModeMount(p.lib));
  assert.equal(p.events.length, 0);
});
