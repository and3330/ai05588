// Run against an already-running portal: node scripts/admin-plan-physical-class.browser.fixture.mjs
// Every /api/* request is intercepted; no backend, DB or real-data writes.
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer";

const baseUrl = (process.env.STUDENT_PORTAL_E2E_URL || "http://127.0.0.1:80/student-portal").replace(/\/+$/, "");
const executablePath = process.env.PUPPETEER_EXECUTABLE_PATH || "/repl/tools/bin/chromium";
const screenshotDir = fileURLToPath(new URL("../../../screenshots/admin-plan-physical-class/", import.meta.url));
mkdirSync(screenshotDir, { recursive: true });
const calls = [];
const unexpectedApiCalls = [];
const plan = {
  id: 101, productId: 10, code: "legacy-plan", title: "Legacy Plan", description: null,
  price: 1000, originalPrice: null, badge: null, features: [], grantsCourseCodes: [],
  welcomeEmailTemplateCode: null, sortOrder: 1, isActive: true, paidCount: 0, allowedServiceIds: [],
};
const product = {
  id: 10, slug: "fixture-course", title: "Fixture Course", subtitle: null, brandColor: "violet",
  targetCount: 1, baseCount: 0, deadline: "2099-12-31T00:00:00.000Z", originalPrice: 1000,
  currency: "TWD", isActive: true, realCount: 0, currentCount: 0, plans: [plan],
};
const products = [
  product,
  { ...product, id: 20, slug: "fixture-usd", title: "USD Fixture", currency: "USD", plans: [{ ...plan, id: 201, productId: 20, code: "usd-plan" }] },
  { ...product, id: 30, slug: "fixture-invalid", title: "Invalid Included Fixture", currency: "USD", plans: [{ ...plan, id: 301, productId: 30, code: "invalid-plan", includesPhysicalClass: true }] },
];
let nextId = 102;
const json = (request, data, status = 200) => request.respond({ status, contentType: "application/json", body: JSON.stringify(data) });
async function intercept(request) {
  const path = new URL(request.url()).pathname;
  if (!path.startsWith("/api/")) return request.continue();
  const method = request.method();
  const body = request.postData() ? JSON.parse(request.postData()) : undefined;
  calls.push({ path, method, body });
  if (path === "/api/auth/me") return json(request, { id: 1, name: "Fixture Admin", email: "admin@example.test", role: "admin", credits: 0, courseTier: "full" });
  if (path === "/api/courses") return json(request, []);
  if (path === "/api/announcements") return json(request, []);
  if (path === "/api/tax-lookup/availability") return json(request, { available: false });
  if (path === "/api/admin/products") return json(request, products);
  if (path === "/api/admin/dual-course-offer" && method === "GET") return json(request, { enabled: false, discountTwd: 0 });
  if (path === "/api/admin/services") return json(request, { services: [] });
  if (path === "/api/admin/service-purchases") return json(request, { purchases: [] });
  if (path === "/api/admin/email-templates") return json(request, { templates: [] });
  if (path === "/api/admin/courses") return json(request, []);
  const createMatch = path.match(/^\/api\/admin\/products\/(\d+)\/plans$/);
  if (createMatch && method === "POST") {
    const target = products.find((item) => item.id === Number(createMatch[1]));
    const created = { ...plan, ...body, id: nextId++, productId: target.id };
    target.plans.push(created);
    return json(request, created, 201);
  }
  const editMatch = path.match(/^\/api\/admin\/plans\/(\d+)$/);
  if (editMatch && method === "PUT") {
    const target = products.flatMap((item) => item.plans).find((item) => item.id === Number(editMatch[1]));
    Object.assign(target, body);
    return json(request, target);
  }
  if (/^\/api\/admin\/plans\/\d+\/services$/.test(path) && method === "PUT") return json(request, body);
  unexpectedApiCalls.push(`${method} ${path}`);
  return json(request, { message: `Unexpected fixture endpoint ${method} ${path}` }, 404);
}

