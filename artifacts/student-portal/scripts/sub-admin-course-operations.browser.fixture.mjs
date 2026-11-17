// All API responses are mocked. No login bypass is added to the app; no real accounts, payments or DB writes.
// Run from student-portal: node scripts/sub-admin-course-operations.browser.fixture.mjs
import assert from "node:assert/strict";
import puppeteer from "puppeteer";
const baseUrl = (process.env.STUDENT_PORTAL_E2E_URL || "http://127.0.0.1:80/student-portal").replace(/\/+$/, "");
const browser = await puppeteer.launch({ headless: true, executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || "/repl/tools/bin/chromium", args: ["--no-sandbox"] });
const errors = [], copied = [], apiRequests = [];
const course = { id: 10, slug: "vibecoding", title: "AI 創業家", subtitle: null, description: null, isActive: true, sortOrder: 0 };
const cohort = { id: 71, courseId: 10, courseSlug: "vibecoding", courseTitle: course.title, name: "教務測試梯次", deliveryMode: "physical",
  location: "台北測試教室", status: "open", capacity: 10, remainingSeats: 10, confirmedCount: 0, heldCount: 0, registrationCount: 0,
  newStudentPriceTwd: 12800, alumniPriceTwd: 8800, version: 1, signupDeadline: "2099-06-01T00:00:00Z",
  sessions: [{ startsAt: "2099-07-01T01:00:00Z", endsAt: "2099-07-01T08:00:00Z" }], notes: "" };
