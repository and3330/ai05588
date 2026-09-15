import assert from "node:assert/strict";
import { createReadStream, existsSync, statSync } from "node:fs";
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
    const requestPath = new URL(req.url || "/", "http://127.0.0.1").pathname;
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
    if (url.pathname === "/api/products/fixture-course") {
      await request.respond({ contentType: "application/json", body: JSON.stringify({ product, campaign: product, plans }) });
      return;
    }
    if (url.pathname === "/api/services") {
      await request.respond({ contentType: "application/json", body: JSON.stringify(serviceFixture) });
      return;
    }
    if (url.pathname === "/api/airwallex/status") {
      await request.respond({ contentType: "application/json", body: JSON.stringify({ available: false }) });
      return;
    }
    if (url.pathname === "/api/partner/validate/FIXTURE") {
      await request.respond({ contentType: "application/json", body: JSON.stringify({
        valid: true, code: "FIXTURE", discountAmount: 100, finalPrice: 1200, partnerName: "Fixture Partner",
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
  await page.select("select", "+886");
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
  await page.goto(`${origin}/course/fixture-course/CHECKOUT${suffix}`, { waitUntil: "domcontentloaded" });
  if (waitForPlans) await page.waitForSelector('[data-testid="course-plan-11"]');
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
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}