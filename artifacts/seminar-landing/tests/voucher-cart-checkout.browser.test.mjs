import assert from "node:assert/strict";
import puppeteer from "puppeteer";

// Run against the managed development preview. Every API response is a fixture;
// no real order, customer, analytics event or provider request is allowed.
const origin = process.env.CHECKOUT_TEST_BASE_URL || "http://localhost:80";
const browser = await puppeteer.launch({
  headless: true,
  executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || "/repl/tools/bin/chromium",
  args: ["--no-sandbox", "--disable-setuid-sandbox"],
});
const primary = {
  id: 71, code: "fixture-voucher", title: "選課券方案", price: 12800,
  features: [], allowedServiceIds: [], includesPhysicalClass: true,
  grantsCourseCodes: ["ai-staff-gorkbot"], seatDeliveryMode: "physical",
};
const extra = {
  id: 72, code: "fixture-video", title: "影音方案", price: 9000,
  features: [], allowedServiceIds: [], grantsCourseCodes: ["ai-video"],
};

async function open({ delivery = "physical", voucher = true, extras = true, includedSeat = true, offerEnabled = true } = {}) {
  const page = await browser.newPage();
  const calls = [];
  const unexpected = [];
  await page.setViewport({ width: 390, height: 844 });
  const storageInit = await page.evaluateOnNewDocument((items) => {
    localStorage.clear();
    localStorage.setItem("aiu-cart-v1", JSON.stringify(items));
  }, extras ? [{ course: "ai-video", plan: extra.code }] : []);
  await page.setRequestInterception(true);
  page.on("request", async (request) => {
    const url = new URL(request.url());
    const json = (body, status = 200) => request.respond({
      status, contentType: "application/json", body: JSON.stringify(body),
    });
    if (url.pathname.startsWith("/api/")) {
      if (request.method() !== "GET") {
        calls.push({ path: url.pathname, body: JSON.parse(request.postData() || "{}") });
        if (url.pathname !== "/api/course-bundles/checkout") unexpected.push(url.pathname);
        return json({ message: "MOCK_CHECKOUT_REACHED" }, 422);
      }
      const product = url.pathname.match(/^\/api\/products\/([^/]+)$/)?.[1];
      if (product) return json({
        product: { slug: product, title: "測試課程", currency: "TWD", originalPrice: 30000, deadline: "2099-01-01" },
        plans: product === "ai-staff-packages"
          ? [{ ...primary, includesPhysicalClass: includedSeat, seatDeliveryMode: voucher ? delivery : null }]
          : product === "ai-video" ? [extra] : [],
      });
      if (url.pathname === "/api/staff-packages") return json({
        packages: [{
          planCode: primary.code, title: primary.title, deliveryMode: delivery,
          newStudentPriceTwd: primary.price, alumniPriceTwd: 0, isActive: true,
        }],
        attendancePolicy: { version: "fixture-policy", text: "測試參加條款" },
      });
      if (url.pathname === "/api/course-bundles/offer") return json({ enabled: offerEnabled, discountTwd: 500, tripleDiscountTwd: 1000, quadDiscountTwd: 1500 });
      if (url.pathname === "/api/airwallex/status") return json({ available: true });
      if (url.pathname === "/api/cohorts") return json({ cohorts: [] });
      if (url.pathname === "/api/services") return json({ services: [] });
      return json({}, 404);
    }
    if (url.origin === new URL(origin).origin && request.method() === "GET") return request.continue();
    return request.abort();
  });
  await page.goto(`${origin}/checkout?course=ai-staff-gorkbot`, { waitUntil: "networkidle2" });
  await page.waitForSelector('[data-testid="course-plan-71"]');
  if (extras) {
    await page.waitForFunction(() => document.body.textContent.includes("影音方案"));
  }
  await page.type('input[placeholder="例：王小明"]', "Fixture Buyer");
  await page.type('input[placeholder="例：you@email.com"]', "voucher-check@example.invalid");
  await page.select('select[required]:not([aria-label])', "+886");
  await page.type('input[placeholder="例：912345678"]', "912345678");
  await page.type('input[placeholder="至少 6 個字元"]', "fixture-only-password");
  for (const id of ["checkout-terms-agreement", "checkout-contract-agreement", "checkout-attendance-agreement"]) {
    const input = await page.$(`[data-testid="${id}"]`);
    if (input) await input.click();
  }
  return { page, calls, unexpected, storageInit };
}

