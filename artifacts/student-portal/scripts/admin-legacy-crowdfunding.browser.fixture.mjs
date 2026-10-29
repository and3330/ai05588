// Run against an already-running portal: node scripts/admin-legacy-crowdfunding.browser.fixture.mjs
// Every /api/* request is intercepted; no backend, DB or real-data writes.
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer";

const baseUrl = (process.env.STUDENT_PORTAL_E2E_URL || "http://127.0.0.1:80/student-portal").replace(/\/+$/, "");
const executablePath = process.env.PUPPETEER_EXECUTABLE_PATH || "/repl/tools/bin/chromium";
const screenshotDir = fileURLToPath(new URL("../../../screenshots/admin-legacy-crowdfunding/", import.meta.url));
mkdirSync(screenshotDir, { recursive: true });

const deps = (o = {}) => ({ purchaseCount: 0, orderCount: 0, bundleCount: 0, registrationCount: 0, seatCount: 0, entitlementCount: 0, pendingCount: 0, legacyUnsnapshottedCount: 0, hasReferences: false, rightsLocked: false, ...o });
const basePlan = { productId: 10, description: null, originalPrice: null, badge: null, features: [], welcomeEmailTemplateCode: null, sortOrder: 1, includesPhysicalClass: false, allowPhysicalAddon: true, allowedServiceIds: [] };
const products = [{
  id: 10, slug: "fixture-course", title: "Fixture Course", subtitle: null, brandColor: "violet", targetCount: 1, baseCount: 0,
  deadline: "2099-12-31T00:00:00.000Z", originalPrice: 1000, currency: "TWD", isActive: true, realCount: 3, currentCount: 3,
  plans: [
    { ...basePlan, id: 101, code: "locked-plan", title: "Locked Plan", price: 1990, grantsCourseCodes: ["ai-video"], isActive: true, paidCount: 3, dependencies: deps({ orderCount: 3, purchaseCount: 3, entitlementCount: 2, legacyUnsnapshottedCount: 1, hasReferences: true, rightsLocked: true }) },
    { ...basePlan, id: 102, code: "free-plan", title: "Free Plan", price: 500, grantsCourseCodes: [], isActive: false, paidCount: 0, dependencies: deps() },
  ],
}];

let mode = "ok";
const calls = [];
const unexpected = [];
const json = (req, data, status = 200) => req.respond({ status, contentType: "application/json", body: JSON.stringify(data) });
async function intercept(req) {
  const path = new URL(req.url()).pathname;
  if (!path.startsWith("/api/")) return req.continue();
  const method = req.method();
  const body = req.postData() ? JSON.parse(req.postData()) : undefined;
  calls.push({ path, method, body });
  if (path === "/api/auth/me") return json(req, { id: 1, name: "Fixture Admin", email: "admin@example.test", role: "admin", credits: 0, courseTier: "full" });
  if (path === "/api/courses" || path === "/api/announcements") return json(req, []);
  if (path === "/api/tax-lookup/availability") return json(req, { available: false });
  if (path === "/api/admin/crowdfunding") {
    if (mode === "error") return json(req, { message: "fixture failure" }, 500);
    if (mode === "empty") return json(req, []);
    return json(req, products);
  }
  if (path === "/api/admin/products") return json(req, products);
  if (path === "/api/admin/dual-course-offer") return json(req, { enabled: false, discountTwd: 0 });
  if (path === "/api/admin/services") return json(req, { services: [] });
  if (path === "/api/admin/service-purchases") return json(req, { purchases: [] });
  if (path === "/api/admin/email-templates") return json(req, { templates: [] });
  if (path === "/api/admin/courses") return json(req, [{ id: 1, slug: "ai-video", title: "AI Video" }]);
  if (path === "/api/admin/courses/1/access-levels") return json(req, []);
  if (path === "/api/admin/plans/101" && method === "PUT") return json(req, { message: "rights locked" }, 409);
  if (path === "/api/admin/plans/101" && method === "DELETE") return json(req, { deactivated: true });
  unexpected.push(`${method} ${path}`);
  return json(req, { message: "unexpected" }, 404);
}

