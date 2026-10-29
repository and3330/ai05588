// Mocked browser fixture: AI 超級主理人 package price config + seat redemption.
// All /api/* intercepted; nothing reaches backend, DB or payments.
// Run: node scripts/staff-package.browser.fixture.mjs  (portal served at localhost:80/student-portal)
import assert from "node:assert/strict";
import puppeteer from "puppeteer";

const baseUrl = (process.env.STUDENT_PORTAL_E2E_URL || "http://127.0.0.1:80/student-portal").replace(/\/+$/, "");
const browser = await puppeteer.launch({ headless: true, executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || "/repl/tools/bin/chromium", args: ["--no-sandbox"] });
const errors = [];
const st = {
  version: 3, conflictOnce: true, puts: [], redeems: [], seatsGets: 0, regsGets: 0,
  pkgs: [
    { planCode: "staff-physical", title: "實體", deliveryMode: "physical", newStudentPriceTwd: 0, alumniPriceTwd: 0, isActive: false },
    { planCode: "staff-live", title: "直播", deliveryMode: "live", newStudentPriceTwd: 0, alumniPriceTwd: 0, isActive: false },
  ],
  seats: [{ id: 7, bundleId: "b1", courseSlug: "ai-staff-gorkbot", courseTitle: "AI 超級主理人", deliveryMode: "live", status: "available", registrationId: null, createdAt: "2099-01-01T00:00:00Z" }],
  regs: [],
};
const cohort = (id, deliveryMode, remainingSeats = 5) => ({ id, courseId: 30, courseSlug: "ai-staff-gorkbot", courseTitle: "AI 超級主理人", name: `梯次 ${id}`, deliveryMode, location: deliveryMode === "live" ? "Zoom" : "台北", status: "open", capacity: 10, remainingSeats, confirmedCount: 0, heldCount: 0, newStudentPriceTwd: 1, alumniPriceTwd: 1, priceTwd: 1, version: 1, signupDeadline: "2099-06-01T00:00:00Z", sessions: [{ startsAt: "2099-07-01T01:00:00Z", endsAt: "2099-07-01T08:00:00Z" }] });
const courses = [{ id: 30, slug: "ai-staff-gorkbot", title: "AI 超級主理人", enrolled: true, comingSoon: true, totalLessons: 0, completedLessons: 0 }];

function handler(req) {
  const u = new URL(req.url());
  if (!u.pathname.startsWith("/api/")) return req.continue();
  const p = u.pathname, m = req.method();
  const json = (v, status = 200) => req.respond({ status, contentType: "application/json", body: JSON.stringify(v) });
  const body = req.postData() ? JSON.parse(req.postData()) : undefined;
  if (p === "/api/auth/me") return json({ id: 1, name: "Admin", email: "a@example.test", role: "admin", credits: 0, courseTier: "full" });
  if (p === "/api/admin/staff-packages" && m === "GET") return json({ packages: st.pkgs, version: st.version });
  if (p === "/api/admin/staff-packages" && m === "PUT") {
    st.puts.push(body);
    if (st.conflictOnce) { st.conflictOnce = false; st.version++; return json({ message: "conflict" }, 409); }
    if (body.version !== st.version) return json({ message: "conflict" }, 409);
    st.pkgs = st.pkgs.map(x => ({ ...x, ...body.packages.find(y => y.deliveryMode === x.deliveryMode) }));
    st.version++; return json({ packages: st.pkgs, version: st.version });
  }
  if (p === "/api/admin/cohorts") return json({ cohorts: [] });
  if (p === "/api/admin/courses") return json(courses);
  if (p === "/api/courses") return json(courses);
  if (p === "/api/course-seats/me") { st.seatsGets++; return json({ seats: st.seats }); }
  const mm = p.match(/^\/api\/course-seats\/(\d+)\/redeem$/);
  if (mm && m === "POST") {
    st.redeems.push({ id: Number(mm[1]), ...body });
    if (body.cohortId === 1) return json({ message: "full" }, 409);
    st.seats = st.seats.map(s => ({ ...s, status: "redeemed", registrationId: "r9" }));
    st.regs = [{ id: "r9", cohortId: 3, courseSlug: "ai-staff-gorkbot", courseTitle: "AI 超級主理人", cohortName: "梯次 3", location: "Zoom", deliveryMode: "live", sessions: [], status: "confirmed", paymentStatus: "paid", amountTwd: 0, expiresAt: null, createdAt: "2099-01-02T00:00:00Z", needsReview: false }];
    return json({ registrationId: "r9" });
  }
  if (p === "/api/cohorts") return json({ cohorts: [cohort(1, "live"), cohort(2, "physical"), cohort(3, "live"), cohort(4, "live", 0)] });
  if (p === "/api/cohort-registrations/me") { st.regsGets++; return json({ registrations: st.regs }); }
  return json(m === "GET" ? [] : {});
}
async function page(path) {
  const pg = await browser.newPage();
  await pg.setViewport({ width: 1280, height: 1000 });
  await pg.setRequestInterception(true);
  pg.on("request", r => void Promise.resolve(handler(r)).catch(() => {}));
  pg.on("pageerror", e => errors.push(e.message));
  await pg.goto(`${baseUrl}${path}`, { waitUntil: "networkidle0" });
  return pg;
}
const setVal = async (pg, sel, v) => { await pg.click(sel, { clickCount: 3 }); await pg.keyboard.press("Backspace"); await pg.type(sel, v); };

