// Mocked browser fixture for physical cohorts (admin CRUD + student bookings).
// All /api/* requests are intercepted in-browser; nothing reaches the backend, DB or payments.
// Run: node scripts/cohorts.browser.fixture.mjs   (portal dev server must be up)
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer";

const baseUrl = (process.env.STUDENT_PORTAL_E2E_URL || "http://127.0.0.1:80/student-portal").replace(/\/+$/, "");
const executablePath = process.env.PUPPETEER_EXECUTABLE_PATH || "/repl/tools/bin/chromium";
const shotDir = process.env.COHORT_SCREENSHOT_DIR || "/tmp/cohort-browser-screenshots";
mkdirSync(shotDir, { recursive: true });

const calls = [];
const pageErrors = [];
const DESKTOP = { width: 1366, height: 900 };
const MOBILE = { width: 390, height: 844 };

const courses = [
  { id: 11, slug: "ai-web", title: "AI 無代碼建站", subtitle: "fixture", description: null, coverImageUrl: null, landingUrl: null, comingSoon: false, comingSoonMessage: null, upsellPriceUsd: null, upsellEligible: false, enrolled: true, totalLessons: 0, completedLessons: 0, accessLevel: null, accessibleLessons: null },
  { id: 12, slug: "notion-os", title: "Notion 系統設計", subtitle: "fixture", description: null, coverImageUrl: null, landingUrl: null, comingSoon: false, comingSoonMessage: null, upsellPriceUsd: null, upsellEligible: false, enrolled: false, totalLessons: 8, completedLessons: 0, accessLevel: null, accessibleLessons: null },
];

const iso = (s) => new Date(s).toISOString();
function mkCohort(o) {
  const c = { courseId: 11, courseSlug: "ai-web", courseTitle: "AI 無代碼建站", newStudentPriceTwd: 10000, alumniPriceTwd: 8000, notes: null, confirmedCount: 0, heldCount: 0, version: 1, timezone: "Asia/Taipei", ...o };
  c.remainingSeats = Math.max(0, c.capacity - c.confirmedCount - c.heldCount);
  return c;
}
const state = {
  role: "admin",
  nextId: 3,
  conflictOnce: true,
  cohorts: [
    mkCohort({ id: 1, name: "台北 6 月週末班", location: "台北市中山區南京東路 100 號", newStudentPriceTwd: 10000, alumniPriceTwd: 8000, priceTwd: 10000, capacity: 20, signupDeadline: iso("2099-06-01T12:00:00+08:00"), status: "open", confirmedCount: 12, heldCount: 3,
      sessions: [{ startsAt: iso("2099-06-06T09:30:00+08:00"), endsAt: iso("2099-06-06T17:30:00+08:00") }, { startsAt: iso("2099-06-07T09:30:00+08:00"), endsAt: iso("2099-06-07T17:30:00+08:00") }] }),
    mkCohort({ id: 2, name: "台中 草稿", location: "台中（暫定）", newStudentPriceTwd: 12000, alumniPriceTwd: 7500, priceTwd: 12000, capacity: 16, signupDeadline: iso("2099-08-01T12:00:00+08:00"), status: "draft", sessions: [] }),
  ],
};
const registrations = [
  { id: "3f1c2a9e-0000-4000-8000-000000000001", userId: 501, name: "林怡君", email: "yijun@example.test", phone: "0912-345-678", status: "confirmed", paymentStatus: "paid", createdAt: iso("2099-05-02T10:12:00+08:00"), snapshot: {}, amountTwd: 4800, needsReview: false, reviewReason: null, expiresAt: null },
  { id: "3f1c2a9e-0000-4000-8000-000000000002", userId: 502, name: "陳柏翰", email: "bohan@example.test", phone: "0922-111-222", status: "held", paymentStatus: "pending", createdAt: iso("2099-05-03T21:40:00+08:00"), snapshot: {}, amountTwd: 4800, needsReview: false, reviewReason: null, expiresAt: iso("2099-05-03T22:10:00+08:00") },
];
const s1 = state.cohorts[0].sessions;
const myRegs = [
  { id: "a1-uuid-pending", cohortId: 1, courseSlug: "ai-web", courseTitle: "AI 無代碼建站", cohortName: "台北 6 月週末班", location: "台北市中山區南京東路 100 號", sessions: s1, status: "held", paymentStatus: "pending", amountTwd: 4800, expiresAt: iso("2099-05-03T22:10:00+08:00"), createdAt: iso("2099-05-03T21:40:00+08:00"), needsReview: false },
  { id: "a2-uuid-confirmed", cohortId: 1, courseSlug: "ai-web", courseTitle: "AI 無代碼建站", cohortName: "台北 4 月班", location: "台北市信義區", sessions: s1, status: "confirmed", paymentStatus: "paid", amountTwd: 4800, expiresAt: null, createdAt: iso("2099-03-01T10:00:00+08:00"), needsReview: false, notes: "請攜帶筆電與充電器" },
  { id: "a3-uuid-review", cohortId: 1, courseSlug: "ai-web", courseTitle: "AI 無代碼建站", cohortName: "高雄 5 月班", location: "高雄市前金區", sessions: s1, status: "needs_review", paymentStatus: "paid", amountTwd: 4500, expiresAt: iso("2099-04-01T10:30:00+08:00"), createdAt: iso("2099-04-01T10:00:00+08:00"), needsReview: true },
  { id: "a4-uuid-cancelled", cohortId: 1, courseSlug: "ai-web", courseTitle: "AI 無代碼建站", cohortName: "新竹 3 月班", location: "新竹市東區", sessions: s1, status: "cancelled", paymentStatus: "pending", amountTwd: 4500, expiresAt: null, createdAt: iso("2099-02-01T10:00:00+08:00"), needsReview: false },
  { id: "a5-uuid-expired", cohortId: 1, courseSlug: "ai-web", courseTitle: "AI 無代碼建站", cohortName: "台南 2 月班", location: "台南市", sessions: s1, status: "held", paymentStatus: "pending", amountTwd: 4500, expiresAt: iso("2001-01-01T00:00:00Z"), createdAt: iso("2001-01-01T00:00:00Z"), needsReview: false },
];
const bundleId = "fixture-shared-bundle";
const bundleRegs = [
  { ...myRegs[0], id: "bundle-vibecoding-seat", bundleId, courseSlug: "vibecoding", courseTitle: "Vibecoding", cohortName: "合購 Vibecoding 梯次", amountTwd: 12345 },
  { ...myRegs[0], id: "bundle-ai-video-seat", bundleId, courseSlug: "ai-video", courseTitle: "AI 影片", cohortName: "合購 AI 影片梯次", amountTwd: 12345 },
];
myRegs.push(...bundleRegs);
registrations.push({ ...registrations[1], id: "bundle-roster-seat", bundleId, name: "合購學員", amountTwd: 12345 });

