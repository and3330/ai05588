// Regression test for /physical-classes sales page. All /api calls are mocked; no payment.
import assert from "node:assert/strict";
import { createReadStream, existsSync, mkdirSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import puppeteer from "puppeteer";

const publicDir = new URL("../dist/public/", import.meta.url).pathname;
const shotDir = process.env.SHOT_DIR || "/tmp/physical-classes-shots";
mkdirSync(shotDir, { recursive: true });
const mime = { ".css": "text/css", ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".woff2": "font/woff2" };
const server = createServer((req, res) => {
  const p = new URL(req.url || "/", "http://x").pathname;
  const c = join(publicDir, p === "/" ? "index.html" : normalize(p).replace(/^[/\\]+/, ""));
  const f = existsSync(c) && statSync(c).isFile() ? c : join(publicDir, "index.html");
  res.writeHead(200, { "content-type": mime[extname(f)] || "application/octet-stream" });
  createReadStream(f).pipe(res);
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await puppeteer.launch({ headless: true, executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || "/repl/tools/bin/chromium", args: ["--no-sandbox"] });
const apiHits = [];
async function newPage(width, reduced = false) {
  const page = await browser.newPage();
  await page.setViewport({ width, height: 900 });
  if (reduced) await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await page.setRequestInterception(true);
  page.on("request", r => {
    const u = new URL(r.url());
    if (u.pathname.startsWith("/api/")) {
      apiHits.push(u.pathname);
      assert.ok(!/checkout|payment|orders|register$/.test(u.pathname) || r.method() === "GET", `unexpected payment call ${u.pathname}`);
      if (u.pathname === "/api/auth/me") return r.respond({ status: 401, contentType: "application/json", body: "{}" });
      if (u.pathname === "/api/cohorts") return r.respond({ contentType: "application/json", body: JSON.stringify({ cohorts: [] }) });
      return r.respond({ contentType: "application/json", body: "{}" });
    }
    if (u.hostname !== "127.0.0.1") return r.respond({ status: 204, body: "" });
    r.continue();
  });
  return page;
}
try {
  for (const w of [390, 768, 1440]) {
    const page = await newPage(w);
    await page.goto(`${base}/physical-classes?cohortId=42&utm=x`, { waitUntil: "networkidle0" });
    await page.waitForSelector("h1");
    const text = await page.evaluate(() => document.body.innerText);
    for (const s of ["AI員工印鈔機", "一人指揮 AI 大軍，從埋頭苦幹到帶隊開賺！", "GORKBOT", "09:30–16:30", "Zoom", "學員後台", "30–90", "不保證收入或獲利", "已經做好的網站",
      "了解商業模式", "設定自己員工的工作說明書", "帶走一套完全可行的員工架設內容", "完成 30 天到 90 天短期目標"]) assert.ok(text.includes(s), `${w}: missing ${s}`);
    const h1 = await page.$eval("h1", e => e.textContent); assert.equal(h1.replace(/\s/g, ""), "AI員工印鈔機");
    for (const id of ["shift", "outcomes", "team", "day", "prereq", "faq"]) assert.ok(await page.$(`#${id}`), `section ${id}`);
    const banner = await page.$eval("[data-testid=top-banner]", e => {
      const img = e.querySelector("img");
      const r = img.getBoundingClientRect();
      return { s: e.dataset.state, loaded: img.complete && img.naturalWidth > 0, ratio: r.width / r.height, naturalRatio: img.naturalWidth / img.naturalHeight };
    });
    assert.equal(banner.s, "image");
    assert.ok(banner.loaded, "supplied banner must load");
    assert.ok(Math.abs(banner.ratio - banner.naturalRatio) < 0.01, "banner must preserve full artwork");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflow <= 0, `${w}: horizontal overflow ${overflow}`);
    // Fixed bar must not cover footer at page end
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await new Promise(r => setTimeout(r, 300));
    const cover = await page.evaluate(() => {
      const nav = document.querySelector("[data-testid=floating-nav]").getBoundingClientRect();
      const cta = document.querySelector("[data-testid=final-register]").getBoundingClientRect();
      return { navTop: nav.top, ctaBottom: cta.bottom };
    });
    assert.ok(cover.ctaBottom <= cover.navTop, `${w}: floating nav covers final CTA`);
    // Every register link preserves query
    const hrefs = await page.$$eval('a[href*="/physical-classes/register"]', as => as.map(a => a.getAttribute("href")));
    assert.ok(hrefs.length >= 3); for (const h of hrefs) assert.equal(h, "/physical-classes/register?cohortId=42&utm=x");
    await page.screenshot({ path: `${shotDir}/pc-${w}.png`, fullPage: true });
    await page.close();
  }
  // Anchors, keyboard focus, CTA → register → back
  const page = await newPage(390, true);
  await page.goto(`${base}/physical-classes?cohortId=42`, { waitUntil: "networkidle0" });
  const anim = await page.$eval("h1", e => getComputedStyle(e.closest(".pc-rise")).animationName);
  assert.equal(anim, "none", "reduced motion should disable animation");
  await page.click('[data-testid=floating-nav] a[href="#day"]');
  await new Promise(r => setTimeout(r, 200));
  assert.ok(page.url().endsWith("#day"));
  const top = await page.$eval("#day", e => e.getBoundingClientRect().top); assert.ok(Math.abs(top) < 60, `anchor top ${top}`);
  await page.keyboard.press("Tab");
  const focused = await page.evaluate(() => { const a = document.activeElement; return a && getComputedStyle(a).outlineStyle; });
  assert.ok(focused && focused !== "none", "focus outline visible");
  await page.click("[data-testid=floating-register]");
  await page.waitForFunction(() => location.pathname === "/physical-classes/register");
  assert.equal(new URL(page.url()).search, "?cohortId=42");
  await page.goBack(); await page.waitForFunction(() => location.pathname === "/physical-classes");
  await page.waitForSelector("h1");
  // Opaque first paint: hero text never faded
  const op = await page.$eval("h1", e => getComputedStyle(e.closest(".pc-rise")).opacity); assert.equal(op, "1");
  // Banner image mode via injected fixture (production config untouched)
  for (const [w, img, expect] of [[1440, "/images/ai-staff-banner.webp", "image"], [390, "/__missing-banner.jpg", "error"], [390, "", "empty"]]) {
    const bp = await newPage(w);
    await bp.evaluateOnNewDocument(src => { window.__PC_BANNER_FIXTURE__ = { src, mobileSrc: src, alt: "fixture banner" }; }, img);
    await bp.goto(`${base}/physical-classes`, { waitUntil: "networkidle0" });
    await bp.waitForFunction(e => document.querySelector("[data-testid=top-banner]")?.dataset.state === e, { timeout: 5000 }, expect);
    if (expect === "image") {
      const fit = await bp.$eval("[data-testid=top-banner]", el => { const a = el.getBoundingClientRect(), img = el.querySelector("img"), b = img.getBoundingClientRect(); return { fits: b.width <= a.width, heightDiff: a.height - b.height, ratioDiff: b.width / b.height - img.naturalWidth / img.naturalHeight }; });
      assert.ok(fit.fits && Math.abs(fit.heightDiff) < 1 && Math.abs(fit.ratioDiff) < 0.01, "image must remain uncropped");
    } else assert.ok((await bp.$eval("[data-testid=top-banner]", e => e.textContent)).includes("Banner 預留區"));
    await bp.close();
  }
  console.log("physical-classes sales browser test passed; api hits:", [...new Set(apiHits)].join(","));
} finally { await browser.close(); server.close(); }
