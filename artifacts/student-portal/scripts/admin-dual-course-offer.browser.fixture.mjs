// Use the already-running portal. All API calls are intercepted; no real API/DB writes.
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer";

const baseUrl = (process.env.STUDENT_PORTAL_E2E_URL || "http://127.0.0.1:80/student-portal").replace(/\/+$/, "");
const executablePath = process.env.PUPPETEER_EXECUTABLE_PATH || "/repl/tools/bin/chromium";
const screenshotDir = fileURLToPath(new URL("../../../screenshots/admin-dual-course-offer/", import.meta.url));
mkdirSync(screenshotDir, { recursive: true });
let stored = { enabled: false, discountTwd: 347 };
let failLoad = false;
let failSave = false;
let pendingLoad;
let pendingSave;
let delayLoad = false;
let delaySave = false;
const calls = [];
const unexpectedApiCalls = [];
const pageErrors = [];
const json = (request, data, status = 200) => request.respond({ status, contentType: "application/json", body: JSON.stringify(data) });
async function intercept(request) {
  const url = new URL(request.url());
  if (!url.pathname.startsWith("/api/")) {
    // Keep app assets local too; no analytics or external service calls.
    return url.origin === new URL(baseUrl).origin ? request.continue() : request.abort();
  }
  const path = url.pathname;
  const method = request.method();
  const body = request.postData() ? JSON.parse(request.postData()) : undefined;
  calls.push({ path, method, body });
  if (path === "/api/auth/me") return json(request, { id: 1, name: "Fixture Admin", email: "admin@example.test", role: "admin", credits: 0, courseTier: "full" });
  if (path === "/api/courses" || path === "/api/announcements" || path === "/api/admin/courses" || path === "/api/admin/products") return json(request, []);
  if (path === "/api/tax-lookup/availability") return json(request, { available: false });
  if (path === "/api/admin/services") return json(request, { services: [] });
  if (path === "/api/admin/service-purchases") return json(request, { purchases: [] });
  if (path === "/api/admin/email-templates") return json(request, { templates: [] });
  if (path === "/api/admin/dual-course-offer") {
    if (method === "GET") {
      if (delayLoad) await new Promise((resolve) => { pendingLoad = resolve; });
      return failLoad ? json(request, { message: "Fixture load error" }, 503) : json(request, stored);
    }
    if (method === "PUT") {
      if (delaySave) await new Promise((resolve) => { pendingSave = resolve; });
      if (failSave) return json(request, { message: "Fixture save error" }, 400);
      assert.equal(typeof body.enabled, "boolean");
      assert.ok(Number.isSafeInteger(body.discountTwd) && body.discountTwd >= 0);
      stored = body;
      return json(request, stored);
    }
  }
  unexpectedApiCalls.push(`${method} ${path}`);
  return json(request, { message: `Unexpected fixture endpoint ${method} ${path}` }, 404);
}

