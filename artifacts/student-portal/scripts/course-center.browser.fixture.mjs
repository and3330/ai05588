// Mocked browser fixture: course center consolidation (phase 1).
// All /api/* intercepted; nothing reaches backend, DB or payments.
// Run: node scripts/course-center.browser.fixture.mjs  (portal served at localhost:80/student-portal)
import assert from "node:assert/strict";
import puppeteer from "puppeteer";

const baseUrl = (process.env.STUDENT_PORTAL_E2E_URL || "http://127.0.0.1:80/student-portal").replace(/\/+$/, "");
const browser = await puppeteer.launch({ headless: true, executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || "/repl/tools/bin/chromium", args: ["--no-sandbox"] });
const errors = [];
const course = (id, slug, title, extra = {}) => ({ id, slug, title, subtitle: null, description: null, coverImageUrl: null, landingUrl: null, comingSoon: false, comingSoonMessage: null, sortOrder: id, isActive: true, upsellPriceUsd: null, createdAt: "2099-01-01", updatedAt: "2099-01-01", ...extra });
const st = {
  courses: [
    course(10, "vibecoding", "AI創業家", { upsellPriceUsd: 49 }),
    course(20, "ai-video", "AI 影音實戰"),
    course(30, "ai-staff-gorkbot", "AI 超級主理人"),
  ],
  coursePosts: [], coursePuts: [], planWrites: [], productWrites: [],
};
const plan = (id, productId, code, grants, extra = {}) => ({ id, productId, code, title: code, description: null, price: 1234, originalPrice: null, badge: null, features: [], grantsCourseCodes: grants, welcomeEmailTemplateCode: null, sortOrder: 1, isActive: true, includesPhysicalClass: false, allowPhysicalAddon: true, paidCount: 3, ...extra });
const product = (id, slug, plans) => ({ id, slug, title: slug, subtitle: null, brandColor: null, targetCount: 1, baseCount: 0, deadline: "2099-12-31T00:00:00Z", originalPrice: 0, currency: "TWD", isActive: true, plans, realCount: 0, currentCount: 0 });
const products = [
  product(1, "vibecoding", [plan(11, 1, "vibecoding-vsl", ["vibecoding"])]),
  product(2, "ai-video", [plan(21, 2, "ai-video-basic", ["ai-video"])]),
  product(3, "ai-staff-packages", [plan(31, 3, "ai-staff-package-physical", ["ai-staff-gorkbot"]), plan(32, 3, "ai-staff-package-live", ["ai-staff-gorkbot"])]),
  product(4, "ai-monthly-live", [plan(41, 4, "ai-staff-monthly-live-year", ["ai-staff-gorkbot"])]),
];
const cohort = (id, courseId, slug, title) => ({ id, courseId, courseSlug: slug, courseTitle: title, name: `梯次 ${id}`, deliveryMode: "physical", location: "台北", status: "open", capacity: 10, remainingSeats: 10, confirmedCount: 0, heldCount: 0, registrationCount: 0, newStudentPriceTwd: 9000, alumniPriceTwd: 7000, version: 1, signupDeadline: "2099-06-01T00:00:00Z", sessions: [{ startsAt: "2099-07-01T01:00:00Z", endsAt: "2099-07-01T08:00:00Z" }], notes: "" });
const cohorts = [cohort(1, 10, "vibecoding", "AI創業家"), cohort(2, 30, "ai-staff-gorkbot", "AI 超級主理人"), cohort(3, 20, "ai-video", "AI 影音實戰")];