const browser = await puppeteer.launch({ executablePath, headless: true, args: ["--no-sandbox"] });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1366, height: 900 });
  await page.setRequestInterception(true);
  page.on("request", (r) => { void intercept(r); });

  // Legacy page: read-only
  await page.goto(`${baseUrl}/admin/crowdfunding`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-testid="row-plan-101"]');
  const h1 = await page.$eval("h1", (el) => el.textContent);
  assert.match(h1, /舊版募資資料（唯讀）/);
  assert.match(await page.$eval('[data-testid="notice-legacy-scope"]', (el) => el.textContent), /不是/);
  assert.match(await page.$eval('[data-testid="text-price-101"]', (el) => el.textContent), /TWD 1,990/);
  assert.ok(await page.$('[data-testid="text-legacy-unsnapshotted-101"]'));
  assert.ok(await page.$('[data-testid="link-canonical-products"]'));
  assert.ok(await page.$('[data-testid="link-canonical-orders"]'));
  const buttons = await page.$$eval("main button", (els) => els.map((e) => e.getAttribute("data-testid")));
  assert.deepEqual(buttons.filter((b) => !["button-reload", "button-retry"].includes(b)), [], "no mutation buttons");
  await page.type('[data-testid="input-search"]', "zzz");
  await page.waitForSelector('[data-testid="state-no-results"]');
  await page.screenshot({ path: `${screenshotDir}desktop.jpg`, type: "jpeg", quality: 80 });

  await page.setViewport({ width: 390, height: 844 });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-testid="row-plan-101"]');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  assert.equal(overflow, false, "no horizontal overflow on mobile");
  await page.screenshot({ path: `${screenshotDir}mobile.jpg`, type: "jpeg", quality: 80 });

  mode = "error";
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-testid="state-error"]');
  mode = "empty";
  await page.click('[data-testid="button-retry"]');
  await page.waitForSelector('[data-testid="state-empty"]');
  const legacyWrites = calls.filter((c) => c.method !== "GET");
  assert.deepEqual(legacyWrites, [], "legacy page made no writes");

  // Products page: lock + archive
  mode = "ok";
  await page.setViewport({ width: 1366, height: 900 });
  await page.goto(`${baseUrl}/admin/products`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-testid="button-edit-plan-101"]');
  assert.ok(await page.$('[data-testid="link-legacy-crowdfunding-history"]'));
  assert.ok(await page.$('[data-testid="deps-plan-101"]'));
  assert.equal(await page.$('[data-testid="button-archive-plan-102"]'), null, "inactive plan not archivable; reactivate via toggle");
  assert.ok(await page.$('[data-testid="button-toggle-plan-active-102"]'));
  await page.click('[data-testid="button-edit-plan-101"]');
  await page.waitForSelector('[data-testid="notice-plan-rights-locked"]');
  for (const sel of ['[data-testid="input-plan-grants"]', '[data-testid="checkbox-plan-includes-physical-class"]', '[data-testid="checkbox-plan-allow-physical-addon"]']) {
    assert.equal(await page.$eval(sel, (el) => el.disabled), true, `${sel} locked`);
  }
  await page.click('[data-testid="button-save-plan"]');
  await page.waitForSelector('[data-testid="plan-save-error"]');
  assert.match(await page.$eval('[data-testid="plan-save-error"]', (el) => el.textContent), /rights locked/);
  const put = calls.filter((c) => c.method === "PUT" && c.path === "/api/admin/plans/101").at(-1);
  assert.deepEqual(put.body.grantsCourseCodes, ["ai-video"], "unchanged rights sent as-is");
  await page.keyboard.press("Escape");
  await page.waitForSelector('[role="dialog"]', { hidden: true });

  page.on("dialog", (d) => d.accept());
  await page.click('[data-testid="button-archive-plan-101"]');
  await page.waitForSelector('[data-testid="plan-action-notice"]');
  assert.match(await page.$eval('[data-testid="plan-action-notice"]', (el) => el.textContent), /已封存/);
  assert.ok(calls.some((c) => c.method === "DELETE" && c.path === "/api/admin/plans/101"));
  assert.deepEqual(unexpected, []);
  console.log("admin legacy crowdfunding fixture passed");
} finally {
  await browser.close();
}