const json = (req, v, status = 200) => req.respond({ status, contentType: "application/json", body: JSON.stringify(v) });

async function intercept(req) {
  const u = new URL(req.url());
  if (!u.pathname.startsWith("/api/")) return req.continue();
  const m = req.method();
  let body; try { body = req.postData() ? JSON.parse(req.postData()) : undefined; } catch { body = req.postData(); }
  calls.push({ m, p: u.pathname, q: u.search, body });
  const p = u.pathname;
  if (p === "/api/auth/me") return json(req, { id: 1, name: "Fixture", email: "f@example.test", role: state.role, credits: 10, courseTier: "full" });
  if (p === "/api/courses" && m === "GET") return json(req, courses);
  if (p === "/api/courses/ai-web") return json(req, courses[0]);
  if (p === "/api/lessons") return json(req, []);
  if (p === "/api/admin/courses") return json(req, courses.map(({ id, slug, title }) => ({ id, slug, title })));
  if (p === "/api/admin/cohorts" && m === "GET") return json(req, { cohorts: state.cohorts });
  if (p.endsWith("/cancel-hold") && m === "POST") {
    assert.equal(body.reason,"未付款釋放");
    const row = registrations.find(r=>r.id===p.split("/")[6]);
    row.status="cancelled";row.holdCancellation={reason:body.reason,actorId:1,at:new Date().toISOString()};
    return json(req,{registrationId:row.id,status:row.status});
  }
  if (/^\/api\/admin\/cohorts\/\d+\/registrations\/[^/]+\/transfer$/.test(p) && m === "POST") {
    return json(req, { registrationId: p.split("/")[6], cohortId: body.targetCohortId });
  }
  if (p === "/api/admin/cohorts" && m === "POST") {
    const c = mkCohort({ ...body, id: state.nextId++, version: 1 });
    state.cohorts.push(c);
    return json(req, { cohort: c }, 201);
  }
  let mm = p.match(/^\/api\/admin\/cohorts\/(\d+)$/);
  if (mm) {
    const c = state.cohorts.find((x) => x.id === Number(mm[1]));
    if (m === "PATCH") {
      if (c.id === 1 && state.conflictOnce && body.status === "open") {
        state.conflictOnce = false;
        c.version += 1; // someone else edited
        return json(req, { message: "班次已由其他管理員更新，請重新整理" }, 409);
      }
      if (body.version !== c.version) return json(req, { message: "班次已由其他管理員更新，請重新整理" }, 409);
      Object.assign(c, body, { version: c.version + 1 });
      c.remainingSeats = Math.max(0, c.capacity - c.confirmedCount - c.heldCount);
      return json(req, { cohort: c });
    }
    if (m === "DELETE") {
      state.cohorts = state.cohorts.filter((x) => x.id !== c.id);
      return req.respond({ status: 204, body: "" });
    }
  }
  mm = p.match(/^\/api\/admin\/cohorts\/(\d+)\/registrations(\.csv)?$/);
  if (mm) {
    if (mm[2]) return req.respond({ status: 200, contentType: "text/csv", body: "\uFEFFid,name\r\n1,test" });
    return json(req, { registrations: mm[1] === "1" ? registrations : [] });
  }
  if (p === "/api/cohorts") return json(req, { cohorts: [
    ...state.cohorts.filter((c) => c.status === "open" && c.courseSlug === u.searchParams.get("courseSlug")),
    // A defensive course-matching regression: another course's cohort must not
    // inherit the current course's enrollment even if returned in the same list.
    mkCohort({ id: 999, courseId: 12, courseSlug: "notion-os", courseTitle: "Notion 系統設計", name: "無權限課程梯次", location: "台北", status: "open", capacity: 20, signupDeadline: iso("2099-09-01T12:00:00+08:00"), sessions: [] }),
  ] });
  if (p === "/api/cohort-registrations/me") return json(req, { registrations: myRegs });
  return json(req, m === "GET" ? [] : {}, 200);
}

