// Mocked API browser test: StaffPackageRegister coupon flow.
// All /api/* calls are intercepted; no real accounts, auth, backend or payment gateways.
// Run: node tests/staff-coupon.browser.test.mjs  (seminar-landing served on localhost:80)
import assert from "node:assert/strict";
import puppeteer from "puppeteer";

const base = process.env.COHORT_TEST_URL || "http://localhost:80";
const browser = await puppeteer.launch({ headless: true, executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || "/repl/tools/bin/chromium", args: ["--no-sandbox"] });
const PKGS = [
  { planCode: "ai-staff-package-physical", title: "實體套裝", deliveryMode: "physical", newStudentPriceTwd: 12000, alumniPriceTwd: 9000, isActive: true },
  { planCode: "ai-staff-package-live", title: "直播套裝", deliveryMode: "live", newStudentPriceTwd: 12000, alumniPriceTwd: 7000, isActive: true },
];

async function open(viewport) {
  const st = { checkouts: [], quotes: [], errors: [] };
  const page = await browser.newPage();
  page.on("pageerror", (e) => st.errors.push(e.message));
  await page.setViewport(viewport);
  await page.setRequestInterception(true);
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (!u.pathname.startsWith("/api/")) return u.origin === new URL(base).origin ? r.continue() : r.abort();
    let status = 200, body = {};
    const p = u.pathname;
    if (p === "/api/auth/me") { status = 401; }
    else if (p === "/api/staff-packages") body = {
      packages: PKGS, isAlumni: false, discounts: { allowAlumniCouponStack: false },
      monthlyLiveOffer: { planCode: "ai-staff-monthly-live-year", priceTwd: 3600, months: 12, isActive: true },
      attendancePolicy: { version: "fixture", text: "我了解出席政策。" },
    };
    else if (p === "/api/cohorts") body = { cohorts: [] };
    else if (p === "/api/commerce-pricing/discount") {
      const offerCode = u.searchParams.get("offerCode"), code = u.searchParams.get("code");
      st.quotes.push({ offerCode, code, credentials: r.headers().cookie !== undefined || true });
      body = code === "GOOD500" ? { valid: true, code, finalPrice: 11500, discountAmount: 500 } : { valid: false, message: "優惠碼無效" };
    }
    else if (p === "/api/course-bundles/checkout") {
      st.checkouts.push(JSON.parse(r.postData()));
      body = { bundleId: "b1", amountTwd: 99999, checkout: { type: "redirect", url: "about:blank" } };
    }
    else { status = 404; body = { message: `unexpected ${p}` }; }
    return r.respond({ status, contentType: "application/json", body: JSON.stringify(body) });
  });
  await page.goto(`${base}/physical-classes/register?courseSlug=ai-staff-gorkbot`, { waitUntil: "networkidle0" });
  return { page, st };
}
const text = (page, sel) => page.$eval(sel, (e) => e.textContent);

try {
  for (const viewport of [{ width: 390, height: 900 }, { width: 1280, height: 1000 }]) {
    const { page, st } = await open(viewport);
    await page.waitForSelector('[data-testid="course-choice-staff"]');
    await page.click('[data-testid="course-choice-staff"]');
    await page.click('[data-testid="button-package-physical"]');
    await page.waitForSelector('[data-testid="gift-monthly-live"]');
    assert.equal(await page.$('[data-testid="checkbox-addon-monthly-live"]'), null);
    await page.type('[data-testid="input-email"]', "new@example.invalid");
    await page.click('[data-testid="button-new-account"]');
    await page.waitForSelector('[data-testid="input-name"]');
    await page.type('[data-testid="input-name"]', "新學員");
    await page.type('[data-testid="input-new-password"]', "secret12");
    await page.select('[data-testid="select-country"]', "+886");
    await page.type('[data-testid="input-phone"]', "0912345678");
    await page.click('[data-testid="radio-gateway-stripe"]');
    await page.click('[data-testid="checkbox-agree"]');
    await page.click('[data-testid="checkbox-attendance-consent"]');
    assert.match(await text(page, '[data-testid="text-expected-amount"]'), /12,000/);

    // Invalid typed code: pay must be blocked, no checkout created.
    await page.type('[data-testid="input-coupon"]', "bad1");
    assert.equal(await page.$eval("#sp-coupon", (e) => !!document.querySelector(`label[for="${e.id}"]`)), true, "coupon input has label");
    await page.click('[data-testid="button-pay"]');
    await page.waitForFunction(() => document.querySelector('[data-testid="text-coupon-message"]')?.textContent.includes("優惠碼無效"));
    assert.match(await text(page, '[data-testid="text-error"]'), /未建立付款/);
    assert.equal(st.checkouts.length, 0);
    assert.equal(await page.$eval('[data-testid="input-coupon"]', (e) => e.getAttribute("aria-invalid")), "true");

    // Valid typed code, not applied: pay auto-applies, then stops for confirmation (no silent charge).
    await page.$eval('[data-testid="input-coupon"]', (e) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(e, "");
      e.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await page.type('[data-testid="input-coupon"]', "good500");
    await page.click('[data-testid="button-pay"]');
    await page.waitForSelector('[data-testid="text-coupon-line"]');
    assert.equal(st.checkouts.length, 0, "auto-apply never pays in the same click");
    const last = st.quotes.at(-1);
    assert.deepEqual([last.offerCode, last.code], ["ai-staff-package-physical", "GOOD500"]);
    // Only main package discounted; the one-year monthly gift stays free.
    assert.match(await text(page, '[data-testid="text-expected-amount"]'), /11,500/);
    assert.match(await text(page, '[data-testid="text-addon-line"]'), /贈送一年/);

    // Switching delivery mode invalidates the quote.
    await page.click('[data-testid="button-package-live"]');
    await page.waitForFunction(() => !document.querySelector('[data-testid="text-coupon-line"]'));
    await page.click('[data-testid="button-package-physical"]');
    await page.click('[data-testid="button-apply-coupon"]');
    await page.waitForSelector('[data-testid="text-coupon-line"]');

    // Pay now sends partnerCode; server mismatch keeps confirmation step.
    await page.click('[data-testid="button-pay"]');
    await page.waitForSelector('[data-testid="staff-requote"]');
    assert.equal(st.checkouts.length, 1);
    assert.equal(st.checkouts[0].partnerCode, "GOOD500");
    // Region changes must discard a hidden gateway and pending payment confirmation.
    await page.click('[data-testid="button-region-tw"]');
    assert.equal(await page.$('[data-testid="radio-gateway-stripe"]'), null);
    assert.equal(await page.$('[data-testid="staff-requote"]'), null);
    await page.waitForSelector('[data-testid="radio-gateway-newebpay-credit"]');
    await page.click('[data-testid="button-pay"]');
    assert.equal(st.checkouts.length, 1, "switching regions requires a fresh method selection");
    await page.click('[data-testid="radio-gateway-newebpay-atm"]');
    await page.click('[data-testid="button-region-intl"]');
    assert.equal(await page.$('[data-testid="radio-gateway-newebpay-atm"]'), null);
    assert.equal(await page.$eval('[data-testid="radio-gateway-stripe"]', e => e.checked), false);
    await page.waitForSelector('[data-testid="radio-gateway-airwallex"]');
    await page.click('[data-testid="button-pay"]');
    assert.equal(st.checkouts.length, 1, "hidden Taiwan payment must not survive switching");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    assert.equal(overflow, false, `no horizontal overflow at ${viewport.width}`);
    assert.deepEqual(st.errors, []);
    console.log("PASS staff coupon flow", viewport.width);
    await page.close();
  }
} finally {
  await browser.close();
}