let passed = 0;
try {
  for (const delivery of ["physical", "live"]) {
    for (const gateway of ["stripe", "newebpay", "airwallex", "ecpay", "pay4u"]) {
      const { page, calls, unexpected } = await open({ delivery });
      try {
        await page.click('button[type="submit"]');
        await page.waitForSelector('[data-testid="pay-newebpay"]');
        if (gateway === "stripe") {
          await page.evaluate(() => {
            const button = [...document.querySelectorAll("button")].find((item) => item.textContent.includes("Stripe 安全"));
            if (!button) throw new Error("Stripe option missing");
            button.click();
          });
        } else {
          await page.click(`[data-testid="pay-${gateway === "ecpay" ? "ecpay-3" : gateway}"]`);
        }
        await page.waitForFunction(() => /MOCK_CHECKOUT_REACHED|請先選擇開放報名的梯次/.test(document.body.textContent));
        assert.equal(calls.length, 1, `${delivery}/${gateway}: voucher must reach checkout without a date`);
        assert.equal(calls[0].path, "/api/course-bundles/checkout");
        assert.equal(calls[0].body.gateway, gateway);
        assert.equal(calls[0].body.items.length, 2);
        assert.deepEqual(calls[0].body.items.map((item) => item.planCode), [primary.code, extra.code]);
        assert.ok(calls[0].body.items.every((item) => item.cohortId === undefined));
        assert.equal(calls[0].body.attendanceConsent, true);
        assert.equal(calls[0].body.attendancePolicyVersion, "fixture-policy");
        assert.equal(calls[0].body.installment, gateway === "ecpay" ? 3 : undefined);
        assert.deepEqual(unexpected, []);
        console.log(`PASS ${delivery} voucher + another course → ${gateway}, no preselected date`);
        passed++;
      } finally { await page.close(); }
    }
  }
  for (const delivery of ["physical", "live"]) {
    const { page, calls, unexpected } = await open({ delivery, extras: false });
    try {
      await page.evaluate(() => document.querySelector("form").requestSubmit());
      await page.waitForSelector('[data-testid="pay-pay4u"]');
      assert.match(await page.$eval('[data-testid="pay-pay4u"]', element => element.textContent), /無卡分期 3 期/);
      await page.click('[data-testid="pay-pay4u"]');
      await page.waitForFunction(() => document.body.textContent.includes("MOCK_CHECKOUT_REACHED"));
      assert.equal(calls.length, 1);
      assert.equal(calls[0].path, "/api/course-bundles/checkout");
      assert.equal(calls[0].body.gateway, "pay4u");
      assert.equal(calls[0].body.items.length, 1);
      assert.equal(calls[0].body.items[0].planCode, primary.code);
      assert.equal(calls[0].body.items[0].cohortId, undefined);
      assert.deepEqual(unexpected, []);
      console.log(`PASS standalone ${delivery} voucher → Pay4U cashless installments`);
      passed++;
    } finally { await page.close(); }
  }
  const { page, calls } = await open({ voucher: false });
  try {
    // A true date-specific plan must remain blocked, unlike a voucher.
    await page.evaluate(() => document.querySelector("form").requestSubmit());
    await page.waitForFunction(() => document.body.textContent.includes("此方案含實體課，請先選擇開放報名的梯次"));
    assert.equal(calls.length, 0);
    assert.equal(await page.$('[data-testid="pay-newebpay"]'), null);
    console.log("PASS date-specific included class without an open date stays blocked");
    passed++;
  } finally { await page.close(); }
  const optional = await open({ voucher: false, includedSeat: false });
  try {
    assert.equal(await optional.page.$('[data-testid="cohort-selector"]'), null);
    assert.equal(await optional.page.evaluate(() => document.body.textContent.includes("加購上課梯次")), false);
    assert.equal(optional.calls.length, 0);
    console.log("PASS online checkout omits optional class-date upsell");
    passed++;
  } finally { await optional.page.close(); }
  const reminder = await open();
  try {
    const { page } = reminder;
    const readTimer = () => page.$eval('[data-testid="cart-addon-countdown"]', element => element.dataset.time);
    await page.waitForFunction(() => /^\d{2}:\d{2}:\d{2}$/.test(document.querySelector('[data-testid="cart-addon-countdown"]')?.dataset.time || ""));
    const deadline = await page.evaluate(() => Number(localStorage.getItem("aiu-cart-addon-reminder-v1")));
    assert.ok(deadline > Date.now() + 23 * 3600_000 && deadline <= Date.now() + 24 * 3600_000);
    const initial = await readTimer();
    await page.waitForFunction(value => document.querySelector('[data-testid="cart-addon-countdown"]').dataset.time !== value, {}, initial);
    assert.equal(await page.evaluate(() => document.querySelector('[data-testid="cart-addon-reminder"]').getBoundingClientRect().top < document.querySelector('[data-testid="step-cart"]').getBoundingClientRect().top), true);
    assert.equal(await page.$eval('#cart-addon-reminder-title', element => element.textContent.trim()), "優惠只剩下");
    assert.equal(await page.$('[data-testid="cart-addon-reminder"] a'), null);
    assert.equal(await page.$('[data-testid="cart-addon-reminder"] ul'), null);
    console.log("PASS compact reminder above cart shows countdown only and ticks down");
    passed++;
    await page.removeScriptToEvaluateOnNewDocument(reminder.storageInit.identifier);
    await page.reload({ waitUntil: "networkidle2" });
    assert.equal(await page.evaluate(() => Number(localStorage.getItem("aiu-cart-addon-reminder-v1"))), deadline);
    const price = await page.$eval('[data-testid="checkout-payable-total"]', element => element.textContent);
    console.log("PASS reload preserves 24-hour reminder deadline");
    passed++;
    await page.evaluate(() => localStorage.setItem("aiu-cart-addon-reminder-v1", String(Date.now() - 1000)));
    await page.reload({ waitUntil: "networkidle2" });
    assert.equal(await readTimer(), "00:00:00");
    assert.ok((await page.$eval('[data-testid="cart-addon-reminder-note"]', element => element.textContent)).includes("仍可依目前優惠加購"));
    assert.equal(await page.$eval('[data-testid="checkout-payable-total"]', element => element.textContent), price);
    assert.ok((await page.$eval('[data-testid="summary-pair-discount"]', element => element.textContent)).includes("500"));
    assert.ok(await page.$('[data-testid="add-courses-panel"]'));
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.equal(reminder.calls.length, 0);
    console.log("PASS expired reminder stays at zero, keeps discount and total; mobile has no overflow");
    passed++;
  } finally { await reminder.page.close(); }
  const disabled = await open({ offerEnabled: false, extras: false });
  try {
    assert.equal(await disabled.page.$('[data-testid="cart-addon-reminder"]'), null);
    console.log("PASS disabled multi-course offer hides reminder");
    passed++;
  } finally { await disabled.page.close(); }
  console.log(`${passed} passed; all APIs mocked; no database or payment-provider writes`);
} finally {
  await browser.close();
}