const input = '[data-testid="input-dual-course-offer-discount"]';
const checkbox = '[data-testid="checkbox-dual-course-offer-enabled"]';
const saveButton = '[data-testid="button-save-dual-course-offer"]';
const error = '[data-testid="dual-course-offer-error"]';
const saved = '[data-testid="dual-course-offer-saved"]';
const writes = () => calls.filter((call) => call.method !== "GET");
const browser = await puppeteer.launch({ executablePath, headless: true, args: ["--no-sandbox"] });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1366, height: 1000 });
  await page.setRequestInterception(true);
  page.on("request", (request) => {
    void intercept(request).catch((err) => { pageErrors.push(err.message); void request.abort().catch(() => {}); });
  });
  page.on("pageerror", (err) => pageErrors.push(err.message));
  async function setDiscount(value) {
    await page.$eval(input, (element, next) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(element, next);
      element.dispatchEvent(new Event("input", { bubbles: true }));
    }, value);
  }
  async function checkValue(value, enabled) {
    await page.waitForFunction((selector, expected) => document.querySelector(selector)?.value === expected, {}, input, String(value));
    assert.equal(await page.$eval(checkbox, (element) => element.checked), enabled);
  }
  delayLoad = true;
  await page.goto(`${baseUrl}/admin/products`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-testid="dual-course-offer-loading"]');
  assert.equal(await page.$(saveButton), null, "cannot save before persisted offer loads");
  assert.equal(await page.$(input), null, "no hardcoded discount is shown before GET");
  while (!pendingLoad) await new Promise((resolve) => setTimeout(resolve, 20));
  delayLoad = false;
  pendingLoad();
  await checkValue(347, false);
  assert.match(await page.$eval("#dual-course-offer-help", (element) => element.textContent), /vibecoding.*ai-video/);
  assert.match(await page.$eval("#dual-course-offer-help", (element) => element.textContent), /只折抵一次.*不可與合作夥伴優惠碼疊加/);
  assert.match(await page.$eval("#dual-course-offer-help", (element) => element.textContent), /各自方案管理/);

  await page.click(checkbox);
  await setDiscount("619");
  delaySave = true;
  await page.click(saveButton);
  await page.waitForFunction((selector) => document.querySelector(selector)?.disabled, {}, saveButton);
  assert.equal(await page.$eval(input, (element) => element.disabled), true);
  assert.equal(await page.$eval(checkbox, (element) => element.disabled), true);
  assert.match(await page.$eval(saveButton, (element) => element.textContent), /儲存中/);
  while (!pendingSave) await new Promise((resolve) => setTimeout(resolve, 20));
  delaySave = false;
  pendingSave();
  await page.waitForSelector(saved);
  assert.deepEqual(writes().at(-1).body, { enabled: true, discountTwd: 619 });
  await page.reload({ waitUntil: "domcontentloaded" });
  await checkValue(619, true);

  for (const value of ["", "-1", "2.5", "9007199254740992"]) {
    const before = writes().length;
    await setDiscount(value);
    await page.click(saveButton);
    await page.waitForSelector(error);
    assert.match(await page.$eval(error, (element) => element.textContent), /0 以上的 TWD 整數/);
    assert.equal(writes().length, before, "invalid input never reaches even the mocked API");
  }
  await setDiscount("0");
  await page.click(checkbox);
  await page.click(saveButton);
  await page.waitForSelector(saved);
  assert.deepEqual(writes().at(-1).body, { enabled: false, discountTwd: 0 });
  await page.reload({ waitUntil: "domcontentloaded" });
  await checkValue(0, false);

  failSave = true;
  await setDiscount("723");
  await page.click(saveButton);
  await page.waitForSelector(error);
  assert.equal(await page.$eval(error, (element) => element.textContent), "Fixture save error");
  assert.equal(await page.$(saved), null);
  await checkValue(723, false);
  assert.equal(await page.$eval(saveButton, (element) => element.disabled), false);
  failSave = false;
  await page.click(saveButton);
  await page.waitForSelector(saved);
  await page.screenshot({ path: `${screenshotDir}desktop-saved.jpg`, type: "jpeg", quality: 85 });

  failLoad = true;
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector(error);
  assert.equal(await page.$eval(error, (element) => element.textContent), "Fixture load error");
  assert.equal(await page.$(input), null);
  assert.equal(await page.$(saveButton), null);
  failLoad = false;
  await page.click('[data-testid="button-retry-dual-course-offer"]');
  await checkValue(723, false);
  await page.setViewport({ width: 390, height: 844 });
  await page.$eval('[data-testid="dual-course-offer-section"]', (element) => element.scrollIntoView({ block: "start" }));
  await page.evaluate(() => window.scrollBy(0, -80));
  await page.screenshot({ path: `${screenshotDir}mobile-loaded.jpg`, type: "jpeg", quality: 85 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "no mobile horizontal overflow");
  assert.ok(writes().every((call) => call.path === "/api/admin/dual-course-offer" && call.method === "PUT"), "never mutate products or plans");
  assert.deepEqual(unexpectedApiCalls, []);
  assert.deepEqual(pageErrors, []);
  console.log("Dual-course offer mock browser fixture passed: loading, save/reload, true/false, zero, integer validation, API errors/retry, mobile. All API requests mocked.");
} finally {
  await browser.close();
}