async function newPage(browser, viewport) {
  const page = await browser.newPage();
  await page.setViewport(viewport);
  await page.emulateTimezone("America/New_York"); // prove Taipei conversion is browser-TZ independent
  await page.setRequestInterception(true);
  page.on("request", (r) => void intercept(r).catch(() => {}));
  page.on("pageerror", (e) => pageErrors.push(e.message));
  return page;
}
const waitText = (page, t, timeout = 15000) => page.waitForFunction((x) => document.body.innerText.includes(x), { timeout }, t);
async function clickText(page, text, root = "body") {
  const ok = await page.evaluate((t, r) => {
    const scope = document.querySelector(r) || document.body;
    const els = [...scope.querySelectorAll("button, a")].filter((e) => e.textContent.trim().includes(t) && e.offsetParent !== null);
    const el = els[els.length - 1];
    if (!el) return false; el.click(); return true;
  }, text, root);
  assert.ok(ok, `clickable "${text}" not found`);
}
async function clickInCard(page, cardTitle, btn) {
  // Save toasts can appear before the refreshed cohort list finishes loading.
  await page.waitForFunction((title, b) => {
    const card = [...document.querySelectorAll("h3")].find((h) => h.textContent.trim() === title)?.closest(".rounded-2xl");
    return card && [...card.querySelectorAll("button")].some((x) => x.textContent.includes(b));
  }, { timeout: 15000 }, cardTitle, btn);
  const ok = await page.evaluate((title, b) => {
    const card = [...document.querySelectorAll("h3")].find((h) => h.textContent.trim() === title)?.closest(".rounded-2xl");
    const el = card && [...card.querySelectorAll("button")].find((x) => x.textContent.includes(b));
    if (!el) return false; el.click(); return true;
  }, cardTitle, btn);
  assert.ok(ok, `button ${btn} in ${cardTitle} not found`);
}
async function setField(page, selector, value) {
  await page.evaluate((sel, v) => {
    const el = document.querySelector(sel);
    const proto = el.tagName === "SELECT" ? HTMLSelectElement.prototype : el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value").set.call(el, v);
    el.dispatchEvent(new Event(el.tagName === "SELECT" ? "change" : "input", { bubbles: true }));
  }, selector, value);
}
const shot = (page, name, fullPage = true) => page.screenshot({ path: `${shotDir}${name}.jpg`, type: "jpeg", quality: 70, fullPage });
const dlg = '[role="dialog"]';

