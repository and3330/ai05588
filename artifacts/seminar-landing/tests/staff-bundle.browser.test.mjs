import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { join, extname } from "node:path";
import puppeteer from "puppeteer";

const root = new URL("../dist/public/", import.meta.url).pathname;
const server = createServer((req, res) => {
  let file = join(root, new URL(req.url, "http://local").pathname);
  if (!existsSync(file) || !statSync(file).isFile()) file = join(root, "index.html");
  res.setHeader("Content-Type", ({ ".js": "text/javascript", ".css": "text/css", ".html": "text/html" })[extname(file)] || "application/octet-stream");
  res.end(readFileSync(file));
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await puppeteer.launch({ headless: true, executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || "/repl/tools/bin/chromium", args: ["--no-sandbox"] });
try {
  for (const width of [390, 1280]) {
    const page = await browser.newPage();
    await page.setViewport({ width, height: 850 });
    let enabled = false;
    await page.setRequestInterception(true);
    page.on("request", r => {
      const url = new URL(r.url());
      if (url.pathname === "/api/auth/me") return r.respond({ contentType: "application/json", body: JSON.stringify({name:"測試學員",email:"fixture@example.invalid"}) });
      if (url.pathname === "/api/staff-packages") return r.respond({ contentType: "application/json", body: JSON.stringify({
        packages: ["physical", "live"].map(deliveryMode => ({ deliveryMode, planCode: deliveryMode === "live" ? "ai-staff-package-live-standard" : "ai-staff-package-physical",
          title: deliveryMode === "physical" ? "實體課方案" : "直播課方案", newStudentPriceTwd: deliveryMode === "physical" ? 12800 : 8800,
          alumniPriceTwd: deliveryMode === "physical" ? 8000 : 6888, isActive: true })),
        monthlyLiveOffer: { planCode: "ai-staff-monthly-live-year", priceTwd: 3600, months: 12, isActive: true },
        isAlumni: false,
        attendancePolicy: { version: "fixture", text: "我了解實體名額有限；若無法到場，將以線上同步直播參加，不因此退費或改期。" },
        entrepreneurOffer: { title: "AI創業家", priceTwd: 8888, checkoutUrl: "/checkout" },
        bundleOffers: enabled ? [{ code: "entrepreneur-staff-live", deliveryMode: "live", priceTwd: 16800, standaloneTotalTwd: 21688, savingsTwd: 4888, title: "雙課合購（贈每月直播一年）" }] : [],
      }) });
      if (url.pathname.startsWith("/api/")) return r.respond({ contentType: "application/json", body: JSON.stringify({ cohorts: [], registrations: [] }) });
      if (url.origin !== base) return r.respond({ status: 204 });
      r.continue();
    });
    for (const on of [false, true]) {
      enabled = on;
      await page.goto(`${base}/physical-classes/register?courseSlug=ai-staff-gorkbot`, { waitUntil: "networkidle0" });
      await page.waitForSelector('[data-testid="course-choice-staff"]');
      assert.equal(await page.$('[data-testid="course-choice-entrepreneur"]'), null);
      assert.match(await page.$eval('[data-testid="course-choice-staff"]', e => e.textContent), /8,800.*起/);
      await page.click('[data-testid="course-choice-staff"]');
      await page.waitForSelector('[data-testid="button-package-live"]');
      await page.click('[data-testid="button-package-live"]');
      assert.equal(await page.$eval('[data-testid="checkbox-attendance-consent"]', el => el.checked), false);
      assert.equal(await page.$eval('[data-testid="button-pay"]', el => el.disabled), true);
      await page.click('[data-testid="checkbox-attendance-consent"]');
      assert.equal(await page.$eval('[data-testid="button-pay"]', el => el.disabled), false);
      assert.equal((await page.$$('[data-testid^="course-choice-"]')).length, 2);
      assert.match(await page.$eval('[data-testid="text-expected-amount"]', e => e.textContent), /8,800/);
      if (on) {
        await page.click('[data-testid="course-choice-bundle"]');
        assert.match(await page.$eval('[data-testid="text-expected-amount"]', e => e.textContent), /16,800/);
        assert.match(await page.$eval('[data-testid="text-addon-line"]', e => e.textContent), /贈送一年/);
        assert.equal(await page.$('[data-testid="checkbox-addon-monthly-live"]'), null);
        await page.click('[data-testid="course-choice-staff"]');
        assert.match(await page.$eval('[data-testid="text-expected-amount"]', e => e.textContent), /8,800/);
      }
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    await page.close();
    console.log(`PASS ${width}px: 兩種方案、8800起、必勾條款、合購16800、贈品不加價、無橫向溢出`);
  }
} finally { await browser.close(); server.close(); }