try {
  // Admin price config: two prices per mode, active flags, version on PUT, 409 reload.
  const a = await page("/admin/courses?course=ai-staff-gorkbot&tab=sales");
  await a.waitForSelector('[data-testid="input-staff-live-new"]');
  assert.match(await a.$eval('[data-testid="panel-staff-packages"]', e => e.textContent), /不保留任何梯次日期/);
  await setVal(a, '[data-testid="input-staff-live-new"]', "8000");
  await setVal(a, '[data-testid="input-staff-live-alumni"]', "6000");
  await a.click('[data-testid="checkbox-staff-live-active"]');
  await a.click('[data-testid="button-save-staff-packages"]');
  await a.waitForFunction(() => document.body.innerText.includes("已被其他人修改"));
  assert.equal(st.puts[0].version, 3);
  // Reload restored server state; re-enter and save with refreshed version.
  await setVal(a, '[data-testid="input-staff-live-new"]', "8000");
  await setVal(a, '[data-testid="input-staff-live-alumni"]', "6000");
  if (!(await a.$eval('[data-testid="checkbox-staff-live-active"]', e => e.checked))) await a.click('[data-testid="checkbox-staff-live-active"]');
  await a.click('[data-testid="button-save-staff-packages"]');
  await a.waitForFunction(() => document.body.innerText.includes("已儲存套裝價格"));
  const put = st.puts[1];
  assert.equal(put.version, 4);
  assert.deepEqual(put.packages.map(x => x.deliveryMode), ["physical", "live"]);
  assert.deepEqual(put.packages[1], { deliveryMode: "live", newStudentPriceTwd: 8000, alumniPriceTwd: 6000, isActive: true });
  assert.deepEqual(put.packages[0], { deliveryMode: "physical", newStudentPriceTwd: 0, alumniPriceTwd: 0, isActive: false });
  // Activation guard: zero prices cannot be activated.
  const putsBefore = st.puts.length;
  await a.click('[data-testid="checkbox-staff-physical-active"]');
  await a.click('[data-testid="button-save-staff-packages"]');
  await a.waitForFunction(() => document.body.innerText.includes("啟用前新學員價與學員價都必須大於 0"));
  assert.equal(st.puts.length, putsBefore);
  console.log("PASS admin staff package PUT with version + conflict reload + activation guard");
  await a.close();

  // Entitlement redemption: matching cohorts only, full handled, redeem then refetch.
  const s = await page("/my-cohorts");
  await s.waitForSelector('[data-testid="card-seat-7"] [data-testid="button-seat-cohort-7-3"]');
  assert.equal(await s.$('[data-testid="button-seat-cohort-7-2"]'), null, "physical cohort hidden for live seat");
  assert.equal(await s.$eval('[data-testid="button-seat-cohort-7-4"]', e => e.disabled), true, "full cohort disabled");
  assert.ok(await s.$('[data-testid="link-staff-package-register"]'), "staff course routes to package sales page");
  assert.equal(await s.$('a[href*="/physical-class?courseSlug=ai-staff-gorkbot"]'), null, "no old per-cohort charging link for staff");
  await s.click('[data-testid="button-seat-cohort-7-1"]');
  await s.click('[data-testid="button-redeem-seat-7"]');
  await s.waitForFunction(() => document.body.innerText.includes("剛額滿"));
  const seatsBefore = st.seatsGets, regsBefore = st.regsGets;
  await s.waitForSelector('[data-testid="button-seat-cohort-7-3"]');
  await s.click('[data-testid="button-seat-cohort-7-3"]');
  await s.click('[data-testid="button-redeem-seat-7"]');
  await s.waitForSelector('[data-testid="registration-r9"]');
  assert.deepEqual(st.redeems, [{ id: 7, cohortId: 1 }, { id: 7, cohortId: 3 }]);
  assert.ok(st.seatsGets > seatsBefore && st.regsGets > regsBefore, "seats + registrations refetched");
  assert.equal(await s.$('[data-testid="card-seat-7"]'), null, "redeemed seat no longer offered");
  console.log("PASS seat redemption: matching filter, full/409 handling, refetch");
  await s.close();

  assert.deepEqual(errors, [], errors.join("\n"));
  console.log("staff package portal fixture passed");
} finally { await browser.close(); }
