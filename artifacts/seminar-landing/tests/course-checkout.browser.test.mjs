import assert from "node:assert/strict";
import { createReadStream, existsSync, mkdirSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import puppeteer from "puppeteer";

const publicDir = new URL("../dist/public/", import.meta.url).pathname;
const product = {
  id: 7,
  slug: "fixture-course",
  title: "Fixture course",
  subtitle: "Browser fixture",
  originalPrice: 2000,
  currency: "TWD",
  deadline: "2030-01-01T00:00:00.000Z",
};
const plans = [
  {
    id: 11, code: "starter", title: "Starter plan", description: null,
    price: 1200, originalPrice: 2000, badge: null, features: [], allowedServiceIds: [],
  },
  {
    id: 12, code: "pro", title: "Pro plan", description: "Includes the eligible service option.",
    price: 1300, originalPrice: 2000, badge: null, features: [], allowedServiceIds: [81],
  },
];
const serviceFixture = {
  services: [
    { id: 81, slug: "review", name: "Portfolio review", description: "A real fixture service.", price: 120000, currency: "TWD" },
    { id: 82, slug: "not-eligible", name: "Not eligible", description: null, price: 50000, currency: "TWD" },
  ],
};
const mimeTypes = {
  ".css": "text/css", ".html": "text/html", ".ico": "image/x-icon", ".js": "text/javascript",
  ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2",
};

function startStaticServer() {
  const server = createServer((req, res) => {
    const requestPath = decodeURIComponent(new URL(req.url || "/", "http://127.0.0.1").pathname);
    const relative = requestPath === "/" ? "index.html" : normalize(requestPath).replace(/^[/\\]+/, "");
    const candidate = join(publicDir, relative);
    const file = existsSync(candidate) && statSync(candidate).isFile()
      ? candidate
      : join(publicDir, "index.html");
    res.writeHead(200, { "content-type": mimeTypes[extname(file)] || "application/octet-stream" });
    createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}

function postBody(request) {
  return JSON.parse(request.postData() || "{}");
}

async function attachFixtures(page, captured) {
  await page.setRequestInterception(true);
  page.on("request", async (request) => {
    const url = new URL(request.url());
    const primaryFixture = captured.primaryProducts?.[url.pathname.replace("/api/products/", "")];
    if (url.pathname.startsWith("/api/products/") && primaryFixture) {
      await request.respond({ contentType: "application/json", body: JSON.stringify(primaryFixture) });
      return;
    }
    if (url.pathname === "/api/cohort-registrations/900/status") {
      captured.statusAttempts = (captured.statusAttempts || 0) + 1;
      captured.statusToken = url.searchParams.get("token");
      const status = captured.statusFixture === "poll" && captured.statusAttempts > 1 ? "confirmed" : captured.statusFixture === "review" ? "needs_review" : "held";
      await request.respond({ contentType: "application/json", body: JSON.stringify({
        registration: { id: "900", status, paymentStatus: status === "held" ? "pending" : "paid", needsReview: status === "needs_review",
          cohortName: "Full class, existing reserved seat", amountTwd: 6000, expiresAt: "2099-01-01T00:00:00.000Z" },
        checkout: status === "held" ? { type: "redirect", url: `${url.origin}/fixture-gateway` } : undefined,
      }) });
      return;
    }
    if (url.pathname === "/api/cohorts") {
      const slug = url.searchParams.get("courseSlug");
      captured.cohortRequests ??= [];
      captured.cohortRequests.push(slug);
      await request.respond({ contentType: "application/json", body: JSON.stringify({ cohorts: captured.cohortsBySlug
        ? captured.cohortsBySlug[slug] || []
        : captured.cohortFixture ? [{
        id: 501, courseSlug: captured.productSlug || "fixture-course", courseTitle: "Fixture course", name: "Taipei fixture",
        location: "Taipei", priceTwd: captured.newStudentPrice ?? captured.cohortPrice ?? 10000,
        newStudentPriceTwd: captured.newStudentPrice ?? captured.cohortPrice ?? 10000, alumniPriceTwd: captured.alumniPrice ?? 8000,
        remainingSeats: captured.remainingSeats ?? 3, status: captured.cohortStatus || "open",
        signupDeadline: captured.deadline || "2099-01-01T00:00:00.000Z",
        sessions: [{ startsAt: "2099-02-01T01:00:00.000Z", endsAt: "2099-02-01T04:00:00.000Z" }],
      }] : [] }) });
      return;
    }
    if (url.pathname === "/api/auth/me") {
      await request.respond({ contentType: "application/json", body: JSON.stringify({ id: 9, name: "Existing learner", email: "learner@example.com" }) });
      return;
    }
    if (url.pathname === "/api/cohorts/checkout") {
      captured.cohort = postBody(request);
      const body = captured.cohort;
      const selectedPlan = (captured.plans || plans).find(p => p.code === body.planCode);
      const included = captured.includedPlan && body.planCode === "pro" || selectedPlan?.includesPhysicalClass;
      const coursePrice = included && captured.includedPlan ? captured.planPrice ?? 6000 : selectedPlan?.price ?? 0;
      const calculated = body.mode === "existing" ? captured.alumniPrice ?? 8000
        : coursePrice - (body.partnerCode ? 100 : 0)
          + (body.addonIds?.includes(81) ? 1200 : 0)
          + (included ? 0 : captured.newStudentPrice ?? captured.cohortPrice ?? 10000);
      const formGateway = ["ecpay", "newebpay"].includes(captured.cohort.gateway);
      await request.respond({ contentType: "application/json", body: JSON.stringify({ ...(formGateway
        ? { registrationId: 900, type: "form", action: `${url.origin}/fixture-gateway`, fields: { TradeInfo: "fixture-only", MerchantID: "test" } }
        : { registrationId: 900, statusToken: "fixture-status-token", type: "redirect", url: `${url.origin}/fixture-gateway` }),
        ...(captured.omitAmount ? {} : { amountTwd: captured.serverAmount ?? calculated }),
      }) });
      return;
    }
    if (url.pathname === "/fixture-gateway") {
      captured.dispatch = { method: request.method(), body: request.postData() };
      await request.respond({ contentType: "text/html", body: "<p>Fixture gateway, payment not completed.</p>" });
      return;
    }
    if (url.pathname === `/api/products/${captured.productSlug || "fixture-course"}`) {
      const fixturePlans = captured.plans || (captured.includedPlan ? [
        plans[0], { ...plans[1], includesPhysicalClass: true, allowPhysicalAddon: false, price: captured.planPrice ?? 6000 },
      ] : plans).map(plan => ({
        ...plan,
        ...(captured.legacyGrants ? {} : { grantsCourseCodes: [captured.productSlug || "fixture-course"] }),
      }));
      await request.respond({ contentType: "application/json", body: JSON.stringify({
        product: { ...product, slug: captured.productSlug || product.slug }, plans: fixturePlans,
      }) });
      return;
    }
    if (url.pathname === "/api/services") {
      await request.respond({ contentType: "application/json", body: JSON.stringify(serviceFixture) });
      return;
    }
    if (url.pathname === "/api/airwallex/status") {
      await request.respond({ contentType: "application/json", body: JSON.stringify({ available: !!captured.cohortFixture }) });
      return;
    }
    if (url.pathname === "/api/partner/validate/FIXTURE") {
      await request.respond({ contentType: "application/json", body: JSON.stringify({
        valid: true, code: "FIXTURE", discountAmount: 100, finalPrice: Number(url.searchParams.get("basePrice")) - 100, partnerName: "Fixture Partner",
      }) });
      return;
    }
    if (url.pathname === "/api/stripe/landing-checkout") {
      captured.plain = postBody(request);
      await request.respond({ contentType: "application/json", body: JSON.stringify({ url: `${url.origin}/plain-payment` }) });
      return;
    }
    if (url.pathname === "/api/checkout/course") {
      captured.basket = postBody(request);
      await request.respond({ contentType: "application/json", body: JSON.stringify({
        checkoutUrl: `${url.origin}/basket-payment`, orderId: 909, paymentProvider: "stripe",
      }) });
      return;
    }
    if (url.pathname === "/api/commerce/checkout-status") {
      const sessionId = url.searchParams.get("session_id");
      captured.commerceSessions ??= [];
      captured.commerceSessions.push(sessionId);
      const attempts = captured.commerceSessions.filter((id) => id === sessionId).length;
      const status = sessionId === "cs_pending" && attempts === 1
        ? "pending"
        : sessionId === "cs_failed" ? "failed" : "paid";
      await request.respond({ contentType: "application/json", body: JSON.stringify({
        orderId: 909, status, paymentProvider: "stripe", paymentStatus: status === "paid" ? "paid" : "unpaid",
      }) });
      return;
    }
    if (url.pathname.startsWith("/api/")) {
      captured.unexpectedApi ??= [];
      captured.unexpectedApi.push(url.pathname);
      await request.respond({ status: 400, contentType: "application/json", body: JSON.stringify({ message: "Unexpected fixture API" }) });
      return;
    }
    if (url.hostname === "127.0.0.1") {
      await request.continue();
      return;
    }
    await request.abort();
  });
}

async function completeRequiredForm(page) {
  await page.type('input[placeholder="例：王小明"]', "Fixture Buyer");
  await page.type('input[placeholder="例：you@email.com"]', "buyer@example.com");
   await page.select('select[required]:not([aria-label])', "+886");
  await page.type('input[placeholder="例：912345678"]', "912345678");
  await page.type('input[placeholder="至少 6 個字元"]', "fixture-password");
  await page.click('[data-testid="checkout-terms-agreement"]');
  await page.click('[data-testid="checkout-contract-agreement"]');
  await page.click('button[type="submit"]');
}

async function openCheckout(browser, origin, captured, suffix = "", waitForPlans = true) {
  const page = await browser.newPage();
  await attachFixtures(page, captured);
  await page.evaluateOnNewDocument(() => localStorage.setItem("referral_code", "REF-001"));
   await page.goto(`${origin}/course/${captured.productSlug || "fixture-course"}/CHECKOUT${suffix}`, { waitUntil: "domcontentloaded" });
   if (waitForPlans) {
     await page.waitForSelector('[data-testid="course-plan-11"]');
     await page.waitForSelector('select[aria-label="上課梯次"]');
   }
  return page;
}

const server = await startStaticServer();
const address = server.address();
const origin = `http://127.0.0.1:${address.port}`;
const browser = await puppeteer.launch({
  headless: true,
  executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || "/repl/tools/bin/chromium",
  args: ["--no-sandbox", "--disable-setuid-sandbox"],
});

try {
  const captured = {};

  // Change/remove the preselected main line without losing buyer details or
  // silently retaining the previous course as a paid add-on.
  const primaryCaptured = { primaryProducts: Object.fromEntries([
    ["vibecoding", "創業家測試", 8800],
    ["ai-video", "影音測試", 6888],
    ["ai-staff-packages", "主理人測試", 12800],
    ["ai-starter", "入門測試", 1000],
  ].map(([slug, title, price]) => [slug, {
    product: { ...product, slug, title },
    plans: [{ ...plans[0], code: `${slug}-primary`, title: `${title}方案`, price, grantsCourseCodes: [slug] }],
  }])) };
  const primaryPage = await browser.newPage();
  primaryPage.on("pageerror", error => console.error("primary checkout browser error:", error.message));
  await attachFixtures(primaryPage, primaryCaptured);
  await primaryPage.goto(`${origin}/checkout?course=ai-staff-gorkbot&plan=ai-staff-packages-primary&src=primary-test`, { waitUntil: "domcontentloaded" });
  await primaryPage.waitForSelector('[data-testid="change-primary-course"]');
  await primaryPage.type('input[placeholder="例：王小明"]', "保留姓名");
  await primaryPage.type('input[placeholder="例：you@email.com"]', "retained@example.com");
  await primaryPage.click('[data-testid="change-primary-course"]');
  await primaryPage.waitForSelector('[data-testid="primary-course-picker"]');
  await primaryPage.click('[data-testid="choose-primary-ai-video"]');
  await primaryPage.waitForFunction(() => document.querySelector('[data-testid="step-cart"]')?.textContent.includes("影音測試方案"));
  assert.equal(new URL(primaryPage.url()).searchParams.get("plan"), null);
  assert.equal(new URL(primaryPage.url()).searchParams.get("src"), "primary-test");
  assert.equal(await primaryPage.$eval('input[placeholder="例：王小明"]', el => el.value), "保留姓名");
  assert.equal(await primaryPage.$eval('input[placeholder="例：you@email.com"]', el => el.value), "retained@example.com");
  assert.ok((await primaryPage.$eval('[data-testid="step-cart"]', el => el.textContent)).includes("6,888"));
  assert.equal(await primaryPage.evaluate(() => JSON.parse(localStorage.getItem("aiu-cart-v1") || "[]").some(item => item.course === "ai-staff-gorkbot")), false);
  await primaryPage.click('[data-testid="change-primary-course"]');
  await primaryPage.click('button:not([data-testid])'); // Cancel keeps the selected course.
  await primaryPage.waitForSelector('[data-testid="remove-primary-course"]');
  await primaryPage.click('[data-testid="remove-primary-course"]');
  await primaryPage.waitForSelector('[data-testid="primary-course-picker"]');
  assert.equal(await primaryPage.$('button[type="submit"]'), null);
  assert.equal(await primaryPage.evaluate(() => JSON.parse(localStorage.getItem("aiu-cart-v1") || "[]").some(item => item.course === "ai-video")), false);
  await primaryPage.reload({ waitUntil: "domcontentloaded" });
  await primaryPage.waitForSelector('[data-testid="primary-course-picker"]');
  assert.equal(await primaryPage.$('button[type="submit"]'), null);
  for (const [slug, expected] of [["vibecoding", "創業家測試方案"], ["ai-starter", "入門測試方案"], ["ai-staff-gorkbot", "主理人測試方案"]]) {
    await primaryPage.click(`[data-testid="choose-primary-${slug}"]`);
    await primaryPage.waitForFunction(text => document.querySelector('[data-testid="step-cart"]')?.textContent.includes(text), {}, expected);
    await primaryPage.click('[data-testid="change-primary-course"]');
    await primaryPage.waitForSelector('[data-testid="primary-course-picker"]');
  }
  await primaryPage.click('[data-testid="choose-primary-vibecoding"]');
  await primaryPage.waitForSelector('[data-testid="change-primary-course"]');
  await completeRequiredForm(primaryPage);
  await primaryPage.waitForSelector('[data-testid="plain-stripe-pay"]');
  await primaryPage.click('[data-testid="plain-stripe-pay"]');
  await primaryPage.waitForFunction(() => window.location.pathname === "/plain-payment");
  assert.equal(primaryCaptured.plain?.plan, "vibecoding-primary");
  assert.equal(primaryCaptured.plain?.source, "primary-test");
  assert.equal(primaryCaptured.cohort, undefined);
  assert.equal(primaryCaptured.basket, undefined);
  await primaryPage.close();
  console.log("primary course change/remove, cancel, all four courses, details, prices, reload and mocked checkout payload passed");

  if (!process.argv.includes("--primary-only")) {
  // The upper-case route loads all active plans. Skipping add-ons must retain
  // the established plain Stripe gateway and the customer-selected plan code.
  const plainPage = await openCheckout(browser, origin, captured);
  await plainPage.click('[data-testid="course-plan-12"]');
  await assert.doesNotReject(() => plainPage.waitForFunction(
    () => document.body.textContent?.includes("Pro plan"),
  ));
  await completeRequiredForm(plainPage);
  await plainPage.waitForSelector('[data-testid="addon-skip"]');
  await plainPage.click('[data-testid="addon-skip"]');
  await plainPage.waitForSelector('[data-testid="plain-stripe-pay"]');
  await plainPage.click('[data-testid="plain-stripe-pay"]');
  await new Promise((resolve) => setTimeout(resolve, 100));
  assert.equal(captured.plain?.plan, "pro");
  assert.equal("addonIds" in captured.plain, false);
  assert.equal(captured.plain?.referralCode, "REF-001");
  assert.equal(captured.plain?.source, "product_checkout:fixture-course");
  assert.equal(captured.cohort, undefined);
  await plainPage.close();

  // Selecting an active eligible service produces the dedicated basket request
  // with numeric DB IDs and does not invoke the plain gateway.
  const basketPage = await openCheckout(browser, origin, captured);
  await basketPage.click('[data-testid="course-plan-12"]');
  await basketPage.click('[data-testid="partner-code-toggle"]');
  await basketPage.type('[data-testid="partner-code-input"]', "fixture");
  await basketPage.click('[data-testid="partner-code-apply"]');
  await basketPage.waitForFunction(() => document.body.textContent?.includes("已套用折扣碼"));
  await completeRequiredForm(basketPage);
  await basketPage.waitForSelector('[data-testid="addon-service-81"]');
  assert.equal(await basketPage.$('[data-testid="addon-service-82"]'), null);
  await basketPage.click('[data-testid="addon-service-81"]');
  assert.match(await basketPage.$eval("body", (body) => body.textContent || ""), /TWD 2,400\.00/);
  await basketPage.click('[data-testid="addon-continue"]');
  await basketPage.waitForSelector('[data-testid="addon-stripe-pay"]');
  await basketPage.click('[data-testid="addon-stripe-pay"]');
  await new Promise((resolve) => setTimeout(resolve, 100));
  assert.deepEqual(captured.basket?.addonIds, [81]);
  assert.equal(captured.basket?.planId, 12);
  assert.equal(captured.basket?.productSlug, "fixture-course");
  assert.equal(captured.basket?.email, "buyer@example.com");
  assert.equal(captured.basket?.referralCode, "REF-001");
  assert.equal(captured.basket?.partnerCode, "FIXTURE");
  assert.equal(captured.basket?.source, "product_checkout:fixture-course");
  assert.equal("price" in captured.basket, false);
  await basketPage.close();

  // A physical add-on must retain the selected online plan and eligible service.
  captured.cohortFixture = true;
  const bundledPage = await openCheckout(browser, origin, captured);
  const summaryTotal = () => bundledPage.$eval('[data-testid="checkout-payable-total"]', el => el.textContent);
  assert.match(await summaryTotal(), /1,200/);
  await bundledPage.click('[data-testid="course-plan-12"]');
  assert.match(await summaryTotal(), /1,300/);
  await bundledPage.select('select[aria-label="上課梯次"]', "501");
   assert.match(await summaryTotal(), /11,300/);
  await bundledPage.click('[data-testid="course-plan-11"]');
   assert.match(await summaryTotal(), /11,200/);
  await bundledPage.select('select[aria-label="上課梯次"]', "");
  assert.match(await summaryTotal(), /1,200/);
  await bundledPage.click('[data-testid="course-plan-12"]');
  await bundledPage.select('select[aria-label="上課梯次"]', "501");
  await completeRequiredForm(bundledPage);
  await bundledPage.waitForSelector('[data-testid="addon-service-81"]');
  await bundledPage.click('[data-testid="addon-service-81"]');
   assert.match(await bundledPage.$eval('[data-testid="addon-payable-total"]', el => el.textContent), /12,500/);
   assert.match(await summaryTotal(), /12,500/);
  await bundledPage.click('[data-testid="addon-continue"]');
  await bundledPage.waitForSelector('[data-testid="addon-stripe-pay"]');
   assert.match(await bundledPage.$eval('[data-testid="payment-payable-total"]', el => el.textContent), /12,500/);
  await bundledPage.click('[data-testid="addon-stripe-pay"]');
  await bundledPage.waitForFunction(() => location.pathname === "/fixture-gateway");
  assert.equal(await bundledPage.evaluate(() => sessionStorage.getItem("cohort-status:900")), "fixture-status-token");
  assert.equal(captured.cohort.mode, "bundle");
  assert.equal(captured.cohort.planCode, "pro");
  assert.equal(captured.cohort.cohortId, 501);
  assert.deepEqual(captured.cohort.addonIds, [81]);
  await bundledPage.close();

  for (const [label, gateway, installment] of [
    ["信用卡一次付清", "stripe", undefined],
    ["Airwallex 信用卡一次付清", "airwallex", undefined],
    ["藍新金流付款", "newebpay", undefined],
    ["綠界信用卡分 3 期", "ecpay", 3],
    ["綠界信用卡分 6 期", "ecpay", 6],
    ["Pay4U 付款", "pay4u", undefined],
  ]) {
    const page = await openCheckout(browser, origin, captured);
    await page.select('select[aria-label="上課梯次"]', "501");
    await completeRequiredForm(page);
    await page.waitForSelector('[data-testid="addon-skip"]');
    await page.click('[data-testid="addon-skip"]');
    await page.waitForSelector('[data-testid="plain-stripe-pay"]');
    await page.evaluate(text => {
      const button = [...document.querySelectorAll("button")].find(b => [...b.querySelectorAll("p")].some(p => p.textContent === text));
      if (!button) throw new Error(`Missing payment option: ${text}`);
      button.click();
    }, label);
    await page.waitForFunction(() => location.pathname === "/fixture-gateway");
    assert.equal(captured.cohort.mode, "bundle");
    assert.equal(captured.cohort.planCode, "starter");
    assert.equal(captured.cohort.gateway, gateway);
    assert.equal(captured.cohort.installment, installment);
    await page.close();
  }

  // Included packages on Vibecoding and the shared route never add the cohort
  // price. Every gateway preserves services and uses the cohort checkout.
  const gateways = [
    ["信用卡一次付清", "stripe", undefined],
    ["Airwallex 信用卡一次付清", "airwallex", undefined],
    ["藍新金流付款", "newebpay", undefined],
    ["綠界信用卡分 3 期", "ecpay", 3],
    ["綠界信用卡分 6 期", "ecpay", 6],
    ["Pay4U 付款", "pay4u", undefined],
  ];
  async function clickGateway(page, label) {
    await page.evaluate(text => {
      const button = [...document.querySelectorAll("button")].find(b => [...b.querySelectorAll("p")].some(p => p.textContent === text));
      if (!button) throw new Error(`Missing payment option: ${text}`);
      button.click();
    }, label);
  }
  for (const [index, [label, gateway, installment]] of gateways.entries()) {
    const fixture = { includedPlan: true, cohortFixture: true, productSlug: index % 2 ? "fixture-course" : "vibecoding" };
    const page = await openCheckout(browser, origin, fixture, "?plan=pro");
    assert.match(await page.$eval('[data-testid="course-plan-12"]', el => el.textContent), /含實體課/);
    assert.equal(await page.$eval('button[type="submit"]', el => el.disabled), true);
    await page.evaluate(() => document.querySelector("form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    await page.waitForFunction(() => document.body.textContent.includes("此方案含實體課，請先選擇開放報名的梯次，或改選純線上方案"));
    assert.equal(await page.$('[data-testid="addon-skip"]'), null);
    await page.select('select[aria-label="上課梯次"]', "501");
    const selectorText = await page.$eval('[data-testid="cohort-selector"]', el => el.textContent);
    assert.match(selectorText, /已含於方案/);
    assert.doesNotMatch(selectorText, /加購實體課|TWD 12,000/);
    if (index === 0) {
      await page.setViewport({ width: 1280, height: 1000 });
      const screenshotDir = new URL("../screenshots/", import.meta.url).pathname;
      mkdirSync(screenshotDir, { recursive: true });
      await page.screenshot({ path: join(screenshotDir, "included-plan-fixture.png"), fullPage: true });
    }
    await page.click('[data-testid="partner-code-toggle"]');
    await page.type('[data-testid="partner-code-input"]', "fixture");
    await page.click('[data-testid="partner-code-apply"]');
    await page.waitForFunction(() => document.body.textContent.includes("已套用折扣碼"));
    await completeRequiredForm(page);
    await page.waitForSelector('[data-testid="addon-service-81"]');
    await page.click('[data-testid="addon-service-81"]');
    for (const testId of ["checkout-payable-total", "addon-payable-total"]) {
      assert.match(await page.$eval(`[data-testid="${testId}"]`, el => el.textContent), /7,100\.00/);
    }
    await page.click('[data-testid="addon-continue"]');
    await page.waitForSelector('[data-testid="plain-stripe-pay"]');
    assert.match(await page.$eval('[data-testid="payment-payable-total"]', el => el.textContent), /7,100\.00/);
    await clickGateway(page, label);
    await page.waitForFunction(() => location.pathname === "/fixture-gateway");
    assert.equal(fixture.cohort.cohortId, 501);
    assert.equal(fixture.cohort.planCode, "pro");
    assert.equal(fixture.cohort.mode, "bundle");
    assert.equal(fixture.cohort.gateway, gateway);
    assert.equal(fixture.cohort.installment, installment);
    assert.equal(fixture.cohort.partnerCode, "FIXTURE");
    assert.deepEqual(fixture.cohort.addonIds, [81]);
    assert.equal(fixture.plain, undefined);
    assert.equal(fixture.basket, undefined);
    assert.equal(fixture.dispatch.method, ["ecpay", "newebpay"].includes(gateway) ? "POST" : "GET");
    await page.close();
  }

  // A required cohort cleared after the modal opens cannot fall through to any
  // legacy gateway, including the Stripe service-basket path.
  for (const [label] of gateways) {
    const fixture = { includedPlan: true, cohortFixture: true };
    const page = await openCheckout(browser, origin, fixture, "?plan=pro");
    await page.select('select[aria-label="上課梯次"]', "501");
    await completeRequiredForm(page);
    await page.waitForSelector('[data-testid="addon-skip"]');
    await page.click('[data-testid="addon-skip"]');
    await page.waitForSelector('[data-testid="plain-stripe-pay"]');
    await page.select('select[aria-label="上課梯次"]', "");
    await clickGateway(page, label);
    await page.waitForFunction(() => document.body.textContent.includes("此方案含實體課，請先選擇開放報名的梯次，或改選純線上方案"));
    assert.equal(fixture.cohort, undefined);
    assert.equal(fixture.plain, undefined);
    assert.equal(fixture.basket, undefined);
    assert.equal((fixture.unexpectedApi || []).some(path => /checkout|pre-order/.test(path)), false);
    await page.close();
  }

  // No seats, closed/deadline-passed, or absent cohorts prevent submission.
  for (const unavailable of [{ cohortFixture: false }, { remainingSeats: 0 }, { cohortStatus: "closed" }, { deadline: "2000-01-01T00:00:00.000Z" }]) {
    const fixture = { includedPlan: true, cohortFixture: true, ...unavailable };
    const page = await openCheckout(browser, origin, fixture, "?plan=pro");
    await page.waitForFunction(() => document.body.textContent.includes("此方案暫時無法購買"));
    assert.equal(await page.$eval('button[type="submit"]', el => el.disabled), true);
    await page.evaluate(() => document.querySelector("form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    assert.equal(await page.$('[data-testid="addon-skip"]'), null);
    await page.evaluate(() => [...document.querySelectorAll("button")].find(b => b.textContent === "改選純線上方案").click());
    assert.equal(await page.$eval('button[type="submit"]', el => el.disabled), false);
    assert.match(await page.$eval('[data-testid="cohort-selector"]', el => el.textContent), /加購上課梯次（選填）/);
    assert.equal(fixture.cohort, undefined);
    await page.close();
  }

  const switchingFixture = { includedPlan: true, cohortFixture: true };
  const switchingPage = await openCheckout(browser, origin, switchingFixture, "?plan=pro");
  await switchingPage.select('select[aria-label="上課梯次"]', "501");
  await switchingPage.click('[data-testid="course-plan-11"]');
  await switchingPage.waitForFunction(() => document.querySelector('select[aria-label="上課梯次"]').value === "");
  assert.equal(await switchingPage.$eval('select[aria-label="上課梯次"]', el => el.value), "");
  assert.match(await switchingPage.$eval('[data-testid="checkout-payable-total"]', el => el.textContent), /1,200/);
  await switchingPage.select('select[aria-label="上課梯次"]', "501");
   assert.match(await switchingPage.$eval('[data-testid="checkout-payable-total"]', el => el.textContent), /11,200/);
  await switchingPage.click('[data-testid="course-plan-12"]');
  await switchingPage.waitForFunction(() => document.querySelector('select[aria-label="上課梯次"]').value === "");
  assert.equal(await switchingPage.$eval('select[aria-label="上課梯次"]', el => el.value), "");
  assert.equal(await switchingPage.$eval('button[type="submit"]', el => el.disabled), true);
  assert.match(await switchingPage.$eval('[data-testid="checkout-payable-total"]', el => el.textContent), /6,000/);
  await switchingPage.close();

  // The new plan flag only gates optional seats; old plans default to allowed.
  // Switching to a disabled plan clears the seat and cannot submit it.
  {
    const fixture = { cohortFixture: true, plans: [{ ...plans[0], allowPhysicalAddon: false }, plans[1]] };
    const page = await openCheckout(browser, origin, fixture, "", false);
    await page.waitForSelector('[data-testid="physical-addon-disabled"]');
    assert.equal(await page.$('select[aria-label="上課梯次"]'), null);
    await page.click('[data-testid="course-plan-12"]');
    await page.waitForSelector('select[aria-label="上課梯次"]');
    await page.select('select[aria-label="上課梯次"]', "501");
    assert.match(await page.$eval('[data-testid="checkout-payable-total"]', el => el.textContent), /11,300/);
    await page.click('[data-testid="course-plan-11"]');
    await page.waitForSelector('[data-testid="physical-addon-disabled"]');
    assert.match(await page.$eval('[data-testid="checkout-payable-total"]', el => el.textContent), /1,200/);
    await page.click('[data-testid="course-plan-12"]');
    await page.waitForSelector('select[aria-label="上課梯次"]');
    assert.equal(await page.$eval('select[aria-label="上課梯次"]', el => el.value), "");
    await page.click('[data-testid="course-plan-11"]');
    await completeRequiredForm(page);
    await page.waitForSelector('[data-testid="addon-skip"]');
    await page.click('[data-testid="addon-skip"]');
    await page.waitForSelector('[data-testid="plain-stripe-pay"]');
    await page.click('[data-testid="plain-stripe-pay"]');
    await page.waitForFunction(() => location.pathname === "/plain-payment");
    assert.equal(fixture.cohort, undefined);
    assert.equal(fixture.plain.plan, "starter");
    await page.close();
  }

  // Configured new/alumni prices are independently rendered. All five gateways
  // stop at the server alumni re-quote, including both form-post gateways.
  for (const [label, gateway] of gateways.filter(([, gw, months]) => gw !== "ecpay" || months === 3)) {
    const fixture = { cohortFixture: true, newStudentPrice: 12000, alumniPrice: 9000, serverAmount: 10200 };
    const page = await openCheckout(browser, origin, fixture);
    await page.select('select[aria-label="上課梯次"]', "501");
    assert.match(await page.$eval('[data-testid="cohort-selector"]', el => el.textContent), /新學員 TWD 12,000／已購課學員 TWD 9,000/);
    assert.match(await page.$eval('[data-testid="checkout-payable-total"]', el => el.textContent), /13,200/);
    await completeRequiredForm(page);
    await page.waitForSelector('[data-testid="addon-skip"]');
    await page.click('[data-testid="addon-skip"]');
    await page.waitForSelector('[data-testid="plain-stripe-pay"]');
    await clickGateway(page, label);
    await page.waitForSelector('[data-testid="cohort-requote"]');
    assert.equal(fixture.dispatch, undefined);
    assert.equal(fixture.cohort.gateway, gateway);
    assert.equal("isAlumni" in fixture.cohort, false);
    assert.equal("price" in fixture.cohort, false);
    assert.match(await page.$eval('[data-testid="cohort-requote"]', el => el.textContent), /TWD 10,200/);
    await page.waitForFunction(() => !document.querySelector('[data-testid="plain-stripe-pay"]'));
    await page.click('[data-testid="cohort-requote"] button');
    await page.waitForFunction(() => location.pathname === "/fixture-gateway");
    assert.equal(fixture.dispatch.method, ["ecpay", "newebpay"].includes(gateway) ? "POST" : "GET");
    await page.close();
  }

  // A changed buyer invalidates the quote; missing server amounts fail closed.
  for (const omitAmount of [false, true]) {
    const fixture = { cohortFixture: true, serverAmount: 9200, omitAmount };
    const page = await openCheckout(browser, origin, fixture);
    await page.select('select[aria-label="上課梯次"]', "501");
    await completeRequiredForm(page);
    await page.waitForSelector('[data-testid="addon-skip"]');
    await page.click('[data-testid="addon-skip"]');
    await page.waitForSelector('[data-testid="plain-stripe-pay"]');
    await page.click('[data-testid="plain-stripe-pay"]');
    if (omitAmount) {
      await page.waitForFunction(() => document.body.textContent.includes("伺服器未提供有效應付金額"));
    } else {
      await page.waitForSelector('[data-testid="cohort-requote"]');
      await page.type('input[placeholder="例：you@email.com"]', ".changed");
      await page.waitForFunction(() => !document.querySelector('[data-testid="cohort-requote"]'));
    }
    assert.equal(fixture.dispatch, undefined);
    await page.close();
  }

  // Revalidate again between service selection and payment selection.
  const modalFixture = { includedPlan: true, cohortFixture: true };
  const modalPage = await openCheckout(browser, origin, modalFixture, "?plan=pro");
  await modalPage.select('select[aria-label="上課梯次"]', "501");
  await completeRequiredForm(modalPage);
  await modalPage.waitForSelector('[data-testid="addon-service-81"]');
  await modalPage.select('select[aria-label="上課梯次"]', "");
  await modalPage.click('[data-testid="addon-continue"]');
  await modalPage.waitForFunction(() => document.body.textContent.includes("此方案含實體課，請先選擇開放報名的梯次，或改選純線上方案"));
  assert.equal(await modalPage.$('[data-testid="plain-stripe-pay"]'), null);
  assert.equal(modalFixture.cohort, undefined);
  await modalPage.close();

  // Minimum uses discounted package + services, never the cohort's list price.
  for (const planPrice of [3899, 3900]) {
    const fixture = { includedPlan: true, cohortFixture: true, planPrice };
    const page = await openCheckout(browser, origin, fixture, "?plan=pro");
    await page.select('select[aria-label="上課梯次"]', "501");
    await page.click('[data-testid="partner-code-toggle"]');
    await page.type('[data-testid="partner-code-input"]', "fixture");
    await page.click('[data-testid="partner-code-apply"]');
    await page.waitForFunction(() => document.body.textContent.includes("已套用折扣碼"));
    await completeRequiredForm(page);
    await page.waitForSelector('[data-testid="addon-service-81"]');
    await page.click('[data-testid="addon-service-81"]');
    await page.click('[data-testid="addon-continue"]');
    await page.waitForSelector('[data-testid="plain-stripe-pay"]');
    await clickGateway(page, "綠界信用卡分 3 期");
    if (planPrice === 3899) {
      await page.waitForFunction(() => document.body.textContent.includes("最低金額為 TWD 5,000"));
      assert.equal(fixture.cohort, undefined);
    } else {
      await page.waitForFunction(() => location.pathname === "/fixture-gateway");
      assert.deepEqual(fixture.cohort.addonIds, [81]);
    }
    await page.close();
  }

  // Course eligibility comes from plan grants, not the product slug. Merge
  // multiple grant catalogues, filter mismatched API rows, and deduplicate.
  const grantCohort = (id, courseSlug) => ({
    id, courseSlug, courseTitle: courseSlug, name: `Grant fixture ${id}`,
    location: "Taipei", priceTwd: 8000, remainingSeats: 3, status: "open",
    signupDeadline: "2099-01-01T00:00:00.000Z",
    sessions: [{ startsAt: "2099-02-01T01:00:00.000Z", endsAt: "2099-02-01T04:00:00.000Z" }],
  });
  const grantPlans = [
    { ...plans[0], includesPhysicalClass: true, grantsCourseCodes: ["ai-video"], price: 6000 },
    { ...plans[1], includesPhysicalClass: true, grantsCourseCodes: ["vibecoding", "ai-video", "vibecoding"], price: 6000 },
    { ...plans[0], id: 13, code: "empty", title: "No grants", includesPhysicalClass: true, grantsCourseCodes: [] },
  ];
  const cohortsBySlug = {
    "ai-video": [grantCohort(601, "ai-video"), grantCohort(601, "ai-video"), grantCohort(999, "ungranted")],
    vibecoding: [grantCohort(602, "vibecoding")],
    "fixture-course": [grantCohort(777, "fixture-course")],
  };
  for (const [plan, cohortId] of [["starter", "601"], ["pro", "602"]]) {
    const fixture = { plans: grantPlans, cohortsBySlug };
    const page = await openCheckout(browser, origin, fixture, `?plan=${plan}`);
    const options = await page.$$eval('select[aria-label="上課梯次"] option', rows => rows.map(row => row.value));
    assert.deepEqual(options, plan === "starter" ? ["", "601"] : ["", "601", "602"]);
    assert.equal(fixture.cohortRequests.includes("fixture-course"), false);
    await page.select('select[aria-label="上課梯次"]', cohortId);
    await completeRequiredForm(page);
    await page.waitForSelector('[data-testid="addon-skip"]');
    await page.click('[data-testid="addon-skip"]');
    await page.waitForSelector('[data-testid="plain-stripe-pay"]');
    await page.click('[data-testid="plain-stripe-pay"]');
    await page.waitForFunction(() => location.pathname === "/fixture-gateway");
    assert.equal(fixture.cohort.cohortId, Number(cohortId));
    assert.equal(fixture.cohort.planCode, plan);
    assert.equal(fixture.plain, undefined);
    await page.close();
  }

  const grantSwitchFixture = { plans: grantPlans, cohortsBySlug };
  const grantSwitchPage = await openCheckout(browser, origin, grantSwitchFixture, "?plan=pro");
  await grantSwitchPage.select('select[aria-label="上課梯次"]', "602");
  await grantSwitchPage.click('[data-testid="course-plan-11"]');
  await grantSwitchPage.waitForFunction(() => {
    const select = document.querySelector('select[aria-label="上課梯次"]');
    return select?.value === "" && select.options.length === 2;
  });
  assert.equal(await grantSwitchPage.$eval('button[type="submit"]', el => el.disabled), true);
  await grantSwitchPage.select('select[aria-label="上課梯次"]', "601");
  await grantSwitchPage.click('[data-testid="course-plan-13"]');
  await grantSwitchPage.waitForFunction(() => document.body.textContent.includes("此方案暫時無法購買"));
  assert.equal(await grantSwitchPage.$eval('button[type="submit"]', el => el.disabled), true);
  assert.deepEqual(await grantSwitchPage.$$eval('select[aria-label="上課梯次"] option', rows => rows.map(row => row.value)), [""]);
  assert.equal(grantSwitchFixture.cohortRequests.includes("fixture-course"), false);
  assert.equal(grantSwitchFixture.cohortRequests.includes(null), false);
  await grantSwitchPage.click('[data-testid="course-plan-12"]');
  await grantSwitchPage.waitForFunction(() => document.querySelector('select[aria-label="上課梯次"]')?.options.length === 3);
  assert.equal(await grantSwitchPage.$eval('select[aria-label="上課梯次"]', el => el.value), "");
  // Unrelated form updates don't refetch freshly-allocated grant arrays.
  const requestCount = grantSwitchFixture.cohortRequests.length;
  await grantSwitchPage.type('input[placeholder="例：王小明"]', "No refetch loop");
  await new Promise(resolve => setTimeout(resolve, 100));
  assert.equal(grantSwitchFixture.cohortRequests.length, requestCount);
  await grantSwitchPage.close();

  const legacyFixture = { cohortFixture: true, legacyGrants: true };
  const legacyPage = await openCheckout(browser, origin, legacyFixture);
  assert.deepEqual(legacyFixture.cohortRequests, ["fixture-course"]);
  await legacyPage.select('select[aria-label="上課梯次"]', "501");
   assert.match(await legacyPage.$eval('[data-testid="checkout-payable-total"]', el => el.textContent), /11,200/);
  await legacyPage.close();

  // The legacy /checkout entrance also reads the seminar plan flag, preserves
  // included seats, and confirms an alumni re-quote before gateway navigation.
  for (const inclusive of [false, true]) {
    const fixture = { cohortFixture: true, productSlug: "vibecoding",
      plans: [{ ...plans[0], code: "seminar", price: inclusive ? 6000 : 9800, includesPhysicalClass: inclusive, allowPhysicalAddon: inclusive ? false : true }],
    };
    const page = await browser.newPage();
    await attachFixtures(page, fixture);
    await page.goto(`${origin}/checkout`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector('select[aria-label="上課梯次"]');
    await page.select('select[aria-label="上課梯次"]', "501");
    const selector = await page.$eval('[data-testid="cohort-selector"]', el => el.textContent);
    if (inclusive) {
      assert.match(selector, /已含於方案/);
      assert.match(selector, /應付總額：TWD 6,000/);
    } else {
      assert.match(selector, /新學員 TWD 10,000／已購課學員 TWD 8,000/);
      const match = selector.match(/應付總額：TWD ([\d,]+)/);
      fixture.serverAmount = Number(match[1].replaceAll(",", "")) - 2000;
    }
    await page.type('input[placeholder="例：王小明"]', "Legacy Buyer");
    await page.type('input[placeholder="例：you@email.com"]', "legacy@example.test");
    await page.select('select[required]:not([aria-label])', "+886");
    await page.type('input[placeholder="例：912345678"]', "912345678");
    await page.type('input[placeholder="至少 6 個字元"]', "legacy-password");
    await page.evaluate(() => [...document.querySelectorAll("form label")].find(el => el.textContent.includes("我已閱讀並同意")).querySelector("input").click());
    await page.click('button[type="submit"]');
    await page.waitForFunction(() => [...document.querySelectorAll("button p")].some(el => el.textContent === "信用卡一次付清"));
    assert.match(await page.$eval('[data-testid="legacy-payment-payable-total"]', el => el.textContent), inclusive ? /已含於方案.*6,000/ : /應付總額（TWD）/);
    await clickGateway(page, inclusive ? "綠界信用卡分 3 期" : "信用卡一次付清");
    if (!inclusive) {
      await page.waitForSelector('[data-testid="cohort-requote"]');
      assert.equal(fixture.dispatch, undefined);
      await page.waitForFunction(() => ![...document.querySelectorAll("button p")].some(el => el.textContent === "信用卡一次付清"));
      await page.click('[data-testid="cohort-requote"] button');
    }
    await page.waitForFunction(() => location.pathname === "/fixture-gateway");
    assert.equal(fixture.cohort.planCode, "seminar");
    assert.equal(fixture.cohort.mode, "bundle");
    assert.equal(fixture.dispatch.method, inclusive ? "POST" : "GET");
    await page.close();
  }
  {
    const fixture = { cohortFixture: true, productSlug: "vibecoding", plans: [{ ...plans[0], code: "seminar", allowPhysicalAddon: false }] };
    const page = await browser.newPage(); await attachFixtures(page, fixture);
    await page.goto(`${origin}/checkout`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector('[data-testid="physical-addon-disabled"]');
    assert.equal(await page.$('select[aria-label="上課梯次"]'), null);
    assert.equal(fixture.cohort, undefined); await page.close();
  }
  {
    // A successful newer catalogue without a seminar row does not remove the
    // backend-supported legacy seminar add-on path.
    const fixture = { cohortFixture: true, productSlug: "vibecoding" };
    const page = await browser.newPage(); await attachFixtures(page, fixture);
    await page.goto(`${origin}/checkout`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector('select[aria-label="上課梯次"]');
    await page.select('select[aria-label="上課梯次"]', "501");
    assert.match(await page.$eval('[data-testid="cohort-selector"]', el => el.textContent), /新學員 TWD 10,000／已購課學員 TWD 8,000/);
    assert.equal(await page.$('[data-testid="physical-addon-disabled"]'), null);
    await page.close();
  }

  // Existing learners send no plan and dispatch all five gateways, including
  // both installment variants, through the same redirect/form boundary.
  for (const method of ["stripe", "airwallex", "newebpay", "ecpay:3", "ecpay:6", "pay4u"]) {
    const page = await browser.newPage();
    await attachFixtures(page, captured);
    await page.goto(`${origin}/physical-class?courseSlug=fixture-course&cohortId=501`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector('input[type="tel"]');
    await page.waitForFunction(() => document.querySelector('select[aria-label="上課梯次"]')?.value === "501");
    await page.type('input[type="tel"]', "+886912345678");
    await page.select('select:not([aria-label])', method);
    await page.click('input[type="checkbox"]');
    await page.click('button[type="submit"], form > button');
    await page.waitForFunction(() => location.pathname === "/fixture-gateway");
    assert.equal(captured.cohort.mode, "existing");
    assert.equal(captured.cohort.gateway, method.split(":")[0]);
    assert.equal("planCode" in captured.cohort, false);
    assert.equal("password" in captured.cohort, false);
    assert.equal(captured.cohort.installment, method.includes(":") ? Number(method.split(":")[1]) : undefined);
    assert.equal(captured.dispatch.method, ["newebpay", "ecpay"].includes(method.split(":")[0]) ? "POST" : "GET");
    if (captured.dispatch.method === "POST") assert.match(captured.dispatch.body, /TradeInfo=fixture-only/);
    await page.close();
  }
  captured.cohortFixture = false;

  // The existing TWD 5,000 installment minimum is also enforced for physical-only orders.
  captured.cohortFixture = true;
  captured.cohortPrice = 800;
   captured.alumniPrice = 800;
  captured.cohort = undefined;
  const belowMinimumPage = await browser.newPage();
  await attachFixtures(belowMinimumPage, captured);
  await belowMinimumPage.goto(`${origin}/physical-class?courseSlug=fixture-course&cohortId=501`, { waitUntil: "domcontentloaded" });
  await belowMinimumPage.waitForSelector('input[type="tel"]');
  await belowMinimumPage.waitForFunction(() => document.querySelector('select[aria-label="上課梯次"]')?.value === "501");
  await belowMinimumPage.type('input[type="tel"]', "+886912345678");
  await belowMinimumPage.select('select:not([aria-label])', "ecpay:3");
  await belowMinimumPage.click('input[type="checkbox"]');
  await belowMinimumPage.click("form > button");
  await belowMinimumPage.waitForFunction(() => document.body.textContent.includes("最低金額為 TWD 5,000"));
  assert.equal(captured.cohort, undefined);
  await belowMinimumPage.close();
  captured.cohortFixture = false;
  delete captured.cohortPrice;
   delete captured.alumniPrice;

  // USD checkout stays separate; the optional physical route never changes its currency.
  const globalPage = await browser.newPage();
  await attachFixtures(globalPage, captured);
  await globalPage.goto(`${origin}/global/checkout?lang=en`, { waitUntil: "domcontentloaded" });
  await globalPage.waitForSelector('a[href="/physical-class?courseSlug=vibecoding"]');
  assert.match(await globalPage.$eval("body", b => b.textContent), /charged separately in TWD/);
  assert.match(await globalPage.$eval("body", b => b.textContent), /\$200/);
  assert.equal(await globalPage.$('[data-testid="cohort-selector"]'), null);
  await globalPage.close();

  captured.statusFixture = "poll";
  captured.statusAttempts = 0;
  const statusPage = await browser.newPage();
  await attachFixtures(statusPage, captured);
  await statusPage.goto(`${origin}/physical-class/status?registrationId=900&token=fixture-status-token&paid=true`, { waitUntil: "domcontentloaded" });
  await statusPage.waitForFunction(() => document.body.textContent.includes("等待金流確認"));
  assert.equal(await statusPage.evaluate(() => new URLSearchParams(location.search).has("token")), false);
  assert.equal(captured.statusToken, "fixture-status-token");
  await statusPage.waitForFunction(() => document.body.textContent.includes("付款已確認，報名成功"), { timeout: 8000 });
  await statusPage.close();

  captured.statusFixture = "review";
  const reviewPage = await browser.newPage();
  await attachFixtures(reviewPage, captured);
  await reviewPage.goto(`${origin}/physical-class/status?registrationId=900&paid=true`, { waitUntil: "domcontentloaded" });
  await reviewPage.waitForFunction(() => document.body.textContent.includes("付款／座位待人工確認"));
  assert.equal(await reviewPage.evaluate(() => document.body.textContent.includes("付款已確認，報名成功")), false);
  await reviewPage.close();

  captured.statusFixture = "held";
  const resumePage = await browser.newPage();
  await attachFixtures(resumePage, captured);
  await resumePage.goto(`${origin}/physical-class?registrationId=900&cohortId=501`, { waitUntil: "domcontentloaded" });
  await resumePage.waitForFunction(() => document.body.textContent.includes("繼續原訂單付款"));
  await resumePage.evaluate(() => [...document.querySelectorAll("button")].find(b => b.textContent === "繼續原訂單付款").click());
  await resumePage.waitForFunction(() => location.pathname === "/fixture-gateway");
  await resumePage.close();

  // An explicitly supplied plan not included in the active catalogue is an
  // error, never a fallback selection.
  const invalidPage = await openCheckout(browser, origin, captured, "?plan=retired", false);
  await invalidPage.waitForFunction(
    () => document.body.textContent?.includes("方案無效、已下架或不屬於此產品"),
  );
  assert.equal(await invalidPage.$('[data-testid^="course-plan-"]'), null);
  await invalidPage.close();

  // Commerce success is derived exclusively from the authenticated,
  // server-verified status endpoint. The pending response must be polled to a
  // paid response using the exact opaque session ID from the redirect.
  const commercePage = await browser.newPage();
  await attachFixtures(commercePage, captured);
  await commercePage.goto(`${origin}/checkout/success?commerce_session_id=cs_pending`, { waitUntil: "domcontentloaded" });
  await commercePage.waitForFunction(
    () => document.body.textContent?.includes("課程與加購付款成功！"),
    { timeout: 8000 },
  );
  assert.deepEqual(captured.commerceSessions.filter((id) => id === "cs_pending"), ["cs_pending", "cs_pending"]);
  await commercePage.close();

  // A server failure response is never presented as a completed purchase.
  const failedCommercePage = await browser.newPage();
  await attachFixtures(failedCommercePage, captured);
  await failedCommercePage.goto(`${origin}/checkout/success?commerce_session_id=cs_failed`, { waitUntil: "domcontentloaded" });
  await failedCommercePage.waitForFunction(
    () => document.body.textContent?.includes("付款未完成"),
  );
  assert.equal(captured.commerceSessions.at(-1), "cs_failed");
  assert.equal((await failedCommercePage.$eval("body", (body) => body.textContent || "")).includes("課程與加購付款成功！"), false);
  await failedCommercePage.close();

  console.log("course checkout browser fixtures passed");
  }
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}