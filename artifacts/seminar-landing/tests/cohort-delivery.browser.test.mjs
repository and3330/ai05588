// Mocked API browser regression: never creates registrations or payments.
import assert from "node:assert/strict";
import puppeteer from "puppeteer";

const base = process.env.COHORT_TEST_URL || "http://localhost:80";
const browser = await puppeteer.launch({ headless: true, executablePath: "/repl/tools/bin/chromium", args: ["--no-sandbox"] });
const cohort = (id, courseSlug, deliveryMode, location) => ({
  id, courseSlug, courseTitle: courseSlug, name: `梯次 ${id}`, deliveryMode, location,
  status: "open", remainingSeats: 10, newStudentPriceTwd: 10000, alumniPriceTwd: 8000,
  signupDeadline: "2099-01-01T00:00:00Z", sessions: [{ startsAt: "2099-02-01T01:30:00Z", endsAt: "2099-02-01T08:30:00Z" }],
});
try {
  for (const alumni of [false, true]) {
    const page = await browser.newPage();
    await page.setViewport({ width: alumni ? 1280 : 390, height: 900 });
    let empty = false;
    await page.setRequestInterception(true);
    page.on("request", r => {
      const u = new URL(r.url());
      if (!u.pathname.startsWith("/api/")) return r.continue();
      assert.equal(r.method(), "GET", "No payment mutations in fixtures");
      let status = 200, body = {};
      if (u.pathname === "/api/auth/me") {
        status = alumni ? 200 : 401;
        body = alumni ? { name: "測試學員", email: "fixture@example.invalid" } : {};
      }
      if (u.pathname === "/api/cohorts/eligibility") body = { enrolledCourseSlugs: ["vibecoding"] };
      if (u.pathname === "/api/cohorts") body = { cohorts: empty ? [] : [
        cohort(1, "vibecoding", "live", "Zoom"), cohort(2, "ai-video", "physical", "台北教室"),
        cohort(3, "vibecoding", undefined, "歷史教室"),
      ].filter(c => c.courseSlug === u.searchParams.get("courseSlug")) };
      return r.respond({ status, contentType: "application/json", body: JSON.stringify(body) });
    });
    await page.goto(`${base}/physical-classes/register?cohortId=1`, { waitUntil: "networkidle0" });
    assert.match(await page.$eval('[data-testid="cohort-1"]', e => e.textContent), /直播課 · 平台：Zoom/);
    assert.match(await page.$eval('[data-testid="cohort-2"]', e => e.textContent), /實體課 · 地點：台北教室/);
    assert.match(await page.$eval('[data-testid="cohort-3"]', e => e.textContent), /實體課 · 地點：歷史教室/);
    assert.match(await page.$eval('[data-testid="selected-summary"]', e => e.textContent), /直播課 · 平台：Zoom/);
    assert.match(await page.$eval('[data-testid="expected-amount"]', e => e.textContent), alumni ? /8,000/ : /10,000/);
    await page.click('[data-testid="cohort-2"] button');
    await page.waitForFunction(() => document.querySelector('[data-testid="selected-summary"]')?.textContent.includes("台北教室"));
    await page.waitForFunction(() => document.querySelector('[data-testid="expected-amount"]')?.textContent.includes("10,000"));
    empty = true;
    await page.reload({ waitUntil: "networkidle0" });
    assert.match(await page.$eval('[data-testid="no-cohorts"]', e => e.textContent), /目前沒有開放報名的梯次/);
    assert.equal(await page.$('[data-testid="selected-summary"]'), null);
    await page.close();
  }
  for (const variant of ["course-plain", "course-addon", "legacy"]) {
    const page = await browser.newPage();
    await page.setRequestInterception(true);
    page.on("request", r => {
      const u = new URL(r.url());
      if (!u.pathname.startsWith("/api/")) return r.continue();
      assert.equal(r.method(), "GET", "Confirmation must not create payment");
      let body = {};
      if (u.pathname.startsWith("/api/products/")) body = {
        product: { id: 7, slug: "vibecoding", title: "Fixture", currency: "TWD", originalPrice: 2000 },
        plans: [{ id: 11, code: variant === "legacy" ? "seminar" : "starter", title: "Fixture plan", price: 1200, currency: "TWD", features: [], allowedServiceIds: [81], grantsCourseCodes: ["vibecoding"] }],
      };
      if (u.pathname === "/api/cohorts") body = { cohorts: [cohort(1, "vibecoding", "live", "Zoom")] };
      if (u.pathname === "/api/services") body = { services: [{ id: 81, slug: "review", name: "Fixture service", price: 120000, currency: "TWD" }] };
      if (u.pathname === "/api/geo") body = { country: "TW", currency: "TWD" };
      if (u.pathname === "/api/airwallex/status") body = { available: true };
      return r.respond({ contentType: "application/json", body: JSON.stringify(body) });
    });
    await page.goto(`${base}${variant === "legacy" ? "/checkout" : "/course/vibecoding/CHECKOUT"}`, { waitUntil: "networkidle0" });
    await page.waitForSelector('select[aria-label="上課梯次"]');
    await page.select('select[aria-label="上課梯次"]', "1");
    await page.type('input[placeholder="例：王小明"]', "Fixture Buyer");
    await page.type('input[placeholder="例：you@email.com"]', "buyer@example.invalid");
    await page.select('select[required]:not([aria-label])', "+886");
    await page.type('input[placeholder="例：912345678"]', "912345678");
    await page.type('input[placeholder="至少 6 個字元"]', "fixture-password");
    if (variant === "legacy") {
      await page.evaluate(() => [...document.querySelectorAll("form label")].find(el => el.textContent.includes("我已閱讀並同意")).querySelector("input").click());
    } else {
      await page.click('[data-testid="checkout-terms-agreement"]');
      await page.click('[data-testid="checkout-contract-agreement"]');
    }
    await page.click('button[type="submit"]');
    if (variant !== "legacy") {
      await page.waitForSelector('[data-testid="addon-skip"]');
      assert.match(await page.$eval('[data-testid="addon-payable-total"]', el => el.parentElement.parentElement.textContent), /直播課：梯次 1/);
      if (variant === "course-addon") {
        await page.click('[data-testid="addon-service-81"]');
        await page.click('[data-testid="addon-continue"]');
      } else await page.click('[data-testid="addon-skip"]');
    }
    const total = variant === "legacy" ? '[data-testid="legacy-payment-payable-total"]' : '[data-testid="payment-payable-total"]';
    await page.waitForSelector(total);
    const text = await page.$eval(total, el => el.parentElement.textContent);
    assert.match(text, /直播課：梯次 1/, variant);
    assert.doesNotMatch(text, /實體課：梯次 1/, variant);
    await page.close();
  }
  console.log("PASS mixed delivery, historical default, guest/alumni prices, empty cohorts, mobile, course/plain/addon and legacy payment confirmations");
} finally { await browser.close(); }
