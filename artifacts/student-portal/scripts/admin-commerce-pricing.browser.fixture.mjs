// Use the already-running portal. All API calls are intercepted; no real API/DB writes, auth untouched (mocked /api/auth/me only in-browser).
import assert from "node:assert/strict";
import puppeteer from "puppeteer";

const baseUrl = (process.env.STUDENT_PORTAL_E2E_URL || "http://127.0.0.1:80/student-portal").replace(/\/+$/, "");
const executablePath = process.env.PUPPETEER_EXECUTABLE_PATH || "/repl/tools/bin/chromium";
const initial = () => ({
  version: "v1",
  entrepreneur: { priceTwd: 8888, isActive: true },
  starter: { priceTwd: 3600, isActive: true },
  staff: { priceTwd: 12800, physicalAlumniPriceTwd: 9800, liveAlumniPriceTwd: 7800, isActive: true },
  monthlyLive: { priceTwd: 3600, isActive: true },
  bundle: { priceTwd: null, enabled: false, standaloneTotalTwd: 16400, savingsTwd: 0 },
  discounts: { allowAlumniCouponStack: false },
});
let stored = initial();
let conflictNext = false;
const puts = [];
const pageErrors = [];
const unexpected = [];
const json = (r, d, status = 200) => r.respond({ status, contentType: "application/json", body: JSON.stringify(d) });
async function intercept(r) {
  const url = new URL(r.url());
  if (!url.pathname.startsWith("/api/")) return url.origin === new URL(baseUrl).origin ? r.continue() : r.abort();
  const p = url.pathname, m = r.method();
  if (p === "/api/auth/me") return json(r, { id: 1, name: "Fixture Admin", email: "admin@example.test", role: "admin", credits: 0, courseTier: "full" });
  if (["/api/courses", "/api/announcements", "/api/admin/courses", "/api/admin/products"].includes(p)) return json(r, []);
  if (p === "/api/tax-lookup/availability") return json(r, { available: false });
  if (p === "/api/admin/services") return json(r, { services: [] });
  if (p === "/api/admin/service-purchases") return json(r, { purchases: [] });
  if (p === "/api/admin/email-templates") return json(r, { templates: [] });
  if (p === "/api/admin/dual-course-offer") return json(r, { enabled: false, discountTwd: 0 });
  if (p === "/api/admin/commerce-pricing") {
    if (m === "GET") return json(r, stored);
    if (m === "PUT") {
      const body = JSON.parse(r.postData());
      puts.push(body);
      if (conflictNext) { conflictNext = false; stored = { ...stored, version: "v-other", entrepreneur: { priceTwd: 9100, isActive: true } }; return json(r, { message: "價格已被其他人修改（fixture）" }, 409); }
      assert.equal(body.version, stored.version);
      stored = { ...body, version: `v${puts.length + 1}`, bundle: { ...body.bundle, standaloneTotalTwd: 0, savingsTwd: 0 } };
      return json(r, stored);
    }
  }
  unexpected.push(`${m} ${p}`);
  return json(r, { message: "unexpected" }, 404);
}

const browser = await puppeteer.launch({ executablePath, headless: true, args: ["--no-sandbox"] });
try {
  for (const viewport of [{ width: 390, height: 900 }, { width: 1280, height: 1000 }]) {
    stored = initial(); puts.length = 0;
    const page = await browser.newPage();
    await page.setViewport(viewport);
    await page.setRequestInterception(true);
    page.on("request", (r) => { void intercept(r).catch((e) => { pageErrors.push(e.message); void r.abort().catch(() => {}); }); });
    page.on("pageerror", (e) => pageErrors.push(e.message));
    const setVal = (sel, v) => page.$eval(sel, (el, next) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, next);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, v);

    await page.goto(`${baseUrl}/admin/products`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector('[data-testid="input-cp-entPrice"]');
    assert.equal(await page.$eval('[data-testid="input-cp-entPrice"]', (e) => e.value), "8888");
    assert.equal(await page.$eval('[data-testid="checkbox-cp-allowStack"]', (e) => e.checked), false);
    assert.ok(await page.$('[data-testid="link-promo-codes"]'));
    assert.equal(await page.$('[data-testid="input-staff-physical-new"]'), null, "old staff price form removed");

    // Bundle enabled with blank price is blocked client-side.
    await page.click('[data-testid="checkbox-cp-bundleEnabled"]');
    await page.click('[data-testid="button-save-commerce-pricing"]');
    await page.waitForSelector('[data-testid="commerce-pricing-error"]');
    assert.equal(puts.length, 0);
    await page.click('[data-testid="checkbox-cp-bundleEnabled"]');

    // Successful save sends version and refetches new version.
    await setVal('[data-testid="input-cp-entPrice"]', "8999");
    await page.click('[data-testid="button-save-commerce-pricing"]');
    await page.waitForSelector('[data-testid="commerce-pricing-saved"]');
    assert.equal(puts.at(-1).version, "v1");
    assert.equal(puts.at(-1).entrepreneur.priceTwd, 8999);
    assert.equal(puts.at(-1).bundle.priceTwd, null);
    await page.waitForFunction(() => document.querySelector('[data-testid="text-commerce-pricing-version"]')?.textContent.includes("v2"));

    // 409 conflict shows an error and reloads latest server values.
    conflictNext = true;
    await setVal('[data-testid="input-cp-entPrice"]', "9000");
    await page.click('[data-testid="button-save-commerce-pricing"]');
    await page.waitForSelector('[data-testid="commerce-pricing-error"]');
    assert.match(await page.$eval('[data-testid="commerce-pricing-error"]', (e) => e.textContent), /其他人修改/);
    await page.waitForFunction(() => document.querySelector('[data-testid="input-cp-entPrice"]')?.value === "9100");

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    assert.equal(overflow, false, `no horizontal overflow at ${viewport.width}`);
    console.log("PASS admin commerce pricing", viewport.width);
    await page.close();
  }
  assert.deepEqual(pageErrors, []);
  assert.deepEqual(unexpected, [], "no unexpected API calls");
} finally {
  await browser.close();
}
