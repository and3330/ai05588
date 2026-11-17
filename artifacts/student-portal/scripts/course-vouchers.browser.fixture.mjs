// Mocked browser fixture: 選課券 student list/history/redeem, admin list + issue (fail, same-key retry, success), plan seatDeliveryMode config.
// Every /api/* request is intercepted; no backend, DB or real-data writes.
// Run: node scripts/course-vouchers.browser.fixture.mjs  (portal served at 127.0.0.1:80/student-portal)
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import puppeteer from "puppeteer";

const baseUrl = (process.env.STUDENT_PORTAL_E2E_URL || "http://127.0.0.1:80/student-portal").replace(/\/+$/, "");
const browser = await puppeteer.launch({ headless: true, executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || "/repl/tools/bin/chromium", args: ["--no-sandbox"] });
const results = [];
const seat = (o) => ({ bundleId: null, courseId: 30, courseSlug: "fx-course", courseTitle: "Fixture 課程", deliveryMode: "physical", createdAt: "2025-07-15T03:12:00.000Z", source: "purchase", registrationId: null, ...o });
const cohort = (id, remainingSeats = 5) => ({ id, courseId: 30, courseSlug: "fx-course", courseTitle: "Fixture 課程", name: `梯次 ${id}`, deliveryMode: "physical", location: "台北", status: "open", capacity: 10, remainingSeats, confirmedCount: 0, heldCount: 0, newStudentPriceTwd: 1, alumniPriceTwd: 1, priceTwd: 1, version: 1, signupDeadline: "2099-06-01T00:00:00Z", sessions: [{ startsAt: "2099-07-01T01:00:00Z", endsAt: "2099-07-01T08:00:00Z" }] });
const deps = (o = {}) => ({ purchaseCount: 0, orderCount: 0, bundleCount: 0, registrationCount: 0, seatCount: 0, entitlementCount: 0, pendingCount: 0, legacyUnsnapshottedCount: 0, hasReferences: false, rightsLocked: false, ...o });
const basePlan = { productId: 10, description: null, originalPrice: null, badge: null, features: [], welcomeEmailTemplateCode: null, sortOrder: 1, allowPhysicalAddon: true, allowedServiceIds: [], isActive: true, paidCount: 0 };

const st = {
  seats: [
    seat({ id: "s-avail", expiresAt: "2099-07-14T15:59:59.000Z", status: "available" }),
    seat({ id: "s-legacy", expiresAt: null, status: "available", deliveryMode: "live", createdAt: "2024-11-02T08:40:00.000Z" }),
    seat({ id: "s-used", expiresAt: "2099-03-01T15:59:59.000Z", status: "redeemed", registrationId: "r1", source: "admin" }),
    seat({ id: "s-exp", expiresAt: "2025-05-20T15:59:59.000Z", status: "expired" }),
  ],
  redeems: [], issues: [], issueFailOnce: true, vouchers: [], puts: [],
  adminBookings: [], adminBookFailOnce: true, adminCohortReads: 0, noAdminCohorts: false,
};
st.vouchers = st.seats.map((s) => ({ ...s, name: "林育萱", email: "yuhsuan@example.tw", issuedByActorId: s.source === "admin" ? 3 : null, reason: s.source === "admin" ? "停電補發" : null }));
const products = [{ id: 10, slug: "fx", title: "Fixture", subtitle: null, brandColor: "violet", targetCount: 1, baseCount: 0, deadline: "2099-12-31T00:00:00.000Z", originalPrice: 0, currency: "TWD", isActive: true, realCount: 0, currentCount: 0, plans: [
  { ...basePlan, id: 201, code: "fx-open", title: "可設定方案", price: 12000, grantsCourseCodes: ["fx-course", "ai-video"], includesPhysicalClass: false, seatDeliveryMode: null, dependencies: deps() },
  { ...basePlan, id: 202, code: "fx-locked", title: "已鎖定方案", price: 9000, grantsCourseCodes: ["fx-course"], includesPhysicalClass: true, seatDeliveryMode: "live", dependencies: deps({ orderCount: 2, rightsLocked: true, hasReferences: true }) },
] }];

