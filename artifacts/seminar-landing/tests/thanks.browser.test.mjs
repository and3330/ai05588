// Against the managed Vite preview. Synthetic fixtures only, no provider writes.
import assert from "node:assert/strict";
import puppeteer from "puppeteer";
const base = process.env.THANKS_TEST_BASE || `https://${process.env.REPLIT_DEV_DOMAIN}`;
const browser = await puppeteer.launch({headless: true, executablePath: "/repl/tools/bin/chromium", args: ["--no-sandbox"]});
try {
  for (const width of [390, 1280]) {
    const page = await browser.newPage();
    await page.setViewport({width, height: 900});
    const errors = [];
    page.on("pageerror", err => errors.push(err.message));
    for (const mode of ["instant", "scheduled", "invalid", "missing", "unavailable"]) {
      await page.goto(`${base}/tests/thanks.fixture.html?case=${mode}`, {waitUntil: "networkidle0"});
      await page.waitForSelector("h1");
      assert.equal(await page.$$eval("h1", es => es.length), 1);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}/${mode} overflow`);
      if (mode === "instant") {
        assert.equal(await page.$eval('[data-testid="link-watch-now"]', el => el.href), "https://icta-webinar.com/watch/test-fixture");
      } else assert.equal(await page.$('[data-testid="link-watch-now"]'), null);
      if (mode === "scheduled") assert.match(await page.$eval('[data-testid="text-starts-at"]', el => el.textContent), /09:30/);
      if (mode === "missing") assert.equal(await page.$('[data-testid="text-starts-at"]'), null);
      await page.keyboard.press("Tab");
      assert.equal(await page.evaluate(() => document.activeElement.tagName), "A");
    }
    await page.goto(`${base}/physical-classes/thanks?handoff=synthetic-not-real&mode=instant#watch_url=unsafe`, {waitUntil: "networkidle0"});
    await page.waitForSelector('[data-testid="status-unavailable"]');
    assert.equal(await page.evaluate(() => location.search + location.hash), "");
    assert.equal(await page.$('[data-testid="link-watch-now"]'), null);
    assert.ok(await page.evaluate(() => [...document.querySelectorAll('meta[name="robots"]')].some(m => m.content.includes("noindex"))));
    assert.deepEqual(errors, []);
    console.log(`${width}px: five presentation states, safe fallback, URL cleanup and keyboard passed`);
    await page.close();
  }
} finally { await browser.close(); }
