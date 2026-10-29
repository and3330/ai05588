// Mocked browser fixture: guided plan authoring on /admin/products (single editor).
// Every /api/* request is intercepted; no backend, DB or real-data writes.
// Run: node scripts/plan-authoring.browser.fixture.mjs  (portal served at 127.0.0.1:80/student-portal)
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer";

const baseUrl = (process.env.STUDENT_PORTAL_E2E_URL || "http://127.0.0.1:80/student-portal").replace(/\/+$/, "");
const shots = fileURLToPath(new URL("../../../screenshots/plan-authoring/", import.meta.url));
mkdirSync(shots, { recursive: true });
const browser = await puppeteer.launch({ headless: true, executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || "/repl/tools/bin/chromium", args: ["--no-sandbox"] });
const deps = (o = {}) => ({ purchaseCount: 0, orderCount: 0, bundleCount: 0, registrationCount: 0, seatCount: 0, entitlementCount: 0, pendingCount: 0, legacyUnsnapshottedCount: 0, hasReferences: false, rightsLocked: false, ...o });
const courses = [{ id: 10, slug: "vibecoding", title: "AI創業家" }, { id: 20, slug: "ai-video", title: "AI 影音實戰" }, { id: 30, slug: "ai-staff-gorkbot", title: "AI 超級主理人" }];
const levels = { 10: [{ id: 101, courseId: 10, code: "basic", title: "基礎班", isActive: true, archivedAt: null }], 20: [{ id: 201, courseId: 20, code: "core", title: "核心單元", isActive: true, archivedAt: null }] };
const basePlan = { description: "舊說明", originalPrice: 15000, badge: "熱賣", features: ["特色一", "特色二"], welcomeEmailTemplateCode: "welcome-a", sortOrder: 5, isActive: true, includesPhysicalClass: false, seatDeliveryMode: null, allowPhysicalAddon: true, paidCount: 0, allowedServiceIds: [7] };
const st = { writes: [], failNext: false, deletes: [] };
const products = [{ id: 1, slug: "vibecoding", title: "AI創業家銷售頁", subtitle: null, brandColor: null, targetCount: 1, baseCount: 0, deadline: "2099-12-31T00:00:00Z", originalPrice: 0, currency: "TWD", isActive: true, realCount: 0, currentCount: 0, plans: [
  { ...basePlan, id: 11, productId: 1, code: "vibe-legacy", title: "舊方案", price: 12000, grantsCourseCodes: ["vibecoding", "old-retired-course"], courseAccessLevels: [], dependencies: deps() },
  { ...basePlan, id: 12, productId: 1, code: "vibe-locked", title: "已售方案", price: 9900, grantsCourseCodes: ["vibecoding"], courseAccessLevels: [{ courseId: 10, accessLevelId: 101 }], dependencies: deps({ orderCount: 4, rightsLocked: true, hasReferences: true }) },
] }];
let nextId = 50;
function handler(req) {
  const u = new URL(req.url());
  if (!u.pathname.startsWith("/api/")) return req.continue();
  const p = u.pathname, m = req.method();
  const json = (v, status = 200) => req.respond({ status, contentType: "application/json", body: JSON.stringify(v) });
  const body = req.postData() ? JSON.parse(req.postData()) : undefined;
  if (p === "/api/auth/me") return json({ id: 1, name: "Admin", email: "a@example.test", role: "admin", credits: 0, courseTier: "full" });
  if (p === "/api/admin/products") return json(products);
  if (p === "/api/admin/courses") return json(courses);
  const lm = p.match(/^\/api\/admin\/courses\/(\d+)\/access-levels$/);
  if (lm) return json(levels[lm[1]] || []);
  if (p === "/api/admin/services") return json({ services: [{ id: 7, slug: "site", name: "網站代建", description: null, price: 120000, currency: "TWD", active: true }] });
  if (p === "/api/admin/service-purchases") return json({ purchases: [] });
  if (p === "/api/admin/dual-course-offer") return json({ enabled: false, discountTwd: 0 });
  if (p === "/api/admin/email-templates") return json({ templates: [{ code: "welcome-a", name: "歡迎 A", isActive: true }] });
  if (p === "/api/admin/staff-packages") return json({ packages: [], version: 1 });
  if (p === "/api/admin/staff-content") return json({ version: 1, staffAccessLevelId: null, entrepreneurAccessLevelId: null, monthlyLiveEnabled: true, levels: [], lessons: [] });
  if (/^\/api\/admin\/plans\/\d+\/services$/.test(p) && m === "PUT") { st.writes.push({ p, m, body }); return json(body); }
  if (p === "/api/admin/products/1/plans" && m === "POST") {
    st.writes.push({ p, m, body });
    if (st.failNext) { st.failNext = false; return json({ message: "暫時無法儲存，請稍後再試" }, 503); }
    const created = { ...basePlan, ...body, id: nextId++, productId: 1, paidCount: 0, dependencies: deps() };
    products[0].plans.push(created); return json(created, 201);
  }
  const pm = p.match(/^\/api\/admin\/plans\/(\d+)$/);
  if (pm && m === "PUT") { st.writes.push({ p, m, body }); const t = products[0].plans.find((x) => x.id === Number(pm[1])); Object.assign(t, body); return json(t); }
  if (pm && m === "DELETE") { st.deletes.push(Number(pm[1])); products[0].plans.find((x) => x.id === Number(pm[1])).isActive = false; return json({ deactivated: true }); }
  return json(m === "GET" ? [] : {});
}
const errors = [];
async function open(path, vp = { width: 1280, height: 950 }) {
  const pg = await browser.newPage();
  await pg.setViewport(vp);
  await pg.setRequestInterception(true);
  pg.on("request", (r) => void Promise.resolve(handler(r)).catch(() => {}));
  pg.on("pageerror", (e) => errors.push(e.message));
  pg.on("dialog", (d) => d.accept());
  await pg.goto(`${baseUrl}${path}`, { waitUntil: "networkidle0" });
  return pg;
}
const txt = (pg, s) => pg.$eval(s, (e) => e.textContent);
const lastPlanWrite = () => st.writes.filter((w) => !w.p.endsWith("/services")).at(-1);
const out = [];
try {
  const pg = await open("/admin/products?course=vibecoding");
  assert.equal(await pg.$('[data-testid="section-staff-managed"]'), null, "staff editors only when staff scoped");

  // New plan: scoped course prefilled, named course checkboxes, auto code, summary, cross-course voucher rejection.
  await pg.click('[data-testid="button-create-plan-1"]');
  await pg.waitForSelector('[data-testid="checkbox-plan-course-vibecoding"]');
  assert.equal(await pg.$eval('[data-testid="checkbox-plan-course-vibecoding"]', (e) => e.checked), true);
  assert.match(await txt(pg, '[data-testid="section-plan-courses"]'), /AI 影音實戰/);
  assert.equal(await pg.$eval('[data-testid="plan-advanced"]', (e) => e.open), false, "advanced collapsed");
  await pg.type('[data-testid="input-plan-title"]', "雙課套裝");
  await pg.type('[data-testid="input-plan-price"]', "18800");
  await pg.click('[data-testid="checkbox-plan-course-ai-video"]');
  assert.equal(await pg.$eval('[data-testid="input-plan-code"]', (e) => e.value), "vibecoding-ai-video");
  let sum = await txt(pg, '[data-testid="plan-summary"]');
  assert.match(sum, /NT\$ 18,800/); assert.match(sum, /AI創業家」整門課程/); assert.match(sum, /AI 影音實戰」整門課程/);
  assert.doesNotMatch(sum, /無限|永久/);
  await pg.select('[data-testid="select-plan-seat-delivery-mode"]', "live");
  assert.match(await txt(pg, '[data-testid="text-plan-seat-mode-help"]'), /跨課程套裝不可發選課券/);
  await pg.click('[data-testid="button-save-plan"]');
  await pg.waitForSelector('[data-testid="plan-physical-class-error"]');
  assert.match(await txt(pg, '[data-testid="plan-physical-class-error"]'), /剛好授課一個課程（目前 2 個）/);
  assert.equal(st.writes.length, 0, "multi-course voucher blocked client-side");
  await pg.select('[data-testid="select-plan-seat-delivery-mode"]', "");
  // Scope: level for one course forces all; mapping removed with course.
  await pg.click('[data-testid="radio-plan-scope-level-ai-video"]');
  await pg.waitForSelector('[data-testid="select-plan-access-level-ai-video"]');
  await pg.select('[data-testid="select-plan-access-level-ai-video"]', "201");
  await pg.click('[data-testid="button-save-plan"]');
  await pg.waitForSelector('[data-testid="plan-access-error"]');
  assert.match(await txt(pg, '[data-testid="plan-access-error"]'), /尚未指定：AI創業家/);
  await pg.click('[data-testid="checkbox-plan-course-ai-video"]');
  assert.equal(await pg.$('[data-testid="fieldset-plan-scope-ai-video"]'), null, "removing course removes its scope row");
  // Save error then retry.
  st.failNext = true;
  await pg.click('[data-testid="button-save-plan"]');
  await pg.waitForSelector('[data-testid="plan-save-error"]');
  assert.match(await txt(pg, '[data-testid="plan-save-error"]'), /暫時無法儲存/);
  assert.match(await txt(pg, '[data-testid="button-save-plan"]'), /重試/);
  await pg.screenshot({ path: `${shots}desktop-new-error.jpg`, type: "jpeg", quality: 80 });
  await pg.click('[data-testid="button-save-plan"]');
  await pg.waitForSelector('[data-testid="dialog-plan-editor"]', { hidden: true });
  const created = lastPlanWrite().body;
  assert.deepEqual(created.grantsCourseCodes, ["vibecoding"]);
  assert.deepEqual(created.courseAccessLevels, [], "touched mapping cleared explicitly");
  assert.equal(created.code, "vibecoding", "auto code follows final course set");
  assert.equal(created.price, 18800); assert.equal(created.seatDeliveryMode, null);
  out.push("new: scoped prefill, named courses, auto code, summary, multi-course voucher rejection, all-or-none levels, remove course+mapping, save error + retry: PASS");

  // Edit legacy: unknown slug preserved visibly; advanced fields retained; code immutable.
  await pg.waitForSelector('[data-testid="button-edit-plan-11"]');
  await pg.click('[data-testid="button-edit-plan-11"]');
  await pg.waitForSelector('[data-testid="chip-plan-legacy-grant-old-retired-course"]');
  assert.equal(await pg.$eval('[data-testid="input-plan-code"]', (e) => e.disabled), true);
  assert.match(await txt(pg, '[data-testid="plan-summary"]'), /old-retired-course」（舊代碼/);
  await pg.click('[data-testid="input-plan-price"]', { clickCount: 3 });
  await pg.type('[data-testid="input-plan-price"]', "12500");
  await pg.click('[data-testid="button-save-plan"]');
  await pg.waitForSelector('[data-testid="dialog-plan-editor"]', { hidden: true });
  let w = lastPlanWrite().body;
  assert.deepEqual(w.grantsCourseCodes, ["vibecoding", "old-retired-course"], "unknown legacy slug preserved");
  assert.equal("courseAccessLevels" in w, false, "untouched levels not resent");
  assert.deepEqual([w.description, w.badge, w.features, w.welcomeEmailTemplateCode, w.sortOrder, w.originalPrice], ["舊說明", "熱賣", ["特色一", "特色二"], "welcome-a", 5, 15000]);
  assert.deepEqual(st.writes.at(-1).body, { allowedServiceIds: [7] }, "addons preserved");
  out.push("edit legacy: unknown slug kept, advanced fields + addons retained, code immutable: PASS");

  // Rights locked.
  await pg.waitForSelector('[data-testid="button-edit-plan-12"]');
  await pg.click('[data-testid="button-edit-plan-12"]');
  await pg.waitForSelector('[data-testid="notice-plan-rights-locked"]');
  for (const s of ['[data-testid="checkbox-plan-course-vibecoding"]', '[data-testid="radio-plan-scope-level-vibecoding"]', '[data-testid="select-plan-seat-delivery-mode"]', '[data-testid="checkbox-plan-includes-physical-class"]', '[data-testid="input-plan-grants"]']) {
    assert.equal(await pg.$eval(s, (e) => e.disabled || !!e.closest("fieldset[disabled]")), true, `${s} locked`);
  }
  assert.match(await txt(pg, '[data-testid="plan-summary"]'), /只開放等級「基礎班」/);
  await pg.keyboard.press("Escape");
  await pg.waitForSelector('[data-testid="dialog-plan-editor"]', { hidden: true });
  out.push("rights lock: course/scope/voucher controls disabled, summary shows level: PASS");

  // Archive (not delete).
  await pg.waitForSelector('[data-testid="button-archive-plan-11"]');
  await pg.click('[data-testid="button-archive-plan-11"]');
  await pg.waitForSelector('[data-testid="plan-action-notice"]');
  assert.deepEqual(st.deletes, [11]);
  assert.match(await txt(pg, '[data-testid="plan-action-notice"]'), /已封存/);
  out.push("archive keeps history: PASS");
  await pg.close();

  // Staff editor: exactly one location.
  const sp = await open("/admin/products?course=ai-staff-gorkbot");
  await sp.waitForSelector('[data-testid="section-staff-managed"]');
  assert.equal((await sp.$$('[data-testid="panel-staff-packages"]')).length, 1);
  await sp.close();
  const ws = await open("/admin/courses?course=ai-staff-gorkbot&tab=sales");
  await ws.waitForSelector('[data-testid="link-staff-managed-editor"]');
  assert.equal(await ws.$('[data-testid="panel-staff-packages"]'), null);
  assert.equal(await ws.$('[data-testid="button-save-plan"]'), null);
  await ws.close();
  out.push("staff special editor only on products scoped page; workspace links there: PASS");

  // Mobile.
  const mb = await open("/admin/products?course=vibecoding", { width: 390, height: 844 });
  await mb.click('[data-testid="button-create-plan-1"]');
  await mb.waitForSelector('[data-testid="checkbox-plan-course-vibecoding"]');
  const overflow = await mb.$eval('[data-testid="dialog-plan-editor"]', (e) => e.scrollWidth - e.clientWidth);
  assert.ok(overflow <= 1, `no horizontal overflow (${overflow})`);
  await mb.screenshot({ path: `${shots}mobile-new.jpg`, type: "jpeg", quality: 80 });
  await mb.close();
  out.push("mobile dialog fits 390px: PASS");

  assert.deepEqual(errors, []);
  console.log(out.join("\n"));
  console.log(`plan authoring fixture passed (${out.length} groups). Screenshots: ${shots}`);
} finally {
  await browser.close();
}
