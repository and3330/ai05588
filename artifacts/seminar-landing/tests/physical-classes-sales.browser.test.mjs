// Regression test for /physical-classes sales page. All /api calls are mocked; no payment.
import assert from "node:assert/strict";
import { createReadStream, existsSync, mkdirSync, statSync, readFileSync } from "node:fs";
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
async function newPage(width, reduced = false, showcase = "ok") {
  const page = await browser.newPage();
  page.__showcase = showcase;
  await page.setViewport({ width, height: 900 });
  if (reduced) await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await page.setRequestInterception(true);
  page.on("request", r => {
    const u = new URL(r.url());
    if (u.pathname.startsWith("/api/")) {
      apiHits.push(u.pathname);
      assert.ok(!/checkout|payment|orders|register$/.test(u.pathname) || r.method() === "GET", `unexpected payment call ${u.pathname}`);
      if (u.pathname === "/api/auth/me") return r.respond({ status: 401, contentType: "application/json", body: "{}" });
      if (u.pathname === "/api/showcase-websites/public") { const m = page.__showcase ?? "ok"; if (m === "error") return r.respond({ status: 500, body: "x" }); return r.respond({ contentType: "application/json", body: JSON.stringify(m === "empty" ? [] : [{ id: 1, title: "學員網站一", url: "https://example.com/a", screenshotUrl: null, description: "d", userName: "王小明" }, { id: 2, title: "學員網站二", url: "https://example.com/b", screenshotUrl: null, description: null, userName: "林美玲" }]) }); }
      if (u.pathname === "/api/sellcase/registration") return r.respond({ contentType: "application/json", body: JSON.stringify({ canRegister: false, registrationUrl: null, webinarTitle: null, reason: "說明會報名尚未開放，場次確認中。" }) });
      if (u.pathname === "/api/cohorts") return r.respond({ contentType: "application/json", body: JSON.stringify({ cohorts: [] }) });
      return r.respond({ contentType: "application/json", body: "{}" });
    }
    // Keep layout regressions offline; the real CDN artwork is checked in live preview.
    if (u.hostname === "gork.b-cdn.net" && u.pathname.endsWith(".png")) {
      return r.respond({ contentType: "image/webp", body: readFileSync(join(publicDir, "images/ai-staff-banner.webp")) });
    }
    if (u.hostname !== "127.0.0.1") return r.respond({ status: 204, body: "" });
    r.continue();
  });
  return page;
}
try {
  for (const w of [390, 768, 1280, 1440]) {
    const page = await newPage(w);
    await page.goto(`${base}/physical-classes?cohortId=42&utm=x`, { waitUntil: "networkidle0" });
    await page.waitForSelector("h1");
    const text = await page.evaluate(() => document.body.innerText);
    for (const s of ["AI 超級主理人", "AI創業家學員成果", "10,516", "一人指揮 AI 大軍，從埋頭苦幹到帶隊開賺！", "GORKBOT", "09:30–16:30", "Zoom", "學員後台", "30–90", "不保證收入或獲利", "已經做好的網站",
      "了解商業模式", "設定自己員工的工作說明書", "帶走一套完全可行的員工架設內容", "完成 30 天到 90 天短期目標"]) assert.ok(text.includes(s), `${w}: missing ${s}`);
    const h1 = await page.$eval("h1", e => e.textContent); assert.equal(h1.replace(/\s/g, ""), "AI超級主理人｜打造你的第一支AI數位軍團");
    assert.ok(!text.includes("印鈔機") && !text.includes("印鈔數"), `${w}: stale title text`);
    assert.ok((await page.title()).startsWith("AI 超級主理人"));
    assert.equal(await page.$$eval("[data-testid=student-work-card]", c => c.length), 2, "showcase cards");
    if (w >= 1280) {
      const sticky = await page.evaluate(async () => { const a = document.querySelector("[data-testid=pc-registration-sidebar] > div"); for (let el = a.parentElement; el; el = el.parentElement) { const o = getComputedStyle(el); if (/(hidden|auto|scroll)/.test(o.overflowY + o.overflowX)) return "bad ancestor " + el.className; } window.scrollTo({ top: 3000, behavior: "instant" }); await new Promise(r => setTimeout(r, 300)); if (window.scrollY < 2900) return "not scrolled " + window.scrollY; return a.getBoundingClientRect().top; });
      assert.ok(typeof sticky === "number" && sticky >= 84 && sticky <= 100, `sticky sidebar broken: ${sticky}`);
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    } else {
      const order = await page.evaluate(() => { const c = document.querySelector("[data-testid=pc-course-content]").getBoundingClientRect(), a = document.querySelector("[data-testid=register-card]").getBoundingClientRect(); return a.top >= c.bottom - 1 && a.width > 300; });
      assert.ok(order, `${w}: card should stack below content`);
    }
    if (w === 390 || w >= 1280) {
      assert.ok(await page.$("[data-testid=pc-instructor-videos] button, [data-testid=pc-instructor-videos] iframe"), `${w}: interview video control`);
      assert.ok(await page.$eval("#instructor img", i => i.alt.includes("小安老師")), "instructor photo alt");
      assert.ok(await page.$("[data-testid=register-card] .pc-inset"), "card inset panel");
      assert.equal(await page.$("[data-testid=card-register]"), null, `${w}: unavailable hides CTA`);
      assert.equal(await page.$eval("[data-testid=card-register-reason]", e => e.getAttribute("role")), "status");
    }
    for (const id of ["instructor", "shift", "outcomes", "team", "day", "prereq", "faq"]) assert.ok(await page.$(`#${id}`), `section ${id}`);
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
    if (w < 1024) {
      assert.ok(cover.ctaBottom <= cover.navTop, `${w}: floating nav covers final CTA`);
      const actions = await page.$$eval('[data-testid=floating-nav] a', as => as.map(a => a.textContent.trim()));
      assert.deepEqual(actions, ["查看課程梯次", "登入學員系統"]);
      assert.equal(await page.$eval('[data-testid=floating-nav] a:last-child', a => a.getAttribute("href")), "/student-portal/login");
    } else {
      assert.equal(await page.$eval('[data-testid=floating-nav]', e => getComputedStyle(e).display), "none");
    }
    // Every register link preserves query
    const hrefs = await page.$$eval('a[href*="/physical-classes/register"]', as => as.map(a => a.getAttribute("href")));
    assert.ok(hrefs.length >= 3); for (const h of hrefs) assert.equal(h, "/physical-classes/register?cohortId=42&utm=x&courseSlug=ai-staff-gorkbot");
    const cardLayout = await page.$eval("[data-testid=pc-registration-sidebar] > div", e => ({
      overflow: getComputedStyle(e).overflowY,
      maxHeight: getComputedStyle(e).maxHeight,
      clipped: e.scrollHeight > e.clientHeight + 1,
    }));
    assert.equal(cardLayout.maxHeight, "none");
    assert.ok(!["auto", "scroll"].includes(cardLayout.overflow));
    assert.equal(cardLayout.clipped, false, "registration card fully expands");
    await page.screenshot({ path: `${shotDir}/pc-${w}.png`, fullPage: true });
    await page.close();
  }
  // Anchors, keyboard focus, CTA → register → back
  const page = await newPage(390, true);
  await page.goto(`${base}/physical-classes?cohortId=42`, { waitUntil: "networkidle0" });
  const anim = await page.$eval("h1", e => getComputedStyle(e.closest(".pc-rise")).animationName);
  assert.equal(anim, "none", "reduced motion should disable animation");
  await page.click('a[href="#outcomes"]');
  await new Promise(r => setTimeout(r, 200));
  assert.ok(page.url().endsWith("#outcomes"));
  const top = await page.$eval("#outcomes", e => e.getBoundingClientRect().top); assert.ok(top >= 84 && top <= 110, `anchor clears header: ${top}`);
  await page.keyboard.press("Tab");
  const focused = await page.evaluate(() => { const a = document.activeElement; return a && getComputedStyle(a).outlineStyle; });
  assert.ok(focused && focused !== "none", "focus outline visible");
  await page.click("[data-testid=floating-register]");
  await page.waitForFunction(() => location.pathname === "/physical-classes/register");
  assert.equal(new URL(page.url()).search, "?cohortId=42&courseSlug=ai-staff-gorkbot");
  await page.goBack(); await page.waitForFunction(() => location.pathname === "/physical-classes");
  await page.waitForSelector("h1");
  // Opaque first paint: hero text never faded
  const op = await page.$eval("h1", e => getComputedStyle(e.closest(".pc-rise")).opacity); assert.equal(op, "1");
  for (const [mode, want] of [["error", "暫時無法載入學員作品"], ["empty", "目前尚無已公開的學員作品"]]) {
    const sp = await newPage(390, false, mode);
    await sp.goto(`${base}/physical-classes`, { waitUntil: "networkidle0" });
    await sp.waitForFunction(t => document.querySelector("[data-testid=founder-results]")?.innerText.includes(t), { timeout: 5000 }, want);
    await sp.close();
  }
  // Registration unavailable: status text only, no CTA, checkout link or widget.
  const cp = await newPage(1440);
  await cp.goto(`${base}/physical-classes?cohortId=7`, { waitUntil: "networkidle0" });
  await cp.waitForFunction(() => document.querySelector("[data-testid=card-register-reason]")?.textContent.includes("場次確認中"));
  assert.equal(await cp.$("[data-testid=card-register]"), null);
  assert.equal(await cp.$$eval("[data-testid=register-card] a, [data-testid=register-card] button", es => es.filter(e => /報名/.test(e.textContent)).length), 0, "no register control in card");
  assert.equal(new URL(cp.url()).pathname, "/physical-classes");
  assert.equal(await cp.$$eval('script[src*="livecast-widget"], [data-livecast-register]', es => es.length), 0);
  await cp.close();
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