const checkbox = '[data-testid="checkbox-plan-includes-physical-class"]';
const addon = '[data-testid="checkbox-plan-allow-physical-addon"]';
const dialog = '[role="dialog"]';
const writes = () => calls.filter((call) => /\/plans(?:\/\d+)?$/.test(call.path) && ["POST", "PUT"].includes(call.method));
const browser = await puppeteer.launch({ executablePath, headless: true, args: ["--no-sandbox"] });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1366, height: 900 });
  await page.setRequestInterception(true);
  page.on("request", (request) => { void intercept(request); });
  await page.goto(`${baseUrl}/admin/products`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-testid="button-edit-plan-101"]');
  async function open(testId) {
    await page.waitForSelector(`[data-testid="${testId}"]`);
    await page.click(`[data-testid="${testId}"]`);
    await page.waitForSelector(checkbox);
  }
  async function save() {
    await page.click('[data-testid="button-save-plan"]');
    await page.waitForSelector(dialog, { hidden: true });
    await page.waitForSelector('[data-testid="button-edit-plan-101"]');
  }
  async function close() {
    await page.keyboard.press("Escape");
    await page.waitForSelector(dialog, { hidden: true });
  }

  await open("button-edit-plan-101");
  assert.equal(await page.$eval(checkbox, (input) => input.checked), false, "legacy plans default false");
  assert.equal(await page.$eval(checkbox, (input) => input.disabled), false);
  assert.equal(await page.$eval(addon, (input) => input.checked), true, "legacy optional add-on defaults true");
  assert.equal(await page.$eval(addon, (input) => input.disabled), false);
  assert.equal(await page.$eval('label[for="plan-includes-physical-class"]', (label) => label.textContent), "方案包含課程（實體或直播）");
  assert.equal(await page.$eval("#plan-includes-physical-class-help", (help) => help.textContent.trim()), "方案價格已含實體課，學員結帳須選擇梯次，不會另加實體課費用");
  await page.click(addon);
  assert.match(await page.$eval("#plan-allow-physical-addon-help", (el) => el.textContent), /不開放加購/);
  await save();
  assert.equal(writes().at(-1).body.allowPhysicalAddon, false, "edit explicitly persists optional add-on false");
  await open("button-edit-plan-101");
  assert.equal(await page.$eval(addon, (input) => input.checked), false, "edit/save/reopen preserves false");
  await page.click('label[for="plan-includes-physical-class"]');
  assert.equal(await page.$eval(addon, (input) => input.disabled), true, "included package makes optional toggle inapplicable");
  assert.equal(await page.$eval(addon, (input) => input.checked), false, "included package does not silently rewrite the optional flag");
  assert.match(await page.$eval("#plan-allow-physical-addon-help", (el) => el.textContent), /已包含實體課.*不另收費.*不會移除/);
  await page.$eval("#plan-includes-physical-class-help", (element) => element.scrollIntoView({ block: "center" }));
  await page.screenshot({ path: `${screenshotDir}desktop-included.jpg`, type: "jpeg", quality: 85 });
  await save();
  assert.equal(writes().at(-1).body.includesPhysicalClass, true);
  assert.equal(writes().at(-1).body.allowPhysicalAddon, false, "false optional flag never removes included class");
  await open("button-edit-plan-101");
  assert.equal(await page.$eval(checkbox, (input) => input.checked), true, "edit reload preserves included flag");
  assert.equal(await page.$eval(addon, (input) => input.checked), false);
  await page.click(checkbox);
  await save();
  assert.equal(writes().at(-1).body.includesPhysicalClass, false, "clear explicitly persists false");
  assert.equal(writes().at(-1).body.allowPhysicalAddon, false);
  await open("button-edit-plan-101");
  assert.equal(await page.$eval(checkbox, (input) => input.checked), false);
  assert.equal(await page.$eval(addon, (input) => input.checked), false);
  assert.equal(await page.$eval(addon, (input) => input.disabled), false, "removing inclusion restores saved optional setting");
  await close();

  for (const included of [false, true]) {
    for (const allowed of [false, true]) {
      await open("button-create-plan-10");
      assert.equal(await page.$eval(checkbox, (input) => input.checked), false);
      assert.equal(await page.$eval(addon, (input) => input.checked), true, "new plans never inherit false");
      await page.type(`${dialog} input[placeholder="vibecoding-vsl"]`, `fixture-${included}-${allowed}`);
      const title = await page.$$(`${dialog} input`);
      await title[1].type(`Fixture ${included}-${allowed}`);
      if (!allowed) await page.click(addon);
      if (included) await page.click(checkbox);
      await save();
      assert.equal(writes().at(-1).method, "POST");
      assert.equal(writes().at(-1).body.includesPhysicalClass, included);
      assert.equal(writes().at(-1).body.allowPhysicalAddon, allowed);
      const id = nextId - 1;
      await open(`button-edit-plan-${id}`);
      assert.equal(await page.$eval(checkbox, (input) => input.checked), included);
      assert.equal(await page.$eval(addon, (input) => input.checked), allowed);
      assert.equal(await page.$eval(addon, (input) => input.disabled), included);
      await close();
      const count = writes().length;
      await page.click(`[data-testid="button-toggle-plan-active-${id}"]`);
      await page.waitForFunction((selector) => document.querySelector(selector)?.textContent.includes("啟用"), {}, `[data-testid="button-toggle-plan-active-${id}"]`);
      assert.equal(writes().length, count + 1);
      assert.equal(writes().at(-1).body.includesPhysicalClass, included, "activation toggle preserves flag");
      assert.equal(writes().at(-1).body.allowPhysicalAddon, allowed, "activation toggle preserves false optional flag");
    }
  }

  await open("button-create-plan-20");
  assert.equal(await page.$eval(checkbox, (input) => input.disabled), true, "non-TWD create checkbox disabled");
  assert.equal(await page.$eval(addon, (input) => input.disabled), true, "non-TWD optional add-on cannot be enabled");
  await close();
  await open("button-edit-plan-201");
  assert.equal(await page.$eval(checkbox, (input) => input.disabled), true, "non-TWD edit cannot opt in");
  await save();
  assert.equal(writes().at(-1).body.includesPhysicalClass, false);
  await open("button-edit-plan-301");
  assert.equal(await page.$eval(checkbox, (input) => input.checked), true);
  assert.equal(await page.$eval(checkbox, (input) => input.disabled), false, "invalid existing inclusion can be removed");
  const before = calls.length;
  await page.click('[data-testid="button-save-plan"]');
  await page.waitForSelector('[data-testid="plan-physical-class-error"]');
  assert.match(await page.$eval('[data-testid="plan-physical-class-error"]', (element) => element.textContent), /包含實體課的方案僅支援 TWD 幣別/);
  await page.$eval('[data-testid="plan-physical-class-error"]', (element) => element.scrollIntoView({ block: "center" }));
  await page.screenshot({ path: `${screenshotDir}non-twd-error.jpg`, type: "jpeg", quality: 85 });
  assert.equal(calls.length, before, "invalid non-TWD included save makes no request");
  await page.click(checkbox);
  assert.equal(await page.$eval(checkbox, (input) => input.disabled), true);
  assert.equal(await page.$('[data-testid="plan-physical-class-error"]'), null, "unchecking clears the inline error");
  await save();
  assert.equal(writes().at(-1).body.includesPhysicalClass, false);

  await page.setViewport({ width: 390, height: 844 });
  await open("button-edit-plan-101");
  assert.equal(await page.$eval(checkbox, (input) => input.checked), false);
  await page.click(checkbox);
  await page.$eval("#plan-includes-physical-class-help", (element) => element.scrollIntoView({ block: "center" }));
  await page.screenshot({ path: `${screenshotDir}mobile-included.jpg`, type: "jpeg", quality: 85 });
  await save();
  assert.equal(writes().at(-1).body.includesPhysicalClass, true);
  assert.deepEqual(unexpectedApiCalls, []);
  console.log(`Admin physical-class plan fixture passed: legacy defaults, included and optional flags independently create/edit/save/reopen true+false, included precedence, activation preservation, non-TWD semantics, and mobile checkbox. Screenshots: ${screenshotDir}`);
} finally {
  await browser.close();
}