const browser = await puppeteer.launch({ executablePath, headless: true, args: ["--no-sandbox"] });
try {
  // ---------- Admin ----------
  const a = await newPage(browser, DESKTOP);
  await a.goto(`${baseUrl}/admin/cohorts`, { waitUntil: "domcontentloaded" });
  await waitText(a, "台北 6 月週末班");
  await waitText(a, "已確認 12");
  assert.match(await a.$eval('[data-testid="text-cohort-prices-1"]', (el) => el.textContent), /新生.*10,000.*舊生.*8,000/);
  await shot(a, "admin-list-desktop");

  // create: empty submit shows backend-aligned errors
  await clickText(a, "新增梯次");
  await a.waitForSelector(dlg);
  assert.equal(await a.$eval('[data-testid="input-cohort-new-student-price"]', (el) => el.value), "10000");
  assert.equal(await a.$eval('[data-testid="input-cohort-alumni-price"]', (el) => el.value), "8000");
  await setField(a, '[data-testid="input-cohort-new-student-price"]', "1.5");
  await setField(a, '[data-testid="input-cohort-alumni-price"]', "-1");
  await clickText(a, "儲存", dlg);
  await waitText(a, "新生費用需為大於 0 的 TWD 整數");
  await waitText(a, "舊生費用需為大於 0 的 TWD 整數");
  await waitText(a, "請設定報名截止時間");
  assert.equal(calls.filter((c) => c.m === "POST" && c.p === "/api/admin/cohorts").length, 0);
  // fill a multi-day draft
  await setField(a, `${dlg} select`, "11");
  await setField(a, `${dlg} input[placeholder^="例"]`, "台北 9 月兩日班");
  await setField(a, `${dlg} input[placeholder^="台北市"]`, "台北市大安區復興南路 1 號");
  assert.equal(await a.$eval("#cohort-delivery", el => el.value), "physical");
  await a.select("#cohort-delivery", "live");
  await setField(a, "#cohort-location", "Zoom");
  await setField(a, '[data-testid="input-cohort-new-student-price"]', "12345");
  await setField(a, '[data-testid="input-cohort-alumni-price"]', "6789");
  await setField(a, '[data-testid="input-cohort-capacity"]', "18");
  const dts = await a.$$(`${dlg} input[type="datetime-local"]`);
  await dts[0].evaluate((el) => (el.id = "f-deadline"));
  await setField(a, "#f-deadline", "2099-09-01T23:59");
  await setField(a, `${dlg} input[aria-label="第 1 場開始"]`, "2099-09-05T09:00");
  await setField(a, `${dlg} input[aria-label="第 1 場結束"]`, "2099-09-05T17:00");
  await clickText(a, "新增場次", dlg);
  await a.waitForSelector(`${dlg} input[aria-label="第 2 場開始"]`);
  await setField(a, `${dlg} input[aria-label="第 2 場開始"]`, "2099-09-06T09:00");
  await setField(a, `${dlg} input[aria-label="第 2 場結束"]`, "2099-09-06T17:00");
  await shot(a, "admin-create-multiday-form", false);
  await clickText(a, "儲存", dlg);
  await waitText(a, "已儲存梯次");
  const post = calls.find((c) => c.m === "POST" && c.p === "/api/admin/cohorts");
  assert.equal(post.body.status, "draft");
  assert.equal(post.body.newStudentPriceTwd, 12345);
  assert.equal(post.body.alumniPriceTwd, 6789);
  assert.equal("priceTwd" in post.body, false, "both prices use explicit API fields, not the alias");
  assert.equal(post.body.signupDeadline, "2099-09-01T15:59:00.000Z");
  assert.equal(post.body.deliveryMode, "live");
  assert.equal(post.body.location, "Zoom");
  assert.deepEqual(post.body.sessions, [
    { startsAt: "2099-09-05T01:00:00.000Z", endsAt: "2099-09-05T09:00:00.000Z" },
    { startsAt: "2099-09-06T01:00:00.000Z", endsAt: "2099-09-06T09:00:00.000Z" },
  ]);
  await waitText(a, "台北 9 月兩日班");
  assert.match(await a.$eval('[data-testid="text-cohort-prices-3"]', (el) => el.textContent), /新生.*12,345.*舊生.*6,789/);
  await clickInCard(a, "台北 9 月兩日班", "編輯");
  await a.waitForSelector(dlg);
  assert.equal(await a.$eval('[data-testid="input-cohort-new-student-price"]', (el) => el.value), "12345");
  assert.equal(await a.$eval("#cohort-delivery", el => el.value), "live");
  assert.equal(await a.$eval("#cohort-location", el => el.value), "Zoom");
  assert.equal(await a.$eval('[data-testid="input-cohort-alumni-price"]', (el) => el.value), "6789");
  await setField(a, '[data-testid="input-cohort-new-student-price"]', "15000");
  await clickText(a, "儲存", dlg);
  await a.waitForSelector(dlg, { hidden: true });
  const priceEdit = calls.filter((c) => c.m === "PATCH").at(-1);
  assert.equal(priceEdit.body.newStudentPriceTwd, 15000);
  assert.equal(priceEdit.body.alumniPriceTwd, 6789, "editing one price preserves the other");
  await a.waitForFunction(() => document.querySelector('[data-testid="text-cohort-prices-3"]')?.textContent.includes("15,000"));
  await clickInCard(a, "台北 9 月兩日班", "編輯");
  await a.waitForSelector(dlg);
  assert.equal(await a.$eval('[data-testid="input-cohort-new-student-price"]', (el) => el.value), "15000");
  assert.equal(await a.$eval('[data-testid="input-cohort-alumni-price"]', (el) => el.value), "6789");
  await a.keyboard.press("Escape");
  await a.waitForSelector(dlg, { hidden: true });

  // open the new draft
  await clickInCard(a, "台北 9 月兩日班", "開放報名");
  await a.waitForSelector(dlg);
  await clickText(a, "確認", dlg);
  await waitText(a, "已將梯次設為「報名中」");
  const openPatch = calls.filter((c) => c.m === "PATCH").at(-1);
  assert.equal(openPatch.body.status, "open"); assert.equal(openPatch.body.version, 2);
  assert.deepEqual(Object.keys(openPatch.body).sort(), ["status", "version"]);
  assert.equal(state.cohorts.find(c => c.name === "台北 9 月兩日班").newStudentPriceTwd, 15000);
  assert.equal(state.cohorts.find(c => c.name === "台北 9 月兩日班").alumniPriceTwd, 6789, "status transitions preserve both prices");

  // Open is not a reason to lock course assignment when no one has booked.
  await clickInCard(a, "台北 9 月兩日班", "編輯");
  await a.waitForSelector(dlg);
  assert.equal(await a.$eval("#cohort-course", el => el.disabled), false);
  await a.select("#cohort-course", "12");
  await clickText(a, "儲存", dlg);
  await a.waitForSelector(dlg, { hidden: true });
  assert.equal(calls.filter(c => c.m === "PATCH").at(-1).body.courseId, 12);
  await clickInCard(a, "台北 9 月兩日班", "編輯");
  await a.waitForSelector(dlg);
  assert.equal(await a.$eval("#cohort-course", el => el.value), "12");
  // Restore the fixture course for the student tests below.
  await a.select("#cohort-course", "11");
  await clickText(a, "儲存", dlg);
  await a.waitForSelector(dlg, { hidden: true });
  await clickInCard(a, "台北 6 月週末班", "編輯");
  await a.waitForSelector(dlg);
  assert.equal(await a.$eval("#cohort-course", el => el.disabled), true);
  await a.keyboard.press("Escape");
  await a.waitForSelector(dlg, { hidden: true });

  // edit existing (draft id 2): independently update both prices and capacity
  await clickInCard(a, "台中 草稿", "編輯");
  await a.waitForSelector(dlg);
  assert.equal(await a.$eval('[data-testid="input-cohort-new-student-price"]', (el) => el.value), "12000");
  assert.equal(await a.$eval('[data-testid="input-cohort-alumni-price"]', (el) => el.value), "7500");
  await setField(a, '[data-testid="input-cohort-new-student-price"]', "11111");
  await setField(a, '[data-testid="input-cohort-alumni-price"]', "8888");
  await setField(a, '[data-testid="input-cohort-capacity"]', "24");
  await clickText(a, "儲存", dlg);
  await waitText(a, "已儲存梯次");
  assert.equal(calls.filter((c) => c.m === "PATCH").at(-1).body.capacity, 24);
  assert.equal(calls.filter((c) => c.m === "PATCH").at(-1).body.newStudentPriceTwd, 11111);
  assert.equal(calls.filter((c) => c.m === "PATCH").at(-1).body.alumniPriceTwd, 8888);
  await a.waitForSelector(dlg, { hidden: true });
  await a.waitForFunction(() => document.querySelector('[data-testid="text-cohort-prices-2"]')?.textContent.includes("8,888"));
  await clickInCard(a, "台中 草稿", "編輯");
  await a.waitForSelector(dlg);
  assert.equal(await a.$eval('[data-testid="input-cohort-new-student-price"]', (el) => el.value), "11111");
  assert.equal(await a.$eval('[data-testid="input-cohort-alumni-price"]', (el) => el.value), "8888");
  await a.keyboard.press("Escape");
  await a.waitForSelector(dlg, { hidden: true });

  // opening a draft with no sessions is blocked client-side
  await clickInCard(a, "台中 草稿", "開放報名");
  await a.waitForSelector(dlg);
  await clickText(a, "確認", dlg);
  await waitText(a, "尚未完整設定");
  await clickText(a, "返回", dlg);

  // 409 conflict: close then reopen triggers conflict on reopen
  await clickInCard(a, "台北 6 月週末班", "截止報名");
  await clickText(a, "確認", dlg);
  await waitText(a, "已將梯次設為「已截止」");
  assert.deepEqual(Object.keys(calls.filter(c => c.m === "PATCH").at(-1).body).sort(), ["status", "version"]);
  await clickInCard(a, "台北 6 月週末班", "重新開放");
  await clickText(a, "確認", dlg);
  await waitText(a, "班次已由其他管理員更新");
  await shot(a, "admin-409-conflict", false);

  // roster + CSV
  await clickInCard(a, "台北 6 月週末班", "名單");
  await waitText(a, "林怡君");
  await waitText(a, "合購訂單總額");
  const bundledRosterAmount = await a.$eval('[data-testid="roster-registration-bundle-roster-seat"] td:nth-child(5)', (element) => element.textContent);
  assert.match(bundledRosterAmount, /合購訂單總額.*12,345/);
  assert.match(bundledRosterAmount, /fixture-shared-bundle.*共用付款.*各列金額不可加總/);
  const legacyRosterAmount = await a.$eval('[data-testid="roster-registration-3f1c2a9e-0000-4000-8000-000000000001"] td:nth-child(5)', (element) => element.textContent);
  assert.match(legacyRosterAmount, /4,800/);
  assert.ok(!legacyRosterAmount.includes("合購訂單總額"), "standalone roster amounts remain unchanged");
  await shot(a, "admin-roster", false);
  const pendingRow = registrations.find(r=>r.status==="held" && r.paymentStatus==="pending");
  assert.ok(pendingRow);
  await clickText(a, "取消保留", `[data-testid="roster-registration-${pendingRow.id}"]`);
  await a.type(`${dlg} textarea`, "未付款釋放");
  await clickText(a,"確認取消保留",dlg);
  await waitText(a,"名額已釋放");
  await waitText(a,"已取消保留：未付款釋放");
  assert.equal(pendingRow.status,"cancelled");
  // Same-course transfer UI, exact guarded payload, no payment request.
  state.cohorts.push(mkCohort({ ...state.cohorts[0], id: 999, name: "換班目標", status: "open", confirmedCount: 0, heldCount: 0 }));
  await clickText(a, "換梯次", dlg);
  await a.waitForFunction(() => [...document.querySelectorAll('option')].some(o => o.textContent.includes("換班目標")));
  await a.select(`${dlg} select`, "999");
  await a.type(`${dlg} textarea`, "學員申請調整日期");
  await clickText(a, "確認換梯次", dlg);
  await waitText(a, "已換梯次");
  const transferCall = calls.find(c => c.p.endsWith("/transfer"));
  assert.deepEqual(transferCall.body, { targetCohortId: 999, reason: "學員申請調整日期", transferCount: 0 });
  state.cohorts = state.cohorts.filter(c => c.id !== 999);
  await clickText(a, "匯出 CSV", dlg);
  await a.waitForFunction(() => true);
  await new Promise((r) => setTimeout(r, 500));
  assert.ok(calls.some((c) => c.p === "/api/admin/cohorts/1/registrations.csv"));
  await a.keyboard.press("Escape");

  // cancel with no-refund warning
  await clickInCard(a, "台北 6 月週末班", "取消梯次");
  await waitText(a, "系統不會自動退款");
  await shot(a, "admin-cancel-confirm", false);
  await clickText(a, "確認", dlg);
  await waitText(a, "已將梯次設為「已取消」");
  registrations[0].status = "needs_review";
  registrations[0].needsReview = true;
  registrations[0].reviewReason = "班次已取消，款項需人工處理；尚未退款";
  state.cohorts.push(mkCohort({ ...state.cohorts[0], id: 998, name: "停班後安置目標", status: "open", confirmedCount: 0, heldCount: 0 }));
  await clickInCard(a, "台北 6 月週末班", "名單");
  await waitText(a, "待安排／處理");
  await clickText(a, "換梯次", dlg);
  await a.waitForFunction(() => [...document.querySelectorAll("option")].some(o => o.textContent.includes("停班後安置目標")));
  await a.select(`${dlg} select`, "998");
  await a.type(`${dlg} textarea`, "原班停開，安置至同課程實體班");
  await clickText(a, "確認換梯次", dlg);
  await waitText(a, "已換梯次");
  assert.equal(calls.filter(c => c.p.endsWith("/transfer")).at(-1).body.targetCohortId, 998);
  await a.keyboard.press("Escape");
  state.cohorts = state.cohorts.filter(c => c.id !== 998);

  // delete unused draft
  await clickInCard(a, "台中 草稿", "刪除");
  await clickText(a, "確認", dlg);
  await waitText(a, "已刪除草稿");
  const del = calls.find((c) => c.m === "DELETE");
  assert.equal(del.p, "/api/admin/cohorts/2"); assert.ok(del.q.includes("version="));
  await shot(a, "admin-after-lifecycle-desktop");

  // mobile admin
  const am = await newPage(browser, MOBILE);
  await am.goto(`${baseUrl}/admin/cohorts`, { waitUntil: "domcontentloaded" });
  await waitText(am, "台北 9 月兩日班");
  await shot(am, "admin-list-mobile");
  // Copy is available even for cancelled/booked classes, never inherits bookings.
  const originalBeforeCopy = structuredClone(state.cohorts.find(c => c.id === 1));
  for (const page of [a, am]) {
    await clickInCard(page, "台北 6 月週末班", "複製");
    await waitText(page, "複製梯次為新草稿");
    assert.equal(await page.$eval("#cohort-course", el => el.disabled), false);
    assert.equal(await page.$eval("#cohort-delivery", el => el.disabled), false);
    assert.equal(await page.$eval('[data-testid="input-cohort-new-student-price"]', el => el.value), String(originalBeforeCopy.newStudentPriceTwd));
    await clickText(page, "儲存", dlg);
    await waitText(page, "已儲存梯次");
    const copy = calls.filter(c => c.m === "POST" && c.p === "/api/admin/cohorts").at(-1).body;
    assert.equal(copy.name, "台北 6 月週末班（副本）");
    assert.equal(copy.status, "draft");
    assert.equal(copy.courseId, originalBeforeCopy.courseId);
    assert.equal(copy.location, originalBeforeCopy.location);
    assert.equal(copy.capacity, originalBeforeCopy.capacity);
    assert.deepEqual(copy.sessions, originalBeforeCopy.sessions);
    for (const key of ["id", "version", "confirmedCount", "heldCount", "registrations", "orderId"]) assert.equal(copy[key], undefined);
    assert.deepEqual(state.cohorts.find(c => c.id === 1), originalBeforeCopy);
    const created = state.cohorts.at(-1);
    assert.equal(created.confirmedCount, 0);
    assert.equal(created.heldCount, 0);
  }

  // sub_admin blocked
  state.role = "sub_admin";
  const sa = await newPage(browser, DESKTOP);
  await sa.goto(`${baseUrl}/admin/cohorts`, { waitUntil: "domcontentloaded" });
  await waitText(sa, "僅限管理員");
  const navHas = await sa.evaluate(() => [...document.querySelectorAll("a")].some((x) => x.getAttribute("href")?.endsWith("/admin/cohorts")));
  assert.equal(navHas, false, "sub_admin must not see admin cohorts nav");
  state.role = "student";

  // ---------- Student ----------
  for (const [label, vp] of [["mobile", MOBILE], ["desktop", DESKTOP]]) {
    const s = await newPage(browser, vp);
    await s.goto(`${baseUrl}/my-cohorts?courseSlug=ai-web`, { waitUntil: "domcontentloaded" });
    await waitText(s, "待付款（尚未完成）");
    for (const t of ["報名成功", "付款待人工確認", "已取消", "保留已逾期", "前往完成付款", "報名此梯次"]) await waitText(s, t);
    const text = await s.evaluate(() => document.body.innerText);
    assert.ok(!text.includes("Notion 系統設計"), "un-owned course must not list cohorts");
    assert.ok(!text.includes("無權限課程梯次"), "another course's cohort must not borrow enrollment");
    const studentPrice = await s.$eval('[data-testid="text-cohort-alumni-price-3"]', (el) => el.textContent);
    assert.match(studentPrice, /舊生.*6,789/);
    assert.ok(!studentPrice.includes("15,000"), "enrolled purchase must not display the new-student/legacy price");
    assert.ok(!calls.some((c) => c.p === "/api/cohorts" && c.q.includes("courseSlug=notion-os")), "account-wide full tier never grants another course's alumni eligibility");
    const hrefs = await s.evaluate(() => [...document.querySelectorAll("a")].map((x) => x.getAttribute("href")).filter((h) => h?.startsWith("/physical-class")));
    assert.ok(hrefs.includes("/physical-class?courseSlug=ai-web&cohortId=3"), `open cohort link missing: ${hrefs}`);
    const resume = await s.evaluate(() => [...document.querySelectorAll("a")].filter((x) => x.textContent.includes("前往完成付款")).map((x) => x.getAttribute("href")));
    assert.deepEqual(resume, [
      "/physical-class/status?registrationId=a1-uuid-pending",
      "/physical-class/status?bundleId=fixture-shared-bundle",
      "/physical-class/status?bundleId=fixture-shared-bundle",
    ], `legacy booking resumes hold; both bundle seats resume one parent payment: ${resume}`);
    for (const registration of bundleRegs) {
      const selector = `[data-testid="registration-${registration.id}"]`;
      const row = await s.$eval(selector, (element) => ({ text: element.textContent, href: element.querySelector("a")?.getAttribute("href") }));
      assert.match(row.text, /合購訂單總額.*12,345/);
      assert.match(row.text, /共用一筆付款.*非此梯次單獨費用.*請勿將各列金額加總/);
      assert.ok(!row.text.includes("實體課費用"), "parent total cannot be mistaken for an individual seat charge");
      assert.equal(row.href, "/physical-class/status?bundleId=fixture-shared-bundle");
      assert.ok(!hrefs.some((href) => href.includes(`registrationId=${registration.id}`)), "children never receive independent payment links");
    }
    const legacyBookingText = await s.$eval('[data-testid="registration-a1-uuid-pending"]', (element) => element.textContent);
    assert.match(legacyBookingText, /梯次費用.*4,800/);
    assert.ok(!legacyBookingText.includes("合購訂單總額"));
    for (const id of ["a2-uuid-confirmed", "a3-uuid-review", "a4-uuid-cancelled", "a5-uuid-expired"]) {
      assert.equal(await s.$(`[data-testid="registration-${id}"] a`), null, "nonpending rows cannot initiate payment");
    }
    assert.ok(!hrefs.includes("/physical-class?courseSlug=ai-web&cohortId=1"), "pending booking must not link to a fresh cohort selection");
    await shot(s, `student-my-cohorts-${label}`);

    // A late-paid bundle still has two visible reservations, but neither can pay independently.
    bundleRegs.forEach((registration) => Object.assign(registration, { status: "needs_review", paymentStatus: "paid", needsReview: true }));
    await s.reload({ waitUntil: "domcontentloaded" });
    for (const registration of bundleRegs) {
      const selector = `[data-testid="registration-${registration.id}"]`;
      await s.waitForSelector(selector);
      assert.match(await s.$eval(selector, (element) => element.textContent), /付款待人工確認/);
      assert.equal(await s.$(`${selector} a`), null, "review bundle child must not initiate another payment");
    }
    bundleRegs.forEach((registration) => Object.assign(registration, { status: "held", paymentStatus: "pending", needsReview: false }));

    await s.goto(`${baseUrl}/my-courses?tab=all`, { waitUntil: "domcontentloaded" });
    await waitText(s, "加報實體課");
    const link = await s.evaluate(() => [...document.querySelectorAll("a")].find((x) => x.textContent.includes("加報實體課"))?.getAttribute("href"));
    assert.ok(link.endsWith("/my-cohorts?courseSlug=ai-web"), link);
    await shot(s, `student-my-courses-${label}`);

    await s.goto(`${baseUrl}/courses/ai-web`, { waitUntil: "domcontentloaded" });
    await waitText(s, "不會重複收費");
    await shot(s, `student-course-detail-${label}`, false);
  }

  assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join("\n")}`);
  console.log(`cohorts fixture passed; ${calls.length} mocked API calls; screenshots in ${shotDir}`);
} finally {
  await browser.close();
}
