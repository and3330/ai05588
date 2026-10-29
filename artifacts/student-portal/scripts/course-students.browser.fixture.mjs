// Mocked browser fixture: course center tab 學員與權益 (read-only roster).
// All /api/* intercepted; nothing reaches backend, DB or payments.
// Run: node scripts/course-students.browser.fixture.mjs  (portal served at localhost:80/student-portal)
import assert from "node:assert/strict";
import puppeteer from "puppeteer";

const baseUrl = (process.env.STUDENT_PORTAL_E2E_URL || "http://127.0.0.1:80/student-portal").replace(/\/+$/, "");
const browser = await puppeteer.launch({ headless: true, executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || "/repl/tools/bin/chromium", args: ["--no-sandbox"] });
const errors = [];
const course = (id, slug, title) => ({ id, slug, title, subtitle: null, description: null, coverImageUrl: null, landingUrl: null, comingSoon: false, comingSoonMessage: null, sortOrder: id, isActive: true, upsellPriceUsd: null, createdAt: "2099-01-01", updatedAt: "2099-01-01" });
const courses = [course(10, "vibecoding", "AI創業家"), course(30, "ai-staff-gorkbot", "AI 超級主理人")];

const student = (i, extra = {}) => ({ id: i, name: `學員${String(i).padStart(2, "0")}`, email: `s${i}@example.test`, role: "student", enrolled: true, allowedLessonCount: 3, totalLessonCount: 12, permanent: null, timedRights: [], seats: [], registrations: [], ...extra });
const all = [
  student(1, {
    name: "林雅婷", email: "yating@example.test",
    permanent: { mode: "scoped", source: "plan:vibecoding-vsl", grantedAt: "2024-03-02T00:00:00Z", levels: ["entrepreneur"] },
    timedRights: [
      { id: "tr-a", kind: "recordings", planCode: "ai-staff-package-live", startsAt: "2024-01-01T00:00:00Z", expiresAt: "2024-12-31T00:00:00Z", status: "expired", lessonCount: 8 },
      { id: "tr-b", kind: "monthly_live", planCode: "ai-staff-monthly-live-year", startsAt: "2025-01-01T00:00:00Z", expiresAt: "2099-12-31T00:00:00Z", status: "active", lessonCount: 4 },
    ],
    seats: [{ id: "seat-1", deliveryMode: "physical", registrationId: null }],
    registrations: [{ id: "reg-1", cohortId: 2, cohortName: "台北第 3 梯", deliveryMode: "physical", status: "cancelled", paymentStatus: "paid" }],
  }),
  student(2, { name: "陳柏宇", email: "Boyu@Example.test", enrolled: true, allowedLessonCount: 0, permanent: { mode: "legacy", source: null, grantedAt: "2023-06-01T00:00:00Z", levels: [] } }),
  student(3, { name: "黃管理", role: "admin", allowedLessonCount: 12 }),
  ...Array.from({ length: 22 }, (_, k) => student(100 + k, { enrolled: k % 3 !== 0 })),
];
const st = { fail: 0, calls: [] };

function handler(req) {
  const u = new URL(req.url());
  if (!u.pathname.startsWith("/api/")) return req.continue();
  const p = u.pathname, m = req.method();
  const json = (v, status = 200) => req.respond({ status, contentType: "application/json", body: JSON.stringify(v) });
  if (p === "/api/auth/me") return json({ id: 1, name: "Admin", email: "a@example.test", role: "admin", credits: 0, courseTier: "full" });
  if (p === "/api/admin/courses" && m === "GET") return json(courses);
  const sm = p.match(/^\/api\/admin\/courses\/(\d+)\/students$/);
  if (sm) {
    st.calls.push(u.search);
    if (st.fail > 0) { st.fail--; return json({ message: "名單暫時無法讀取" }, 500); }
    const q = (u.searchParams.get("q") || "").toLowerCase();
    const page = Math.max(1, Number(u.searchParams.get("page") || 1));
    const hit = all.filter((s) => !q || s.name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q));
    return json({ students: hit.slice((page - 1) * 20, page * 20), total: hit.length, page, pageSize: 20, asOf: "2025-05-01T08:30:00Z" });
  }
  if (m !== "GET") return json({ message: "unexpected write" }, 500);
  if (p === "/api/admin/cohorts") return json({ cohorts: [] });
  return json([]);
}
async function open(path, viewport = { width: 1280, height: 1000 }) {
  const pg = await browser.newPage();
  await pg.setViewport(viewport);
  await pg.setRequestInterception(true);
  pg.on("request", (r) => void Promise.resolve(handler(r)).catch(() => {}));
  pg.on("pageerror", (e) => errors.push(e.message));
  await pg.goto(`${baseUrl}${path}`, { waitUntil: "networkidle0" });
  return pg;
}
const text = (pg) => pg.evaluate(() => document.body.innerText);
const url = (pg) => pg.evaluate(() => location.search);
const waitText = (pg, s) => pg.waitForFunction((x) => document.body.innerText.includes(x), {}, s);