function handler(req) {
  const u = new URL(req.url());
  if (!u.pathname.startsWith("/api/")) return req.continue();
  const p = u.pathname, m = req.method();
  const json = (v, status = 200) => req.respond({ status, contentType: "application/json", body: JSON.stringify(v) });
  const body = req.postData() ? JSON.parse(req.postData()) : undefined;
  if (p === "/api/auth/me") return json({ id: 1, name: "Admin", email: "a@example.test", role: "admin", credits: 0, courseTier: "full" });
  if (p === "/api/admin/courses" && m === "GET") return json(st.courses);
  if (p === "/api/admin/courses" && m === "POST") { st.coursePosts.push(body); const c = course(99, body.slug, body.title); st.courses.push(c); return json(c); }
  const cm = p.match(/^\/api\/admin\/courses\/(\d+)$/);
  if (cm && m === "PUT") { st.coursePuts.push(body); st.courses = st.courses.map((c) => c.id === Number(cm[1]) ? { ...c, ...body } : c); return json(st.courses.find((c) => c.id === Number(cm[1]))); }
  if (/^\/api\/admin\/courses\/\d+\/access-levels$/.test(p)) return json([]);
  if (p === "/api/admin/lessons") return json([{ id: 501, courseId: 10, lessonNumber: 1, title: "第一課", unlocked: true }, { id: 502, courseId: 20, lessonNumber: 1, title: "影音一", unlocked: false }]);
  if (p === "/api/admin/products") return json(products);
  if (p.startsWith("/api/admin/plans") || p.startsWith("/api/admin/products/")) { st.planWrites.push({ p, m }); return json({ message: "unexpected" }, 500); }
  if (p === "/api/admin/services") return json({ services: [] });
  if (p === "/api/admin/service-purchases") return json({ purchases: [] });
  if (p === "/api/admin/dual-course-offer") return json({ enabled: false, discountTwd: 0 });
  if (p === "/api/admin/email-templates") return json({ templates: [] });
  if (p === "/api/admin/cohorts") return json({ cohorts });
  if (p === "/api/admin/staff-packages") return json({ packages: [], version: 1 });
  if (p === "/api/admin/staff-content") return json({ version: 1, staffAccessLevelId: null, entrepreneurAccessLevelId: null, monthlyLiveEnabled: true, levels: [], lessons: [] });
  return json(m === "GET" ? [] : {});
}
async function page(path) {
  const pg = await browser.newPage();
  await pg.setViewport({ width: 1280, height: 1000 });
  await pg.setRequestInterception(true);
  pg.on("request", (r) => void Promise.resolve(handler(r)).catch(() => {}));
  pg.on("pageerror", (e) => errors.push(e.message));
  await pg.goto(`${baseUrl}${path}`, { waitUntil: "networkidle0" });
  return pg;
}
const text = (pg) => pg.evaluate(() => document.body.innerText);
const url = (pg) => pg.evaluate(() => location.pathname + location.search);

