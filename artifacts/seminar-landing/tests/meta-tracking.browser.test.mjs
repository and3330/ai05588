// Meta tracking fixes (2026-12-16). Run after `pnpm --filter @workspace/seminar-landing build`:
//   node tests/meta-tracking.browser.test.mjs
// Mocked SellCase and API only: no registration, provider call, pixel request or database write.
// - AI 員工: ?utm_source=fb&utm_content=test&fbclid=abc reaches the SellCase URL and the handoff exchange body.
// - AI 創業家: a verified registration lands on /physical-classes/thanks/vibecoding, the page-load PageView
//   fires on that URL (Meta custom conversion matches "/physical-classes/thanks"), AI 創業家 content is shown
//   and CompleteRegistration keeps content_ids ["vibecoding"].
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

/** Mocks SellCase + our API. The SellCase form "redirects" its iframe to our thanks page like the real external-thanks flow. */
async function preparePage(handoff) {
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 900 });
  const seen = { exchanges: [], results: [] };
  const result = { kind: "instant", registrationId: `fixture-${handoff}`, webinarId, title: "免費體驗課",
    watchUrl: `https://icta-webinar.com/webinar/${webinarId}?watchToken=fixture-private` };
  await page.setRequestInterception(true);
  page.on("request", r => {
    const u = new URL(r.url());
    if (u.pathname === "/api/sellcase/registration") return r.respond({ contentType: "application/json", body: JSON.stringify({
      canRegister: true, webinarId, webinarTitle: "免費體驗課", registrationUrl: `https://icta-webinar.com/register/${webinarId}?utm_source=admin&utm_medium=site`,
    }) });
    if (u.origin === "https://icta-webinar.com" && u.pathname === `/embed/register/${webinarId}`) {
      seen.embed = u;
      return r.respond({ contentType: "text/html", body: `<p>form</p><script>setTimeout(()=>location.assign(${JSON.stringify(`${base}/physical-classes/thanks?handoff=${handoff}`)}),300)</script>` });
    }
    if (u.pathname.startsWith("/api/sellcase/handoff/")) {
      if (u.pathname.endsWith("/exchange")) seen.exchanges.push({ funnel: u.searchParams.get("funnel"), body: JSON.parse(r.postData()) });
      if (u.pathname.endsWith("/result")) seen.results.push(u.searchParams.get("funnel"));
      return r.respond({ contentType: "application/json", body: JSON.stringify(u.pathname.endsWith("/session") ? { ready: true } : result) });
    }
    if (u.pathname.startsWith("/api/")) return r.respond({ contentType: "application/json", body: "{}" });
    if (u.origin !== base) return r.respond({ status: 204 }); // includes connect.facebook.net: no real pixel request
    r.continue();
  });
  return { page, seen };
}
// The Pixel base code in index.html queues calls on window.fbq until fbevents.js loads (blocked here).
const pixelCalls = page => page.evaluate(() => (window.fbq?.queue || []).map(a => Array.from(a)));

