// One registration counts once for Meta custom conversion 1479981350706465 (2026-12-16).
// Run after `pnpm --filter @workspace/seminar-landing build`:
//   node tests/pixel-dedupe.browser.test.mjs
// Mocked API only: no SellCase, Meta or database call. Uses a SAME-ORIGIN host page with an iframe
// (Replit's Chromium does not let an external-domain iframe navigate back to 127.0.0.1), which is
// what the browser sees after SellCase navigates its iframe to our thanks page.
// - Thanks page inside an iframe: no fbq at all (0 PageView, 0 CompleteRegistration), no GA4 sign_up,
//   and the parent still gets "ai-university:handoff-ready".
// - Top-level /physical-classes/thanks and /physical-classes/thanks/vibecoding: PageView 1, CompleteRegistration 1.
// - GA4/GTM: a thanks page inside an iframe loads neither gtag.js nor gtm.js, makes 0 requests to
//   googletagmanager.com / google-analytics.com and pushes no gtag config; top-level thanks pages and a
//   normal page push exactly one config (= one page_view) and request gtag.js and gtm.js as before.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { join, extname } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer";

const root = fileURLToPath(new URL("../dist/public/", import.meta.url));
const server = createServer((req, res) => {
  let file = join(root, new URL(req.url, "http://local").pathname);
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
  if (!existsSync(file) || !statSync(file).isFile()) file = join(root, "index.html");
  res.setHeader("Content-Type", ({ ".js": "text/javascript", ".css": "text/css", ".html": "text/html" })[extname(file)] || "application/octet-stream");
  res.end(readFileSync(file));
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await puppeteer.launch({ headless: true, executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || "/repl/tools/bin/chromium", args: ["--no-sandbox", "--disable-setuid-sandbox"] });
const webinarId = "53d161f6-68b7-4876-b2f3-ebba3f61d752";

async function preparePage(tag) {
  const page = await browser.newPage();
  const seen = { exchanges: 0, google: [] };
  const result = { kind: "instant", registrationId: `fixture-${tag}`, webinarId, title: "免費說明會",
    watchUrl: `https://icta-webinar.com/webinar/${webinarId}?watchToken=fixture-private` };
  await page.setRequestInterception(true);
  page.on("request", r => {
    const u = new URL(r.url());
    if (u.origin === base && u.pathname === "/__frame-host") {
      const src = `${u.searchParams.get("path")}?handoff=synthetic-${tag}`;
      return r.respond({ contentType: "text/html", body: `<!doctype html><meta charset="utf-8"><script>
        window.received = [];
        addEventListener("message", e => { if (e.origin === location.origin) received.push(e.data && e.data.type); });
      </script><iframe id="f" src="${src}" style="width:400px;height:800px"></iframe>` });
    }
    if (u.pathname.startsWith("/api/sellcase/handoff/")) {
      if (u.pathname.endsWith("/exchange")) seen.exchanges++;
      return r.respond({ contentType: "application/json", body: JSON.stringify(u.pathname.endsWith("/session") ? { ready: true } : result) });
    }
    if (u.pathname.startsWith("/api/")) return r.respond({ contentType: "application/json", body: "{}" });
    if (/(^|\.)(googletagmanager|google-analytics)\.com$/.test(u.hostname)) seen.google.push(u.pathname);
    if (u.origin !== base) return r.respond({ status: 204 }); // Meta, GA, GTM: never contacted
    r.continue();
  });
  return { page, seen };
}
const pixelCalls = ctx => ctx.evaluate(() => (window.fbq?.queue || []).map(a => Array.from(a)));
const signUps = ctx => ctx.evaluate(() => (window.dataLayer || []).filter(e => e && e[0] === "event" && e[1] === "sign_up").length);
const count = (calls, event) => calls.filter(c => c[0] === "track" && c[1] === event).length;
const gaConfigs = ctx => ctx.evaluate(() => (window.dataLayer || []).filter(e => e && e[0] === "config").length);
const gaPageViews = ctx => ctx.evaluate(() => (window.dataLayer || []).filter(e => e && e[0] === "event" && e[1] === "page_view").length);
const hasScript = (ctx, part) => ctx.evaluate(p => !!document.querySelector(`script[src*="${p}"]`), part);
async function assertGaLoadedOnce(ctx, seen, label) {
  assert.equal(await gaConfigs(ctx), 1, `${label}: GA4 config (page_view) once`);
  assert.equal(await gaPageViews(ctx), 0, `${label}: no extra manual page_view`);
  assert.equal(await hasScript(ctx, "googletagmanager.com/gtag/js"), true, `${label}: gtag.js loaded`);
  assert.equal(await hasScript(ctx, "googletagmanager.com/gtm.js"), true, `${label}: gtm.js loaded`);
  assert.equal(seen.google.filter(p => p === "/gtag/js").length, 1, `${label}: gtag.js requested once`);
  assert.equal(seen.google.filter(p => p === "/gtm.js").length, 1, `${label}: gtm.js requested once`);
}

try {
  for (const path of ["/physical-classes/thanks", "/physical-classes/thanks/vibecoding", "/seminar-thanks/ai-starter"]) {
    const { page, seen } = await preparePage(`frame${path.replace(/\W+/g, "-")}`);
    await page.goto(`${base}/__frame-host?path=${encodeURIComponent(path)}`, { waitUntil: "domcontentloaded" });
    const frame = await (await page.waitForSelector("#f")).contentFrame();
    await frame.waitForSelector('[data-testid="thanks-instant"]', { timeout: 15000 });
    await page.waitForFunction(() => window.received.includes("ai-university:handoff-ready"), { timeout: 5000 });
    assert.equal(seen.exchanges, 1, "handoff still exchanged once inside the iframe");
    assert.equal(await frame.evaluate(() => typeof window.fbq), "undefined", `${path}: no Pixel inside the iframe`);
    assert.equal(await frame.evaluate(() => !!document.querySelector('script[src*="fbevents.js"]')), false);
    await new Promise(r => setTimeout(r, 1500)); // CompleteRegistration retries every second at top level
    assert.equal(await frame.evaluate(() => typeof window.fbq), "undefined");
    assert.equal(await signUps(frame), 0, `${path}: no GA4 sign_up inside the iframe`);
    assert.equal(await gaConfigs(frame), 0, `${path}: no gtag config inside the iframe`);
    assert.equal(await gaPageViews(frame), 0, `${path}: no page_view inside the iframe`);
    assert.equal(await frame.evaluate(() => typeof window.gtag), "function", `${path}: gtag stays callable`);
    assert.equal(await hasScript(frame, "googletagmanager.com"), false, `${path}: no gtag.js / gtm.js inside the iframe`);
    // The host page has no analytics of its own, so every Google request here would come from the iframe.
    assert.deepEqual(seen.google, [], `${path}: 0 requests to googletagmanager / google-analytics`);
    console.log(`PASS iframe ${path}: 0 PageView, 0 CompleteRegistration, 0 sign_up, 0 GA4/GTM, parent notified`);
    await page.close();
  }

  for (const [path, contentIds, signUp] of [["/physical-classes/thanks", ["ai-staff-gorkbot"], 0], ["/physical-classes/thanks/vibecoding", ["vibecoding"], 1]]) {
    const { page, seen } = await preparePage(`top${path.replace(/\W+/g, "-")}`);
    await page.goto(`${base}${path}?handoff=synthetic-top`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector('[data-testid="thanks-instant"]', { timeout: 15000 });
    await page.waitForFunction(() => (window.fbq?.queue || []).some(a => a[1] === "CompleteRegistration"), { timeout: 5000 });
    const calls = await pixelCalls(page);
    assert.equal(count(calls, "PageView"), 1, `${path}: PageView once`);
    assert.equal(count(calls, "CompleteRegistration"), 1, `${path}: CompleteRegistration once`);
    assert.deepEqual(calls.find(c => c[1] === "CompleteRegistration")[2].content_ids, contentIds);
    assert.equal(await signUps(page), signUp, `${path}: GA4 sign_up count`);
    assert.equal(JSON.stringify(calls).includes("private"), false, "no watch token in pixel payloads");
    await assertGaLoadedOnce(page, seen, path);
    console.log(`PASS top-level ${path}: PageView 1, CompleteRegistration 1, sign_up ${signUp}, GA4 config 1, gtm.js loaded`);
    await page.close();
  }

  {
    const { page, seen } = await preparePage("normal-page");
    await page.goto(`${base}/physical-classes`, { waitUntil: "domcontentloaded" });
    assert.equal(count(await pixelCalls(page), "PageView"), 1, "/physical-classes: PageView once");
    await assertGaLoadedOnce(page, seen, "/physical-classes");
    console.log("PASS normal page /physical-classes: PageView 1, GA4 config 1, gtm.js loaded");
    await page.close();
  }
} finally { await browser.close(); await new Promise(r => server.close(r)); }