try {
  // Sidebar consolidation
  const a = await page("/admin/courses");
  await a.waitForSelector('[data-testid="list-courses"]');
  await a.evaluate(() => [...document.querySelectorAll("nav button")].find((b) => b.textContent.includes("招生與銷售"))?.click());
  await a.waitForFunction(() => [...document.querySelectorAll("nav a")].some((x) => x.textContent.includes("方案總覽")));
  const nav = await a.evaluate(() => [...document.querySelectorAll("nav a")].map((x) => x.textContent.trim()));
  for (const l of ["課程中心", "全課程排程", "方案總覽"]) assert.ok(nav.includes(l), `nav has ${l}`);
  for (const l of ["課程系列", "課程管理", "產品 / 方案", "實體課梯次"]) assert.ok(!nav.includes(l), `nav lacks ${l}`);
  assert.ok(await a.$('[data-testid="link-free-seminar"]'), "free seminar entry");
  console.log("PASS sidebar consolidation + free seminar entry");

  // Filtering persists in URL and across reload
  await a.type('[data-testid="input-course-search"]', "video");
  await a.keyboard.press("Enter");
  await a.waitForFunction(() => location.search.includes("q=video"));
  await a.reload({ waitUntil: "networkidle0" });
  await a.waitForSelector('[data-testid="row-course-ai-video"]');
  assert.equal(await a.$('[data-testid="row-course-vibecoding"]'), null, "filtered after reload");
  assert.equal(await a.$eval('[data-testid="input-course-search"]', (e) => e.value), "video");
  await a.click('[data-testid="link-course-ai-video-lessons"]');
  await a.waitForSelector('[data-testid="row-course-lesson-502"]');
  assert.equal(await a.$('[data-testid="row-course-lesson-501"]'), null, "lessons scoped to course");
  assert.match(await url(a), /course=ai-video&tab=lessons/);
  assert.match(await a.$eval('[data-testid="link-course-new-lesson"]', (e) => e.getAttribute("href")), /lessons\/new\?courseId=20/);
  await a.reload({ waitUntil: "networkidle0" });
  await a.waitForSelector('[data-testid="tab-course-lessons"][aria-selected="true"]');
  console.log("PASS course filter + workspace tab restore across reload");

  // Basic save preserves upsellPriceUsd; legacy editor is separate
  await a.goto(`${baseUrl}/admin/courses?course=vibecoding`, { waitUntil: "networkidle0" });
  await a.waitForSelector('[data-testid="form-course-basic"]');
  assert.equal(await a.$('[data-testid="form-course-basic"] [data-testid="input-legacy-upsell-usd"]'), null, "no upsell in basic");
  await a.click('[data-testid="button-save-course-basic"]');
  await a.waitForSelector('[data-testid="status-course-saved"]');
  assert.equal(Object.hasOwn(st.coursePuts.at(-1), "upsellPriceUsd"), false, "metadata writes omit price to preserve concurrent sales changes");
  console.log("PASS basic metadata save preserves legacy upsell");

  // Create course -> workspace for new course
  await a.goto(`${baseUrl}/admin/courses`, { waitUntil: "networkidle0" });
  await a.click('[data-testid="button-create-course"]');
  await a.type('[data-testid="input-course-slug"]', "new-course");
  await a.type('[data-testid="input-course-title"]', "新課程");
  await a.click('[data-testid="button-submit-new-course"]');
  await a.waitForSelector('[data-testid="workspace-course-new-course"]');
  assert.equal(st.coursePosts[0].slug, "new-course");
  assert.equal(st.planWrites.length, 0, "no auto product/plan creation");
  console.log("PASS create course selects new workspace, no defaults stored");

  // Course workspace sales tab is a read-only summary; staff editors live only on /admin/products?course=ai-staff-gorkbot
  await a.goto(`${baseUrl}/admin/courses?course=ai-staff-gorkbot&tab=sales`, { waitUntil: "networkidle0" });
  await a.waitForSelector('[data-testid="row-course-sale-ai-staff-package-physical"]');
  assert.equal(await a.$('[data-testid="panel-staff-packages"]'), null, "no staff editor in workspace");
  assert.equal(await a.$('[data-testid="button-save-plan"], [data-testid^="button-edit-plan-"], [data-testid="button-create-product"]'), null, "no second plan editor");
  assert.match(await a.$eval('[data-testid="link-staff-managed-editor"]', (e) => e.getAttribute("href")), /admin\/products\?course=ai-staff-gorkbot$/);
  assert.equal(await a.$('[data-testid="row-course-sale-vibecoding-vsl"]'), null, "sales scoped");
  assert.ok(await a.$('[data-testid="panel-legacy-upsell"]'), "legacy USD editor kept collapsed");
  const sp = await page("/admin/products?course=ai-staff-gorkbot");
  await sp.waitForSelector('[data-testid="section-staff-managed"] [data-testid="panel-staff-packages"]');
  assert.ok(await sp.$('[data-testid="link-monthly-live-sale"][href="/physical-classes/register?courseSlug=ai-staff-gorkbot&offer=monthly-live"]'));
  assert.equal((await sp.$$('[data-testid="panel-staff-packages"]')).length, 1, "single staff mount");
  await sp.close();
  await a.goto(`${baseUrl}/admin/courses?course=vibecoding&tab=sales`, { waitUntil: "networkidle0" });
  await a.waitForSelector('[data-testid="row-course-sale-vibecoding-vsl"]');
  assert.match(await a.$eval('[data-testid="link-products-overview"]', (e) => e.getAttribute("href")), /admin\/products\?course=vibecoding$/);
  const vp = await page("/admin/products?course=vibecoding");
  assert.equal(await vp.$('[data-testid="section-staff-managed"]'), null, "staff config only when staff scoped");
  await vp.click('[data-testid="button-create-plan-1"]');
  await vp.waitForSelector('[data-testid="checkbox-plan-course-vibecoding"]');
  assert.equal(await vp.$eval('[data-testid="checkbox-plan-course-vibecoding"]', (e) => e.checked), true, "scope course prefilled");
  await vp.close();
  console.log("PASS read-only workspace summary + single staff editor location + scoped prefill");

  // Generic overview: managed rows read-only
  const p = await page("/admin/products");
  await p.waitForSelector('[data-testid="cell-plan-actions-ai-staff-package-physical"]');
  for (const code of ["ai-staff-package-physical", "ai-staff-package-live", "ai-staff-monthly-live-year"]) {
    const cell = await p.$eval(`[data-testid="cell-plan-actions-${code}"]`, (e) => ({ buttons: e.querySelectorAll("button").length, href: e.querySelector("a")?.getAttribute("href") }));
    assert.equal(cell.buttons, 0, `${code} has no generic controls`);
    assert.match(cell.href, /admin\/products\?course=ai-staff-gorkbot/);
  }
  for (const id of [3, 4]) {
    assert.equal(await p.$(`[data-testid="button-edit-product-${id}"]`), null);
    assert.equal(await p.$(`[data-testid="button-create-plan-${id}"]`), null);
  }
  assert.ok(await p.$('[data-testid="button-edit-plan-11"]'), "normal plan still editable");
  assert.match(await p.$eval('[data-testid="text-monthly-live-sale-path"]', (e) => e.textContent), /physical-classes\/register\?courseSlug=ai-staff-gorkbot&offer=monthly-live/);
  assert.doesNotMatch(await p.$eval('[data-testid="cell-plan-actions-ai-staff-monthly-live-year"]', (e) => e.textContent), /checkout/);
  await p.select('[data-testid="select-product-course-filter"]', "ai-video");
  await p.waitForFunction(() => location.search.includes("course=ai-video"));
  await p.reload({ waitUntil: "networkidle0" });
  await p.waitForSelector('[data-testid="card-product-ai-video"]');
  assert.equal(await p.$('[data-testid="card-product-vibecoding"]'), null);
  assert.match(await p.$eval('[data-testid="link-back-course-workspace"]', (e) => e.getAttribute("href")), /course=ai-video&tab=sales/);
  console.log("PASS managed plans read-only on overview + URL course filter");

  // Cohorts: no staff editors, filter + preselect, staff prices hidden, legacy prices kept for others
  const c = await page("/admin/cohorts?courseId=30");
  await c.waitForSelector('[data-testid="note-staff-pricing"]');
  assert.equal(await c.$('[data-testid="panel-staff-packages"]'), null);
  assert.match(await text(c), /梯次 2/);
  assert.doesNotMatch(await text(c), /梯次 1\b/);
  await c.click('[data-testid="button-new-cohort"]');
  await c.waitForSelector('[data-testid="note-cohort-staff-pricing"]');
  assert.equal(await c.$eval("#cohort-course", (e) => e.value), "30", "course preselected");
  assert.equal(await c.$('[data-testid="input-cohort-new-student-price"]'), null, "staff price hidden");
  await c.select("#cohort-course", "10");
  await c.waitForSelector('[data-testid="fieldset-cohort-legacy-pricing"] [data-testid="input-cohort-new-student-price"]');
  console.log("PASS cohorts filter/preselect, staff prices hidden, legacy pricing retained");

  assert.deepEqual(errors, []);
  console.log("course center fixture passed");
} finally {
  await browser.close();
}