async function page(path, role = "sub_admin", width = 1280) {
  const pg = await browser.newPage();
  await pg.setViewport({ width, height: 1000 });
  await pg.setRequestInterception(true);
  pg.on("pageerror", e => errors.push(e.message));
  pg.on("request", req => {
    const u = new URL(req.url()), p = u.pathname, m = req.method();
    if (u.origin !== new URL(baseUrl).origin) return void req.abort();
    if (!p.startsWith("/api/")) return void req.continue();
    apiRequests.push({ role, p, m });
    const json = (data, status = 200) => req.respond({ status, contentType: "application/json", body: JSON.stringify(data) });
    if (p === "/api/auth/me") return void json({ id: 1, name: "Mock operator", email: "operator@example.invalid", role, credits: 0, courseTier: "full" });
    if (p === "/api/courses") return void json([]);
    if (p === "/api/admin/courses") return void json([course]);
    if (p === "/api/admin/cohorts") {
      if (m === "POST") { const body = JSON.parse(req.postData()); copied.push(body); return void json({ cohort: { ...cohort, ...body, id: 72 } }, 201); }
      return void json({ cohorts: [cohort] });
    }
    if (p.endsWith("/voucher-redemption")) return void json({ enabled: true });
    if (p === "/api/admin/course-vouchers") return void json({ vouchers: [{
      id: "mock-seat", courseId: 10, userId: 5, name: "測試學員", email: "learner@example.invalid", courseTitle: course.title,
      deliveryMode: "any", source: "admin", status: "available", expiresAt: "2099-01-01T00:00:00Z", createdAt: "2026-11-01T00:00:00Z",
    }] });
    if (p.endsWith("/students")) return void json({ courseId: 10, page: 1, pageSize: 20, total: 0, students: [], asOf: "2026-11-17T00:00:00Z" });
    return void json([]);
  });
  await pg.goto(`${baseUrl}${path}`, { waitUntil: "networkidle0" });
  return pg;
}
try {
  const sub = await page("/admin/courses");
  await sub.waitForSelector('[data-testid="list-courses"]');
  assert.equal(await sub.$('[data-testid="button-create-course"]'), null);
  for (const id of ["basic", "lessons", "sales"]) assert.equal(await sub.$(`[data-testid="link-course-vibecoding-${id}"]`), null);
  assert.ok(await sub.$('[data-testid="link-course-vibecoding-students"]'));
  await sub.click('[data-testid="link-course-vibecoding-cohorts"]');
  await sub.waitForSelector('[data-testid="panel-course-vouchers"]');
  assert.deepEqual(await sub.$$eval("[role=tab]", els => els.map(e => e.textContent)), ["梯次與報名", "學員與權益"]);
  assert.ok(await sub.$('[data-testid="button-issue-voucher"]'));
  assert.ok(await sub.$('[data-testid="button-book-mock-seat"]'));
  assert.ok(await sub.$('[data-testid="button-revoke-mock-seat"]'));
  await sub.focus("[role=tab][aria-selected=true]");
  await sub.keyboard.press("ArrowRight");
  await sub.waitForFunction(() => document.querySelector('[role=tab][aria-selected=true]')?.textContent === "學員與權益");
  assert.ok(await sub.$('a[href$="/admin/users"]'));
  await sub.keyboard.press("ArrowLeft");
  await sub.waitForSelector('[data-testid="panel-course-vouchers"]');
  assert.equal(await sub.$('[data-testid="button-new-cohort"]'), null);
  await sub.evaluate(() => [...document.querySelectorAll("button")].find(b => b.textContent.trim() === "複製").click());
  await sub.waitForSelector('[data-testid="note-cohort-locked-pricing"]');
  assert.equal(await sub.$eval("#cohort-course", e => e.disabled), true);
  assert.equal(await sub.$eval("#cohort-delivery", e => e.disabled), true);
  assert.equal(await sub.$('[data-testid="input-cohort-new-student-price"]'), null);
  for (const width of [1280, 390]) {
    await sub.setViewport({ width, height: 1000 });
    await sub.screenshot({ path: `../../.local/review/sub-admin-cohort-copy-${width}.png`, fullPage: true });
  }
  await sub.$eval('[role="dialog"] form', form => form.requestSubmit());
  await sub.waitForFunction(() => !document.querySelector('[role="dialog"]'));
  assert.equal(copied.length, 1);
  assert.equal(copied[0].templateCohortId, 71);
  assert.equal(copied[0].status, "draft");
  assert.equal(copied[0].newStudentPriceTwd, 12800);
  assert.equal(copied[0].alumniPriceTwd, 8800);
  await sub.close();
  console.log("PASS sub_admin visible operations, vouchers, keyboard tabs and fixed-price copy (390/1280)");
  for (const tab of ["basic", "lessons", "sales"]) {
    const pg = await page(`/admin/courses?course=vibecoding&tab=${tab}`);
    await pg.waitForSelector('[data-testid="panel-course-vouchers"]');
    assert.deepEqual(await pg.$$eval("[role=tab]", els => els.map(e => e.textContent)), ["梯次與報名", "學員與權益"]);
    await pg.close();
  }
  console.log("PASS restricted course tabs cannot be opened by direct URL");
  for (const path of ["/admin/lessons/new", "/admin/lessons/501", "/admin/products"]) {
    const pg = await page(path);
    assert.match(await pg.evaluate(() => document.body.innerText), /沒有權限/);
    await pg.close();
  }
  assert.equal(apiRequests.filter(r => r.role === "sub_admin" && /^\/api\/admin\/(lessons|products|plans)(\/|$)/.test(r.p)).length, 0);
  console.log("PASS sub_admin direct unit/pricing URLs blocked before restricted component/API loads");
  const student = await page("/admin/courses", "student");
  assert.doesNotMatch(new URL(student.url()).pathname, /\/admin(?:\/|$)/, "student is redirected out of admin");
  assert.equal(await student.$('[data-testid="panel-course-vouchers"]'), null);
  await student.close();
  const admin = await page("/admin/cohorts", "admin");
  await admin.click('[data-testid="button-new-cohort"]');
  assert.ok(await admin.$('[data-testid="input-cohort-new-student-price"]'));
  await admin.close();
  console.log("PASS student denied; administrator retains pricing controls");
  assert.deepEqual(errors, []);
  console.log("Sub-admin course operations fixture passed (4 checks).");
} finally { await browser.close(); }
