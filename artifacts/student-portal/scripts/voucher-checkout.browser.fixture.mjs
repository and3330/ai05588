// Mocked browser fixture: generic product checkout for 選課券 plans (seminar-landing /course/:slug/checkout).
// Every /api/* request is intercepted; no backend, DB or payment provider is reached.
// Run: node scripts/voucher-checkout.browser.fixture.mjs  (site served at 127.0.0.1:80)
import assert from "node:assert/strict";
import puppeteer from "puppeteer";

const siteUrl = (process.env.SEMINAR_E2E_URL || "http://127.0.0.1:80").replace(/\/+$/, "");
const browser = await puppeteer.launch({ headless: true, executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || "/repl/tools/bin/chromium", args: ["--no-sandbox"] });

const plan = (o) => ({ productId: 50, description: null, originalPrice: null, badge: null, features: [], allowedServiceIds: [], allowPhysicalAddon: false, grantsCourseCodes: ["fixture-course"], ...o });
const PRODUCT = { product: { id: 50, slug: "fixture-course", title: "Fixture 課程", currency: "TWD" }, plans: [
  plan({ id: 501, code: "fx-voucher", title: "線上＋實體選課券", price: 12000, includesPhysicalClass: true, seatDeliveryMode: "physical" }),
  plan({ id: 502, code: "fx-online", title: "純線上", price: 6000, includesPhysicalClass: false, seatDeliveryMode: null }),
] };

async function run(planCode, { gateway, partner, partnerSecond } = {}) {
  const calls = []; const errors = [];
  let validateCount = 0;
  const pg = await browser.newPage();
  await pg.setViewport({ width: 1280, height: 1000 });
  await pg.setRequestInterception(true);
  pg.on("pageerror", (e) => errors.push(e.message));
  pg.on("request", (req) => {
    const u = new URL(req.url());
    const json = (v, status = 200) => req.respond({ status, contentType: "application/json", body: JSON.stringify(v) });
    if (u.pathname === "/__paid") return req.respond({ status: 200, contentType: "text/html", body: "<h1 id=paid>paid</h1>" });
    if (!u.pathname.startsWith("/api/")) return req.continue();
    const body = req.postData() ? JSON.parse(req.postData()) : undefined;
    calls.push({ path: u.pathname, method: req.method(), body });
    if (u.pathname === "/api/products/fixture-course") return json(PRODUCT);
    if (u.pathname === "/api/airwallex/status") return json({ available: true });
    if (u.pathname === "/api/services") return json({ services: [] });
    if (u.pathname.startsWith("/api/partner/validate/")) {
      validateCount++;
      const r = validateCount === 1 ? partner : (partnerSecond ?? partner);
      return json(r ? { valid: true, code: "PARTNER1", discountAmount: 12000 - r, finalPrice: r, partnerName: "夥伴" } : { valid: false, message: "無效" });
    }
    if (u.pathname === "/api/course-bundles/checkout") {
      const p = PRODUCT.plans.find((x) => x.code === body.items[0].planCode);
      const amount = body.partnerCode ? partner : p.price;
      return json({ amountTwd: amount, bundleId: "bdl_fx", statusToken: "tok", checkout: { type: "redirect", url: "/__paid" } });
    }
    if (u.pathname === "/api/stripe/landing-checkout") return json({ url: "/__paid" });
    return json(req.method() === "GET" ? {} : { message: "unexpected" }, req.method() === "GET" ? 200 : 404);
  });
  await pg.goto(`${siteUrl}/course/fixture-course/checkout?plan=${planCode}`, { waitUntil: "networkidle0" });
  await pg.type('input[placeholder="例：王小明"]', "林育萱");
  await pg.type('input[type="email"]', "yuhsuan@example.tw");
  await pg.select("select", await pg.$eval("select option:not([disabled])", (o) => o.value));
  await pg.type('input[type="tel"]', "912345678");
  await pg.type('input[placeholder="至少 6 個字元"]', "secret99");
  await pg.click('[data-testid="checkout-terms-agreement"]');
  await pg.click('[data-testid="checkout-contract-agreement"]');
  if (partner) {
    await pg.click('[data-testid="partner-code-toggle"]');
    await pg.type('[data-testid="partner-code-input"]', "partner1");
    await pg.click('[data-testid="partner-code-apply"]');
    await pg.waitForFunction(() => document.body.innerText.includes("已套用折扣碼"));
  }
  await pg.click('button[type="submit"]');
  await pg.waitForSelector('[data-testid="addon-skip"]');
  await pg.click('[data-testid="addon-skip"]');
  const btn = { stripe: "plain-stripe-pay", airwallex: "pay-airwallex", newebpay: "pay-newebpay", "ecpay-3": "pay-ecpay-3", "ecpay-6": "pay-ecpay-6", pay4u: "pay-pay4u" }[gateway];
  if (gateway === "stripe") { await pg.waitForSelector('[data-testid="toggle-overseas"]'); await pg.click('[data-testid="toggle-overseas"]'); }
  await pg.waitForSelector(`[data-testid="${btn}"]`);
  return { pg, calls, errors, btn };
}

