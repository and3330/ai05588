import assert from "node:assert/strict";
import puppeteer from "puppeteer";

const baseUrl = process.env.STUDENT_PORTAL_E2E_URL || "http://127.0.0.1:80/student-portal";
const executablePath = process.env.PUPPETEER_EXECUTABLE_PATH || "/repl/tools/bin/chromium";
const calls = [];
let mode = "student";
const commerceChecks = new Map();
let services = [{
  id: 101, slug: "site-review", name: "網站健檢", description: "真實 API 夾具服務",
  price: 120000, currency: "TWD", active: true,
  createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
}];

const json = (request, value, status = 200) => request.respond({
  status,
  contentType: "application/json",
  body: JSON.stringify(value),
});

function user() {
  return mode === "admin"
    ? { id: 1, name: "Fixture Admin", email: "admin@example.test", role: "admin", credits: 900, courseTier: "full" }
    : { id: 2, name: "Fixture Student", email: "student@example.test", role: "student", credits: 100, courseTier: "full" };
}

async function intercept(request) {
  const url = new URL(request.url());
  if (!url.pathname.startsWith("/api/")) return request.continue();
  const body = request.postData() ? JSON.parse(request.postData()) : undefined;
  calls.push({ method: request.method(), path: url.pathname, query: url.search, body });

  if (url.pathname === "/api/auth/me") return json(request, user());
  if (url.pathname === "/api/courses") return json(request, [{ slug: "fixture-course", enrolled: true }]);
  if (url.pathname === "/api/tax-lookup/availability") return json(request, { available: false });
  if (url.pathname === "/api/consultation/status") return json(request, { hasUsedFree: false, freeEligible: true, freeRequiredLesson: 14, bookings: [] });
  if (url.pathname === "/api/airwallex/status") return json(request, { available: false });
  if (url.pathname === "/api/services" && request.method() === "GET") return json(request, { services: services.filter((service) => service.active) });
  if (url.pathname === "/api/my-services") {
    const paid = commerceChecks.get("cs_fixture_paid") >= 2;
    return json(request, {
      purchases: paid ? [{
        id: 501, serviceId: 101, serviceName: "網站健檢", status: "paid",
        purchasedAt: "2026-01-03T00:00:00.000Z", orderId: 789,
      }] : [],
    });
  }
  if (url.pathname === "/api/commerce/checkout-status") {
    const sessionId = url.searchParams.get("session_id");
    const checks = (commerceChecks.get(sessionId) || 0) + 1;
    commerceChecks.set(sessionId, checks);
    if (sessionId === "cs_fixture_paid") {
      return json(request, {
        orderId: 789, status: checks === 1 ? "pending" : "paid",
        paymentProvider: "stripe", paymentStatus: checks === 1 ? "unpaid" : "paid",
      });
    }
    if (sessionId === "cs_fixture_failed") {
      return json(request, { orderId: 790, status: "failed", paymentProvider: "stripe", paymentStatus: "unpaid" });
    }
    return json(request, { message: "找不到付款工作階段" }, 404);
  }
  if (url.pathname === "/api/admin/products") {
    return json(request, [{
      id: 10, slug: "fixture-course", title: "Fixture Course", subtitle: null, brandColor: "violet",
      targetCount: 1, baseCount: 0, deadline: "2099-12-31T00:00:00.000Z", originalPrice: 1200,
      currency: "TWD", isActive: true, realCount: 0, currentCount: 0,
      plans: [{
        id: 11, productId: 10, code: "fixture-plan", title: "Fixture Plan", description: null,
        price: 1200, originalPrice: null, badge: null, features: [], grantsCourseCodes: [],
        welcomeEmailTemplateCode: null, sortOrder: 1, isActive: true, paidCount: 0,
        courseAccessLevels: [], allowedServiceIds: [101],
      }],
    }]);
  }
  if (url.pathname === "/api/admin/dual-course-offer" && request.method() === "GET") return json(request, { enabled: false, discountTwd: 0 });
  if (url.pathname === "/api/admin/services" && request.method() === "GET") return json(request, { services });
  if (url.pathname === "/api/admin/service-purchases") return json(request, { purchases: [] });
  if (url.pathname === "/api/admin/email-templates") return json(request, { templates: [] });
  if (url.pathname === "/api/admin/courses") return json(request, []);
  if (url.pathname === "/api/admin/services/101" && request.method() === "PATCH") {
    services = services.map((service) => service.id === 101 ? { ...service, ...body, active: body.active ?? service.active } : service);
    return json(request, services[0]);
  }
  if (url.pathname === "/api/admin/services" && request.method() === "POST") {
    const created = { id: 102, ...body, createdAt: "2026-01-02T00:00:00.000Z", updatedAt: "2026-01-02T00:00:00.000Z" };
    services = [...services, created];
    return json(request, created, 201);
  }
  if (url.pathname === "/api/admin/services/101" && request.method() === "PATCH") {
    services = services.map((service) => service.id === 101 ? { ...service, ...body } : service);
    return json(request, services.find((service) => service.id === 101));
  }
  if (url.pathname === "/api/admin/plans/11" && request.method() === "PUT") return json(request, { id: 11 });
  if (url.pathname === "/api/admin/plans/11/services" && request.method() === "PUT") return json(request, { planId: 11, allowedServiceIds: body.allowedServiceIds });
  return json(request, { message: `Unexpected fixture endpoint ${request.method()} ${url.pathname}` }, 404);
}