try {
  // Tab present, roster loads, explanation shown
  const a = await open("/admin/courses?course=vibecoding&tab=students&q=keepme");
  await a.waitForSelector('[data-testid="list-students"]');
  const tabs = await a.evaluate(() => [...document.querySelectorAll('[role="tab"]')].map((t) => t.textContent.trim()));
  assert.equal(tabs.length, 5); assert.ok(tabs.includes("學員與權益"));
  assert.match(await text(a), /25 人/);
  assert.match(await text(a), /第 1 \/ 2 頁/);
  assert.ok(await a.$('[data-testid="link-students-cohorts"]'));
  assert.ok(!/(授予|撤銷|grant|revoke)/i.test(await text(a)), "no grant/revoke controls");
  console.log("PASS tab + roster load");

  // Enrolled vs zero lessons, admin label
  const t = await text(a);
  assert.match(t, /已開通・0 堂可讀/); assert.match(t, /管理員・全部可讀/); assert.match(t, /目前未開通/);
  // Expandable details with independent periods and seat 待選日期
  await a.click('[data-testid="button-toggle-student-1"]');
  await a.waitForSelector('[data-testid="detail-student-1"]');
  assert.equal(await a.$eval('[data-testid="button-toggle-student-1"]', (b) => b.getAttribute("aria-expanded")), "true");
  const d = await a.$eval('[data-testid="detail-student-1"]', (e) => e.innerText);
  assert.ok(d.includes("已到期") && d.includes("有效中") && d.includes("錄影回放") && d.includes("每月直播"));
  assert.ok(d.includes("待選日期") && d.includes("歷史") && d.includes("無到期日"));
  console.log("PASS details disclosure");

  // Pagination persists distinct param; course list q untouched
  await a.click('[data-testid="button-students-next"]');
  await waitText(a, "第 2 / 2 頁");
  let s = await url(a);
  assert.ok(s.includes("studentsPage=2") && s.includes("q=keepme"), s);
  await a.reload({ waitUntil: "networkidle0" });
  await waitText(a, "第 2 / 2 頁");
  console.log("PASS pagination + reload restore");

  // Search (case-insensitive server), resets page, restores on reload
  await a.click('[data-testid="input-students-search"]', { clickCount: 3 });
  await a.type('[data-testid="input-students-search"]', "BOYU");
  await a.keyboard.press("Enter");
  await waitText(a, "陳柏宇");
  s = await url(a);
  assert.ok(s.includes("studentsQ=BOYU") && !s.includes("studentsPage") && s.includes("q=keepme"), s);
  await a.reload({ waitUntil: "networkidle0" });
  await waitText(a, "陳柏宇");
  assert.equal(await a.$eval('[data-testid="input-students-search"]', (i) => i.value), "BOYU");
  // Switching tabs keeps roster params
  await a.click('[data-testid="tab-course-basic"]');
  await a.click('[data-testid="tab-course-students"]');
  assert.ok((await url(a)).includes("studentsQ=BOYU"));
  // Empty state
  await a.click('[data-testid="input-students-search"]', { clickCount: 3 });
  await a.type('[data-testid="input-students-search"]', "nobody-zz");
  await a.keyboard.press("Enter");
  await a.waitForSelector('[data-testid="text-students-empty"]');
  console.log("PASS search + empty + tab switch");

  // Error + retry (react-query retry:1 -> fail twice)
  st.fail = 2;
  const b = await open("/admin/courses?course=vibecoding&tab=students");
  await b.waitForSelector('[data-testid="error-students"]', { timeout: 15000 });
  await b.click('[data-testid="button-retry-students"]');
  await b.waitForSelector('[data-testid="list-students"]');
  console.log("PASS error + retry");

  // Keyboard: tab arrow nav into students, Enter toggles row
  const c = await open("/admin/courses?course=vibecoding&tab=cohorts");
  await c.focus('[data-testid="tab-course-cohorts"]');
  await c.keyboard.press("ArrowRight");
  await c.waitForSelector('[data-testid="list-students"]');
  assert.equal(await c.evaluate(() => document.activeElement?.getAttribute("data-testid")), "tab-course-students");
  await c.focus('[data-testid="button-toggle-student-2"]');
  await c.keyboard.press("Enter");
  await c.waitForSelector('[data-testid="detail-student-2"]');
  await c.keyboard.press("Space");
  await c.waitForFunction(() => !document.querySelector('[data-testid="detail-student-2"]'));
  console.log("PASS keyboard");

  // Mobile: no horizontal overflow
  const mob = await open("/admin/courses?course=vibecoding&tab=students", { width: 375, height: 800 });
  await mob.waitForSelector('[data-testid="list-students"]');
  const over = await mob.evaluate(() => document.querySelector('[data-testid="panel-course-students"]').scrollWidth > document.querySelector('[data-testid="panel-course-students"]').clientWidth + 1);
  assert.ok(!over, "no overflow on mobile");
  console.log("PASS mobile");

  assert.ok(!/[\u{1F300}-\u{1FAFF}]/u.test(await text(mob)), "no emoji");
  assert.deepEqual(errors, []);
  console.log("ALL PASS");
} finally {
  await browser.close();
}