const results = [];
const GW = { stripe: "stripe", airwallex: "airwallex", newebpay: "newebpay", "ecpay-3": "ecpay", "ecpay-6": "ecpay", pay4u: "pay4u" };
try {
  // 1. Voucher plan: no date picker, every gateway -> /course-bundles/checkout without cohortId.
  for (const gateway of Object.keys(GW)) {
    const { pg, calls, errors, btn } = await run("fx-voucher", { gateway });
    assert.ok(await pg.$('[data-testid="text-seat-voucher-plan"]'), "voucher note shown");
    assert.equal(calls.some((c) => c.path === "/api/cohorts"), false, "no cohort list fetched for voucher plan");
    await Promise.all([pg.waitForNavigation({ waitUntil: "domcontentloaded" }), pg.click(`[data-testid="${btn}"]`)]);
    const pays = calls.filter((c) => c.method === "POST");
    assert.equal(pays.length, 1, `${gateway}: exactly one payment POST, got ${pays.map((c) => c.path)}`);
    assert.equal(pays[0].path, "/api/course-bundles/checkout");
    assert.deepEqual(pays[0].body.items, [{ planCode: "fx-voucher", addonIds: [] }]);
    assert.equal("cohortId" in pays[0].body.items[0], false);
    assert.equal(pays[0].body.gateway, GW[gateway]);
    if (gateway.startsWith("ecpay")) assert.equal(pays[0].body.installment, Number(gateway.split("-")[1]));
    assert.equal(pays[0].body.partnerCode, undefined);
    assert.equal(new URL(pg.url()).pathname, "/__paid");
    assert.deepEqual(errors, []);
    results.push(`voucher ${gateway}: PASS`);
    await pg.close();
  }

  // 2. Partner code revalidated at pay time and sent to bundle checkout.
  {
    const { pg, calls } = await run("fx-voucher", { gateway: "newebpay", partner: 10800 });
    await Promise.all([pg.waitForNavigation({ waitUntil: "domcontentloaded" }), pg.click('[data-testid="pay-newebpay"]')]);
    const v = calls.filter((c) => c.path.startsWith("/api/partner/validate/"));
    assert.ok(v.length >= 2, "partner code revalidated before order");
    const post = calls.find((c) => c.path === "/api/course-bundles/checkout");
    assert.equal(post.body.partnerCode, "PARTNER1");
    results.push("voucher partner code revalidated + sent: PASS");
    await pg.close();
  }
  // 3. Partner discount changed between apply and pay -> no order created.
  {
    const { pg, calls } = await run("fx-voucher", { gateway: "newebpay", partner: 10800, partnerSecond: 11500 });
    await pg.click('[data-testid="pay-newebpay"]');
    await pg.waitForFunction(() => document.body.innerText.includes("合作碼折扣已更新"));
    assert.equal(calls.some((c) => c.path === "/api/course-bundles/checkout"), false, "no order on stale discount");
    results.push("voucher stale partner discount blocks order: PASS");
    await pg.close();
  }
  // 4. Ordinary plan unchanged: Stripe landing checkout, no bundle call.
  {
    const { pg, calls } = await run("fx-online", { gateway: "stripe" });
    assert.equal(await pg.$('[data-testid="text-seat-voucher-plan"]'), null);
    await pg.click('[data-testid="plain-stripe-pay"]');
    await pg.waitForFunction(() => true);
    await new Promise((r) => setTimeout(r, 800));
    assert.ok(calls.some((c) => c.path === "/api/stripe/landing-checkout"), "ordinary plan uses existing path");
    assert.equal(calls.some((c) => c.path === "/api/course-bundles/checkout"), false);
    results.push("ordinary plan stripe path preserved: PASS");
    await pg.close();
  }
  console.log(results.join("\n"));
  console.log(`Voucher checkout fixture passed (${results.length} checks).`);
} finally {
  await browser.close();
}