async function waitForTestId(page, id) {
  await page.waitForSelector(`[data-testid="${id}"]`, { timeout: 10_000 });
}

const browser = await puppeteer.launch({ executablePath, headless: true, args: ["--no-sandbox"] });
try {
  const page = await browser.newPage();
  await page.setRequestInterception(true);
  page.on("request", (request) => { void intercept(request); });

  await page.goto(`${baseUrl}/consultation`, { waitUntil: "domcontentloaded" });
  await waitForTestId(page, "tab-consultation-services");
  await page.click('[data-testid="tab-service-addons"]');
  await page.waitForFunction(() => document.body.textContent?.includes("加購服務"));
  await page.waitForFunction(() => document.body.textContent?.includes("積分充值"));
  await page.click('[data-testid="tab-my-bookings"]');
  await page.waitForFunction(() => document.body.textContent?.includes("目前還沒有預約"));

  await page.goto(`${baseUrl}/services?commerce_session_id=cs_fixture_paid`, { waitUntil: "domcontentloaded" });
  await waitForTestId(page, "commerce-checkout-status");
  await page.waitForFunction(() => document.body.textContent?.includes("正在向付款系統確認信用卡付款"));
  await page.waitForFunction(() => document.body.textContent?.includes("付款已確認"), { timeout: 8_000 });
  await waitForTestId(page, "service-purchase-501");

  await page.goto(`${baseUrl}/services?commerce_session_id=cs_fixture_failed`, { waitUntil: "domcontentloaded" });
  await waitForTestId(page, "commerce-checkout-status");
  await page.waitForFunction(() => document.body.textContent?.includes("付款未完成"));
  const failedReturnClaimsPaid = await page.evaluate(() => document.body.textContent?.includes("付款已確認"));
  assert.equal(failedReturnClaimsPaid, false, "failed checkout return must never render a paid confirmation");

  mode = "admin";
  const admin = await browser.newPage();
  await admin.setRequestInterception(true);
  admin.on("request", (request) => { void intercept(request); });
  await admin.goto(`${baseUrl}/admin/products`, { waitUntil: "domcontentloaded" });
  await waitForTestId(admin, "button-toggle-service-active-101");
  await admin.click('[data-testid="button-toggle-service-active-101"]');
  await admin.waitForFunction(() => document.body.textContent?.includes("已停用"));
  await admin.click('[data-testid="button-toggle-service-active-101"]');
  await admin.waitForFunction(() => [...document.querySelectorAll('[data-testid="button-toggle-service-active-101"]')].some((button) => button.textContent?.includes("停用")));

  await admin.click('[data-testid="button-create-service"]');
  await waitForTestId(admin, "input-service-price");
  await admin.type('[data-testid="input-service-slug"]', "new-service");
  await admin.type('[data-testid="input-service-name"]', "新服務");
  await admin.click('[data-testid="input-service-price"]', { clickCount: 3 });
  await admin.type('[data-testid="input-service-price"]', "1200");
  await admin.click('[data-testid="button-save-service"]');
  await admin.waitForFunction(() => document.body.textContent?.includes("新服務"));

  const createCall = calls.find((call) => call.method === "POST" && call.path === "/api/admin/services");
  assert.equal(createCall?.body.price, 120000, "admin service price must convert major TWD to minor units");

  await admin.click('[data-testid="button-edit-service-101"]');
  await waitForTestId(admin, "input-service-price");
  const editValue = await admin.$eval('[data-testid="input-service-price"]', (input) => input.value);
  assert.equal(editValue, "1200", "admin edit form must convert minor units back to a human amount");
  await admin.click('[data-testid="input-service-price"]', { clickCount: 3 });
  await admin.type('[data-testid="input-service-price"]', "1250");
  await admin.click('[data-testid="button-save-service"]');
  const editCall = calls.find((call) => call.method === "PATCH" && call.path === "/api/admin/services/101" && call.body?.price === 125000);
  assert.ok(editCall, "admin service edit must send a converted minor-unit price");

  await admin.click('[data-testid="button-edit-plan-11"]');
  await waitForTestId(admin, "checkbox-plan-service-101");
  await admin.click('[data-testid="checkbox-plan-service-101"]');
  await admin.click('[data-testid="button-save-plan"]');
  await new Promise((resolve) => setTimeout(resolve, 500));
  const mappingCall = calls.find((call) => call.method === "PUT" && call.path === "/api/admin/plans/11/services");
  assert.deepEqual(mappingCall?.body, { allowedServiceIds: [] }, "clearing a plan mapping must explicitly send []");

  console.log("Browser fixture passed: three consultation tabs, embedded top-up UI, checkout-status pending/paid reconciliation and failed-return safety, admin activate/create/edit, human-price conversion, and explicit empty plan mapping.");
} finally {
  await browser.close();
}