function handler(req) {
  const u = new URL(req.url());
  if (!u.pathname.startsWith("/api/")) return req.continue();
  const p = u.pathname, m = req.method();
  const json = (v, status = 200) => req.respond({ status, contentType: "application/json", body: JSON.stringify(v) });
  const body = req.postData() ? JSON.parse(req.postData()) : undefined;
  if (p === "/api/auth/me") return json({ id: 1, name: "Admin", email: "a@example.test", role: "admin", credits: 0, courseTier: "full" });
  if (p === "/api/courses") return json([{ id: 30, slug: "fx-course", title: "Fixture 課程", enrolled: true }]);
  if (p === "/api/course-seats/me") return json({ seats: st.seats });
  const rm = p.match(/^\/api\/course-seats\/([^/]+)\/redeem$/);
  if (rm && m === "POST") {
    st.redeems.push({ id: decodeURIComponent(rm[1]), ...body });
    return new Promise((r) => setTimeout(r, 600)).then(() => {
      st.seats = st.seats.map((s) => (s.id === rm[1] ? { ...s, status: "redeemed", registrationId: "r9" } : s));
      return json({ registrationId: "r9" });
    });
  }
  if (p === "/api/cohorts") return json({ cohorts: [cohort(1), cohort(2, 0), {...cohort(3),deliveryMode:"live"}, {...cohort(4),courseSlug:"other-course"}] });
  if (p === "/api/admin/cohorts") {
    st.adminCohortReads++;
    return json({ cohorts: st.noAdminCohorts ? [] : [
      cohort(1), cohort(2, 0), { ...cohort(3), deliveryMode: "live" },
      { ...cohort(4), courseId: 31 }, { ...cohort(5), status: "closed" },
      { ...cohort(6), signupDeadline: "2000-01-01T00:00:00Z" },
    ] });
  }
  const adminBooking = p.match(/^\/api\/admin\/course-vouchers\/([^/]+)\/redeem$/);
  if (adminBooking && m === "POST") {
    st.adminBookings.push({ id: decodeURIComponent(adminBooking[1]), ...body });
    if (st.adminBookFailOnce) { st.adminBookFailOnce = false; return json({ message: "梯次已額滿，請選擇其他日期" }, 409); }
    return new Promise(resolve => setTimeout(resolve, 400)).then(() => {
      st.vouchers = st.vouchers.map(v => v.id === adminBooking[1] ? { ...v, status: "redeemed", registrationId: "admin-booking-fixture" } : v);
      return json({ registrationId: "admin-booking-fixture" });
    });
  }
  if (p === "/api/admin/course-vouchers/s-new/revoke" && m === "POST") {
    assert.equal(body.reason,"誤發收回");
    st.vouchers = st.vouchers.map(v=>v.id==="s-new"?{...v,status:"revoked",revokeReason:body.reason,revokedByActorId:1,revokedAt:new Date().toISOString()}:v);
    return json({voucher:st.vouchers.find(v=>v.id==="s-new")});
  }
  if (p === "/api/cohort-registrations/me") return json({ registrations: [] });
  if (p === "/api/admin/course-vouchers" && m === "GET") {
    const email = u.searchParams.get("email");
    assert.equal(u.searchParams.get("courseId"), "30");
    return json({ vouchers: st.vouchers.filter((v) => !email || v.email === email) });
  }
  if (p === "/api/admin/course-vouchers" && m === "POST") {
    st.issues.push(body);
    if (st.issueFailOnce) { st.issueFailOnce = false; return json({ message: "暫時無法補發" }, 503); }
    const v = seat({ id: "s-new", status: "available", source: "admin", deliveryMode: body.deliveryMode, expiresAt: "2099-08-01T15:59:59.000Z", createdAt: "2025-08-01T02:00:00.000Z" });
    st.vouchers.unshift({ ...v, name: "新學員", email: body.userEmail, issuedByActorId: 1, reason: body.reason });
    return json({ voucher: v });
  }
  if (p === "/api/admin/courses") return json([{ id: 30, slug: "fx-course", title: "Fixture 課程", subtitle: null, description: null, coverImageUrl: null, landingUrl: null, comingSoon: false, comingSoonMessage: null, sortOrder: 1, isActive: true, upsellPriceUsd: null, createdAt: "", updatedAt: "" }, { id: 31, slug: "ai-video", title: "AI Video" }]);
  if (p === "/api/admin/cohorts") return json({ cohorts: [] });
  if (p === "/api/admin/products") return json(products);
  if (p === "/api/admin/dual-course-offer") return json({ enabled: false, discountTwd: 0 });
  if (p === "/api/admin/services") return json({ services: [] });
  if (p === "/api/admin/service-purchases") return json({ purchases: [] });
  if (p === "/api/admin/email-templates") return json({ templates: [] });
  if (/^\/api\/admin\/courses\/\d+\/access-levels$/.test(p)) return json([]);
  const pm = p.match(/^\/api\/admin\/plans\/(\d+)$/);
  if (pm && m === "PUT") { st.puts.push({ id: Number(pm[1]), body }); return json({ id: Number(pm[1]) }); }
  if (/^\/api\/admin\/plans\/\d+\/services$/.test(p)) return json({ allowedServiceIds: [] });
  return json(m === "GET" ? [] : {});
}
async function open(path) {
  const pg = await browser.newPage();
  await pg.setViewport({ width: 1280, height: 1000 });
  await pg.setRequestInterception(true);
  pg.on("request", (r) => void Promise.resolve(handler(r)).catch(() => {}));
  pg.errors = [];
  pg.on("pageerror", (e) => pg.errors.push(e.message));
  await pg.goto(`${baseUrl}${path}`, { waitUntil: "networkidle0" });
  return pg;
}
const text = (pg, sel) => pg.$eval(sel, (el) => el.textContent);