try {
  // ---- (3) AI 員工: ad parameters reach SellCase and the stored handoff ----
  {
    const { page, seen } = await preparePage("synthetic-staff");
    await page.goto(`${base}/physical-classes?utm_source=fb&utm_content=test&fbclid=abc`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector('[data-testid="final-register"]');
    await page.$eval('[data-testid="final-register"]', el => el.click());
    await page.waitForSelector('[role="dialog"] iframe');
    const src = new URL(await page.$eval('[role="dialog"] iframe', el => el.src));
    assert.equal(src.pathname, `/embed/register/${webinarId}`);
    assert.equal(src.searchParams.get("utm_source"), "fb", "ad utm_source wins over the configured URL");
    assert.equal(src.searchParams.get("utm_medium"), "site", "configured utm kept when the ad has none");
    assert.equal(src.searchParams.get("utm_content"), "test");
    assert.equal(src.searchParams.get("fbclid"), "abc");
    assert.match(src.searchParams.get("fbc"), /^fb\.1\.\d{13}\.abc$/);
    await page.waitForFunction(() => location.pathname === "/physical-classes/thanks", { timeout: 15000 });
    await page.waitForSelector('[data-testid="link-watch-now"]');
    assert.equal(seen.exchanges.length, 1);
    assert.equal(seen.exchanges[0].funnel, "staff");
    assert.equal(seen.exchanges[0].body.handoff, "synthetic-staff");
    assert.equal(seen.exchanges[0].body.attribution.utm_source, "fb");
    assert.equal(seen.exchanges[0].body.attribution.utm_content, "test");
    assert.equal(seen.exchanges[0].body.attribution.fbclid, "abc");
    assert.match(seen.exchanges[0].body.attribution.fbc, /^fb\.1\.\d{13}\.abc$/);
    assert.ok(await page.$('[data-testid="thanks-instant"]'));
    const registration = (await pixelCalls(page)).filter(c => c[1] === "CompleteRegistration");
    assert.equal(registration.length, 1);
    assert.deepEqual(registration[0][2].content_ids, ["ai-staff-gorkbot"]);
    console.log("PASS AI 員工: utm/fbclid/fbc in SellCase URL and handoff exchange body; staff thanks unchanged");
    await page.close();
  }

  // ---- (2) AI 創業家: lands under /physical-classes/thanks with its own content ----
  {
    const { page, seen } = await preparePage("synthetic-vibe");
    await page.goto(`${base}/course/vibecoding?utm_source=fb-vibe`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector('[data-testid="entrepreneur-floating-register"]');
    await page.$eval('[data-testid="entrepreneur-floating-register"]', el => el.click());
    await page.waitForSelector('[role="dialog"] iframe');
    await page.waitForFunction(() => location.pathname === "/physical-classes/thanks/vibecoding", { timeout: 15000 });
    await page.waitForSelector('[data-testid="link-watch-now"]');
    assert.equal(await page.evaluate(() => location.href), `${base}/physical-classes/thanks/vibecoding`);
    assert.ok(seen.results.every(f => f === "staff"), "verified on the shared live room's funnel");
    assert.equal(seen.exchanges[0]?.body.attribution?.utm_source, "fb-vibe");
    const calls = await pixelCalls(page);
    assert.deepEqual(calls.filter(c => c[0] === "track" && c[1] === "PageView").length, 1, "PageView on load of the vibecoding thanks URL");
    const registration = calls.filter(c => c[1] === "CompleteRegistration");
    assert.equal(registration.length, 1);
    assert.deepEqual(registration[0][2].content_ids, ["vibecoding"]);
    assert.equal(registration[0][2].content_name, "AI創業家 線上說明會");
    assert.equal(JSON.stringify(calls).includes("private"), false, "no watch token in pixel payloads");
    assert.match(await page.title(), /AI 創業家/);
    assert.doesNotMatch(await page.title(), /超級員工/);
    assert.equal(await page.$eval('meta[name="robots"]', m => m.content), "noindex, nofollow");
    // Reload: no second CompleteRegistration for the same registration.
    await page.reload({ waitUntil: "networkidle0" });
    await page.waitForSelector('[data-testid="link-watch-now"]');
    assert.equal((await pixelCalls(page)).filter(c => c[1] === "CompleteRegistration").length, 0);
    console.log("PASS AI 創業家: /physical-classes/thanks/vibecoding, PageView on load, AI 創業家 content, CompleteRegistration vibecoding once");
    await page.close();
  }

  // ---- route order: the staff thanks route does not swallow /vibecoding, and vice versa ----
  for (const [path, entrepreneurContent] of [["/physical-classes/thanks/vibecoding/", true], ["/physical-classes/thanks/", false]]) {
    const { page } = await preparePage("unused");
    await page.goto(`${base}${path}`, { waitUntil: "networkidle0" });
    await page.waitForSelector('[data-testid^="thanks-"]');
    assert.equal(/AI 創業家/.test(await page.title()), entrepreneurContent, path);
    await page.close();
  }
  console.log("PASS route order with and without trailing slash");
} finally { await browser.close(); await new Promise(r => server.close(r)); }