try {
  // ---- Student: list, expiry, legacy, history, keyboard radio, single redeem ----
  {
    const pg = await open("/my-cohorts");
    await pg.waitForSelector('[data-testid="card-seat-s-avail"]');
    assert.match(await text(pg, "h1"), /選課與報名/);
    assert.match(await text(pg, "#seats-h"), /我的選課券/);
    assert.match(await text(pg, '[data-testid="text-voucher-count"]'), /可使用 2 張・歷史 2 張/);
    assert.match(await text(pg, '[data-testid="text-seat-expiry-s-avail"]'), /2099.*07.*14.*前有效（台北時間）/);
    assert.equal((await text(pg, '[data-testid="text-seat-expiry-s-legacy"]')).trim(), "原有名額依原權益保留");
    assert.ok(await pg.$('[data-testid="row-voucher-history-s-used"]'));
    assert.match(await text(pg, '[data-testid="row-voucher-history-s-used"]'), /已使用/);
    assert.match(await text(pg, '[data-testid="row-voucher-history-s-exp"]'), /已過期/);
    const nav = await pg.$$eval("nav a, nav span", (els) => els.map((e) => e.textContent));
    assert.ok(nav.some((t) => t?.includes("選課與報名")) && !nav.some((t) => t?.includes("我的實體課")), "nav renamed");
    results.push("student list/expiry Taipei/legacy text/history/nav: PASS");

    // keyboard: full cohort 2 is disabled; focus radio 1 via Tab target, Space selects
    assert.equal(await pg.$eval('[data-testid="button-seat-cohort-s-avail-2"]', (e) => e.disabled), true);
    assert.equal(await pg.$eval('[data-testid="button-seat-cohort-s-avail-1"]', (e) => e.tabIndex), 0);
    await pg.focus('[data-testid="button-seat-cohort-s-avail-1"]');
    await pg.keyboard.press("Space");
    assert.equal(await pg.$eval('[data-testid="button-seat-cohort-s-avail-1"]', (e) => e.getAttribute("aria-checked")), "true");
    results.push("radio keyboard select + disabled full cohort: PASS");

    // double click redeem -> exactly one POST, no payment calls
    await pg.$eval('[data-testid="button-redeem-seat-s-avail"]', (b) => { b.click(); b.click(); });
    await pg.click('[data-testid="button-redeem-seat-s-avail"]').catch(() => {});
    await pg.waitForFunction(() => !document.querySelector('[data-testid="card-seat-s-avail"]'), { timeout: 8000 });
    assert.equal(st.redeems.length, 1, `exactly one redeem, got ${st.redeems.length}`);
    assert.deepEqual(st.redeems[0], { id: "s-avail", cohortId: 1 });
    // The card also disappears during the reload; wait for the settled result.
    await pg.waitForFunction(() => document.querySelector('[data-testid="text-voucher-count"]')?.textContent?.includes("可使用 1 張・歷史 3 張"), { timeout: 8000 });
    assert.match(await text(pg, '[data-testid="text-voucher-count"]'), /可使用 1 張・歷史 3 張/);
    assert.deepEqual(pg.errors, []);
    results.push("redeem once (no double submit), refreshes to history: PASS");
    await pg.close();
  }

  for (const width of [1280, 390]) {
    st.seats.push(seat({id:`s-any-${width}`,deliveryMode:"any",source:"admin",status:"available",expiresAt:"2099-08-01T00:00:00Z"}));
    const pg = await open("/my-cohorts");
    await pg.setViewport({width,height:844});
    const prefix = `button-seat-cohort-s-any-${width}-`;
    await pg.waitForSelector(`[data-testid="${prefix}3"]`);
    assert.ok(await pg.$(`[data-testid="${prefix}1"]`));
    assert.equal(await pg.$(`[data-testid="${prefix}4"]`), null);
    assert.match(await text(pg,`[data-testid="card-seat-s-any-${width}"]`),/通用（實體／直播）/);
    await pg.focus(`[data-testid="${prefix}3"]`);
    await pg.keyboard.press("Space");
    await pg.click(`[data-testid="button-redeem-seat-s-any-${width}"]`);
    await pg.waitForFunction(id => !document.querySelector(`[data-testid="card-seat-${id}"]`),{},`s-any-${width}`);
    assert.deepEqual(st.redeems.at(-1),{id:`s-any-${width}`,cohortId:3});
    assert.deepEqual(pg.errors,[]);
    await pg.close();
    results.push(`universal voucher both modes, course filter, keyboard redemption ${width}px: PASS`);
  }

  // ---- Admin: list, search, issue fail + same-key retry + success ----
  {
    const pg = await open("/admin/courses?course=fx-course&tab=cohorts");
    await pg.waitForSelector('[data-testid="table-vouchers"]');
    assert.equal((await pg.$$('[data-testid^="row-voucher-"]')).length, 4);
    assert.match(await text(pg, '[data-testid="row-voucher-s-legacy"]'), /原有名額依原權益保留/);
    await pg.type('[data-testid="input-issue-email"]', "new@example.tw");
    await pg.click('[data-testid="radio-issue-mode-any"]');
    await pg.type('[data-testid="input-issue-reason"]', "梯次取消補償");
    await pg.click('[data-testid="button-issue-voucher"]');
    await pg.waitForSelector('[data-testid="confirm-issue-voucher"]');
    assert.equal(st.issues.length, 0, "confirm before POST");
    await pg.click('[data-testid="button-confirm-issue"]');
    await pg.waitForSelector('[data-testid="error-issue-voucher"]');
    assert.match(await text(pg, '[data-testid="error-issue-voucher"]'), /暫時無法補發/);
    await pg.click('[data-testid="button-confirm-issue"]');
    await pg.waitForSelector('[data-testid="status-issue-voucher"]');
    assert.equal(st.issues.length, 2);
    assert.equal(st.issues[0].requestKey, st.issues[1].requestKey, "retry reuses requestKey");
    assert.match(st.issues[0].requestKey, /^[0-9a-f-]{36}$/);
    assert.deepEqual({ ...st.issues[1], requestKey: undefined }, { courseId: 30, userEmail: "new@example.tw", deliveryMode: "any", reason: "梯次取消補償", requestKey: undefined });
    await pg.waitForSelector('[data-testid="row-voucher-s-new"]');
    results.push("admin issue: confirm, fail, same-requestKey retry, success, list refresh: PASS");
    assert.equal(await pg.$('[data-testid="button-revoke-s-used"]'),null);
    await pg.click('[data-testid="button-revoke-s-new"]');
    await pg.type('#voucher-revoke-reason',"誤發收回");
    await pg.$eval('#voucher-revoke-reason',el=>el.closest('form').requestSubmit());
    await pg.waitForFunction(()=>document.querySelector('[data-testid="row-voucher-s-new"]')?.textContent.includes("已收回"));
    assert.match(await text(pg,'[data-testid="row-voucher-s-new"]'),/誤發收回/);
    assert.equal(await pg.$('[data-testid="button-revoke-s-new"]'),null);
    results.push("admin revoke confirmation, retained audit, no revoke for redeemed: PASS");

    await pg.type('[data-testid="input-voucher-email-search"]', "nobody@example.tw");
    await pg.click('[data-testid="button-voucher-search"]');
    await pg.waitForSelector('[data-testid="text-vouchers-empty"]');
    assert.deepEqual(pg.errors, []);
    results.push("admin exact email search empty state: PASS");
    await pg.close();
  }

  // ---- Admin booking: physical only, confirmation, error refresh, keyboard and single POST ----
  for (const width of [390, 1280]) {
    st.vouchers = st.vouchers.map(v => v.id === "s-avail" ? { ...v, status: "available", registrationId: null } : v);
    const pg = await open("/admin/courses?course=fx-course&tab=cohorts");
    await pg.setViewport({ width, height: 1000 });
    await pg.waitForSelector('[data-testid="button-book-s-avail"]');
    assert.equal(await pg.$('[data-testid="button-book-s-legacy"]'), null, "live-only voucher has no physical booking button");
    assert.equal(await pg.$('[data-testid="button-book-s-exp"]'), null);
    assert.equal(await pg.$('[data-testid="button-book-s-new"]'), null, "revoked voucher cannot be booked");
    await pg.click('[data-testid="button-book-s-avail"]');
    await pg.waitForSelector('[data-testid="select-admin-voucher-cohort"]:not([disabled])');
    assert.equal(await pg.evaluate(() => document.activeElement.id), "admin-voucher-booking-title");
    const values = await pg.$$eval('[data-testid="select-admin-voucher-cohort"] option', els => els.map(e => e.value));
    assert.deepEqual(values, ["", "1"], "only same-course open physical class with capacity before deadline");
    const confirm = '[data-testid="button-confirm-admin-voucher-booking"]';
    assert.equal(await pg.$eval(confirm, el => el.disabled), true);
    await pg.select('[data-testid="select-admin-voucher-cohort"]', "1");
    assert.match(await text(pg, '[data-testid="admin-voucher-cohort-summary"]'), /台北.*2099/s);
    await pg.type('[data-testid="input-admin-voucher-booking-reason"]', "學員委託客服代選");
    if (process.env.VOUCHER_SCREENSHOT_DIR) {
      await mkdir(process.env.VOUCHER_SCREENSHOT_DIR, { recursive: true });
      await pg.$eval('[data-testid="form-admin-voucher-booking"]', el => el.scrollIntoView({ block: "center" }));
      await pg.screenshot({ path: `${process.env.VOUCHER_SCREENSHOT_DIR}/admin-voucher-booking-${width}.png` });
    }
    const before = st.adminBookings.length;
    if (width === 390) {
      await pg.focus(confirm); await pg.keyboard.press("Enter");
      await pg.waitForFunction(() => document.querySelector('[data-testid="form-admin-voucher-booking"] [role="alert"]')?.textContent.includes("額滿"));
      await pg.waitForSelector('[data-testid="select-admin-voucher-cohort"]:not([disabled])');
      assert.equal(st.adminBookings.length, before + 1);
      assert.equal(await pg.$eval('[data-testid="input-admin-voucher-booking-reason"]', el => el.value), "學員委託客服代選");
      await pg.select('[data-testid="select-admin-voucher-cohort"]', "1");
    }
    const reads = st.adminCohortReads, requests = st.adminBookings.length;
    const refreshed = pg.waitForResponse(response => new URL(response.url()).pathname === "/api/admin/cohorts");
    await pg.focus(confirm); await pg.keyboard.press("Enter");
    await pg.keyboard.press("Enter");
    await pg.waitForFunction(() => document.querySelector('[role="status"]')?.textContent.includes("名額已扣除"));
    await pg.waitForFunction(() => !document.querySelector('[data-testid="button-book-s-avail"]'));
    assert.equal(st.adminBookings.length, requests + 1, "duplicate submit blocked");
    assert.deepEqual(st.adminBookings.at(-1), { id: "s-avail", cohortId: 1, reason: "學員委託客服代選" });
    await refreshed;
    assert.ok(st.adminCohortReads > reads, "sibling class counts refreshed");
    assert.match(await text(pg, '[data-testid="row-voucher-s-avail"]'), /已使用/);
    await pg.reload({ waitUntil: "networkidle0" });
    await pg.waitForSelector('[data-testid="row-voucher-s-avail"]');
    assert.equal(await pg.$('[data-testid="button-book-s-avail"]'), null, "reload keeps used state");
    assert.deepEqual(pg.errors, []);
    results.push(`admin physical booking filters, confirmation, keyboard, refresh, reload ${width}px: PASS`);
    await pg.close();
  }
  {
    st.noAdminCohorts = true;
    st.vouchers = st.vouchers.map(v => v.id === "s-avail" ? { ...v, status: "available", registrationId: null } : v);
    const pg = await open("/admin/courses?course=fx-course&tab=cohorts");
    await pg.waitForSelector('[data-testid="button-book-s-avail"]');
    await pg.click('[data-testid="button-book-s-avail"]');
    await pg.waitForFunction(() => document.querySelector('[data-testid="form-admin-voucher-booking"]')?.textContent.includes("目前沒有開放報名"));
    assert.equal(await pg.$eval('[data-testid="button-confirm-admin-voucher-booking"]', el => el.disabled), true);
    const before = st.adminBookings.length;
    await pg.evaluate(() => [...document.querySelectorAll('[data-testid="form-admin-voucher-booking"] button')].find(e => e.textContent === "取消").click());
    assert.equal(await pg.$('[data-testid="form-admin-voucher-booking"]'), null);
    assert.equal(st.adminBookings.length, before);
    st.noAdminCohorts = false;
    results.push("admin empty class list and cancel never consume voucher: PASS");
    await pg.close();
  }

  // ---- Plan config ----
  {
    const pg = await open("/admin/products");
    await pg.waitForSelector('[data-testid="button-edit-plan-201"]');
    await pg.click('[data-testid="button-edit-plan-201"]');
    await pg.waitForSelector('[data-testid="select-plan-seat-delivery-mode"]');
    const opts = await pg.$$eval('[data-testid="select-plan-seat-delivery-mode"] option', (os) => os.map((o) => o.textContent));
    assert.deepEqual(opts, ["選課券：無", "選課券：實體", "選課券：直播"]);
    await pg.select('[data-testid="select-plan-seat-delivery-mode"]', "physical");
    assert.equal(await pg.$eval('[data-testid="checkbox-plan-includes-physical-class"]', (e) => e.checked), true, "voucher forces includes class");
    await pg.click('[data-testid="button-save-plan"]');
    await pg.waitForSelector('[data-testid="plan-physical-class-error"]');
    assert.match(await text(pg, '[data-testid="plan-physical-class-error"]'), /剛好授課一個/);
    assert.equal(st.puts.length, 0, "blocked: two course codes");
    assert.match(await text(pg, '[data-testid="plan-physical-class-error"]'), /跨課程套裝不可發選課券/);
    await pg.click('[data-testid="checkbox-plan-course-ai-video"]');
    assert.match(await text(pg, '[data-testid="plan-summary"]'), /Fixture 課程」整門課程/);
    assert.match(await text(pg, '[data-testid="plan-summary"]'), /實體選課券，付款後效期一年/);
    await pg.click('[data-testid="button-save-plan"]');
    await pg.waitForFunction(() => !document.querySelector('[role="dialog"]'));
    assert.equal(st.puts.at(-1).body.seatDeliveryMode, "physical");
    assert.equal(st.puts.at(-1).body.includesPhysicalClass, true);
    assert.deepEqual(st.puts.at(-1).body.grantsCourseCodes, ["fx-course"]);
    results.push("plan: select labels, 1-course rule, saves seatDeliveryMode physical: PASS");

    await pg.waitForSelector('[data-testid="button-edit-plan-202"]');
    await pg.click('[data-testid="button-edit-plan-202"]');
    await pg.waitForSelector('[data-testid="select-plan-seat-delivery-mode"]');
    assert.equal(await pg.$eval('[data-testid="select-plan-seat-delivery-mode"]', (e) => e.disabled), true);
    assert.equal(await pg.$eval('[data-testid="select-plan-seat-delivery-mode"]', (e) => e.value), "live");
    await pg.click('[data-testid="button-save-plan"]');
    await pg.waitForFunction(() => !document.querySelector('[role="dialog"]'));
    assert.equal("seatDeliveryMode" in st.puts.at(-1).body, false, "locked plan never sends delivery mode");
    assert.deepEqual(pg.errors, []);
    results.push("plan: locked plan mode disabled and omitted from PUT: PASS");
    await pg.close();
  }
  console.log(results.join("\n"));
  console.log(`Course voucher fixture passed (${results.length} checks).`);
} finally {
  await browser.close();
}
