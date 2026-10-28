// Mocked API browser regression for the AI 超級主理人 package flow.
// All /api/* calls are intercepted; nothing reaches backend or payment gateways.
// Run: node tests/staff-package.browser.test.mjs  (seminar-landing served on localhost:80)
import assert from "node:assert/strict";
import puppeteer from "puppeteer";

const base = process.env.COHORT_TEST_URL || "http://localhost:80";
const browser = await puppeteer.launch({ headless: true, executablePath: "/repl/tools/bin/chromium", args: ["--no-sandbox"] });
const cohort = (id, deliveryMode, location) => ({
  id, courseSlug: "ai-staff-gorkbot", courseTitle: "AI 超級主理人", name: `梯次 ${id}`, deliveryMode, location,
  status: "open", remainingSeats: 10, newStudentPriceTwd: 1, alumniPriceTwd: 1, priceTwd: 1,
  signupDeadline: "2099-01-01T00:00:00Z", sessions: [{ startsAt: "2099-02-01T01:30:00Z", endsAt: "2099-02-01T08:30:00Z" }],
});
const PKGS = [
  { planCode: "staff-physical", title: "實體套裝", deliveryMode: "physical", newStudentPriceTwd: 12000, alumniPriceTwd: 9000, isActive: true },
  { planCode: "staff-live", title: "直播套裝", deliveryMode: "live", newStudentPriceTwd: 8000, alumniPriceTwd: 6000, isActive: true },
];
const results = [];
async function test(name, fn) { await fn(); results.push(name); console.log("PASS", name); }

async function open(opts = {}) {
  const st = { loggedIn: !!opts.loggedIn, checkouts: [], pkgCalls: 0, errors: [] };
  const page = await browser.newPage();
  page.on("pageerror", e => st.errors.push(e.message));
  await page.setViewport({ width: 1280, height: 1000 });
  await page.setRequestInterception(true);
  page.on("request", r => {
    const u = new URL(r.url());
    if (!u.pathname.startsWith("/api/")) return r.continue();
    let status = 200, body = {};
    const p = u.pathname;
    if (p === "/api/auth/me") { status = st.loggedIn ? 200 : 401; body = st.loggedIn ? { name: "老學員", email: "alum@example.invalid" } : {}; }
    else if (p === "/api/auth/logout") { status = opts.logoutFails ? 500 : 200; if (!opts.logoutFails) st.loggedIn = false; }
    else if (p === "/api/auth/login") { st.loggedIn = true; body = { name: "老學員", email: "alum@example.invalid" }; }
    else if (p === "/api/staff-packages") { st.pkgCalls++; body = { packages: PKGS, isAlumni: st.loggedIn && opts.alumni !== false, monthlyLiveOffer: { planCode: "ai-staff-monthly-live-year", priceTwd: 3600, months: 12, isActive: opts.offerActive !== false } }; }
    else if (p === "/api/cohorts") body = { cohorts: [cohort(1, "live", "Zoom"), cohort(2, "physical", "台北教室"), cohort(3, "live", "Google Meet")] };
    else if (p === "/api/course-bundles/checkout") {
      const b = JSON.parse(r.postData());
      st.checkouts.push(b);
      // Different amount -> page must stop at confirmation, never auto-redirect.
      body = { bundleId: "b1", amountTwd: 1234, checkout: { type: "redirect", url: "about:blank" } };
    }
    return r.respond({ status, contentType: "application/json", body: JSON.stringify(body) });
  });
  await page.goto(`${base}/physical-classes/register?courseSlug=ai-staff-gorkbot${opts.offer ? "&offer=monthly-live" : ""}`, { waitUntil: "networkidle0" });
  return { page, st };
}
const text = (page, sel) => page.$eval(sel, e => e.textContent);
async function fillAndPay(page, newAccount) {
  if (newAccount) {
    await page.type('[data-testid="input-email"]', "new@example.invalid");
    await page.click('[data-testid="button-new-account"]');
    await page.waitForSelector('[data-testid="input-name"]');
    await page.type('[data-testid="input-name"]', "新學員");
    await page.type('[data-testid="input-new-password"]', "secret12");
  }
  await page.select('[data-testid="select-country"]', "+886");
  await page.type('[data-testid="input-phone"]', "0912345678");
  await page.click('[data-testid="radio-gateway-stripe"]');
  await page.click('[data-testid="checkbox-agree"]');
  await page.click('[data-testid="button-pay"]');
  await page.waitForSelector('[data-testid="staff-requote"]');
}

try {
  await test("alumni price stays hidden until portal login returns to registration", async () => {
    const { page } = await open();
    assert.doesNotMatch(await text(page, '[data-testid="button-package-physical"]'), /9,000/);
    assert.doesNotMatch(await text(page, '[data-testid="button-package-live"]'), /6,000/);
    await page.click('[data-testid="link-alumni-login"]');
    await page.waitForSelector('input[type="email"]');
    await page.type('input[type="email"]', 'alum@example.invalid');
    await page.type('input[type="password"]', 'secret12');
    await page.click('button[type="submit"]');
    await page.waitForFunction(() => location.pathname === '/physical-classes/register');
    await page.waitForFunction(() => document.querySelector('[data-testid="button-package-physical"]')?.textContent.includes('9,000'));
    assert.match(await text(page, '[data-testid="button-package-live"]'), /6,000/);
    assert.match(page.url(), /courseSlug=ai-staff-gorkbot/);
    await page.close();
  });
  await test("logged-in non-student still cannot see alumni prices", async () => {
    const { page } = await open({ loggedIn: true, alumni: false });
    assert.doesNotMatch(await text(page, '[data-testid="button-package-physical"]'), /9,000/);
    assert.doesNotMatch(await text(page, '[data-testid="button-package-live"]'), /6,000/);
    await page.close();
  });
  await test("live/physical selection uses package prices, not cohort prices", async () => {
    const { page, st } = await open();
    await page.click('[data-testid="button-package-live"]');
    assert.match(await text(page, '[data-testid="text-expected-amount"]'), /8,000/);
    await page.click('[data-testid="button-package-physical"]');
    assert.match(await text(page, '[data-testid="text-expected-amount"]'), /12,000/);
    assert.deepEqual(st.errors, []);
    await page.close();
  });

  await test("deferred checkout omits cohortId", async () => {
    const { page, st } = await open();
    await page.click('[data-testid="button-package-live"]');
    await page.click('[data-testid="button-timing-later"]');
    assert.match(await text(page, '[data-testid="staff-summary"]'), /付款後於學員後台選擇/);
    await fillAndPay(page, true);
    assert.equal(st.checkouts.length, 1);
    const b = st.checkouts[0];
    assert.equal(b.items.length, 1);
    assert.equal(b.items[0].planCode, "staff-live");
    assert.equal("cohortId" in b.items[0], false);
    assert.equal(b.gateway, "stripe");
    assert.equal(b.phone, "+886 912345678");
    assert.equal(page.url().includes("about:blank"), false, "requote must not redirect");
    await page.close();
  });

  await test("immediate choice lists only matching cohorts and sends cohortId", async () => {
    const { page, st } = await open();
    await page.click('[data-testid="button-package-live"]');
    await page.click('[data-testid="button-timing-now"]');
    await page.waitForSelector('[data-testid="button-cohort-1"]');
    assert.ok(await page.$('[data-testid="button-cohort-3"]'));
    assert.equal(await page.$('[data-testid="button-cohort-2"]'), null);
    await page.click('[data-testid="button-package-physical"]');
    await page.waitForSelector('[data-testid="button-cohort-2"]');
    assert.equal(await page.$('[data-testid="button-cohort-1"]'), null);
    await page.click('[data-testid="button-cohort-2"]');
    assert.match(await text(page, '[data-testid="staff-summary"]'), /梯次 2/);
    await fillAndPay(page, true);
    assert.deepEqual(st.checkouts[0].items, [{ planCode: "staff-physical", cohortId: 2 }]);
    await page.close();
  });

  await test("alumni price applies after login refetch", async () => {
    const { page, st } = await open();
    await page.click('[data-testid="button-package-physical"]');
    assert.match(await text(page, '[data-testid="text-expected-amount"]'), /12,000/);
    const before = st.pkgCalls;
    await page.type('[data-testid="input-email"]', "alum@example.invalid");
    await page.click('[data-testid="button-have-account"]');
    await page.type('[data-testid="input-login-password"]', "secret12");
    await page.click('[data-testid="button-login"]');
    await page.waitForFunction(() => document.querySelector('[data-testid="button-package-physical"]'));
    await page.click('[data-testid="button-package-physical"]');
    await page.waitForFunction(() => document.querySelector('[data-testid="text-expected-amount"]')?.textContent.includes("9,000"));
    assert.ok(st.pkgCalls > before, "packages refetched after login");
    await page.click('[data-testid="button-timing-later"]');
    await fillAndPay(page, false);
    assert.equal(st.checkouts[0].password, undefined);
    assert.equal(st.checkouts[0].email, "alum@example.invalid");
    await page.close();
  });

  await test("status page shows pending free date selection for seatDeliveryMode item", async () => {
    const page = await browser.newPage();
    await page.setRequestInterception(true);
    page.on("request", r => {
      const u = new URL(r.url());
      if (!u.pathname.startsWith("/api/")) return r.continue();
      const body = u.pathname === "/api/course-bundles/b1/status" ? { bundle: { bundleId: "b1", status: "confirmed", paymentStatus: "paid", amountTwd: 8000,
        items: [{ planCode: "staff-live", seatDeliveryMode: "live", courseTitle: "AI 超級主理人", planTitle: "直播套裝", cohort: null }] } } : {};
      return r.respond({ contentType: "application/json", body: JSON.stringify(body) });
    });
    await page.goto(`${base}/physical-class/status?bundleId=b1`, { waitUntil: "networkidle0" });
    const t = await text(page, '[data-testid="staff-pending-date"]');
    assert.match(t, /上課日期尚未選擇/);
    assert.match(t, /上架進度/);
    assert.match(t, /直播課/);
    assert.ok(await page.$('[data-testid="staff-pending-date"] a[href="/student-portal/my-cohorts"]'));
    assert.doesNotMatch(await page.$eval("body", e => e.textContent), /純線上/);
    await page.close();
  });
  await test("failed logout keeps identity and surfaces error", async () => {
    const { page } = await open({ loggedIn: true, logoutFails: true });
    await page.click('[data-testid="button-switch-account"]');
    await page.waitForSelector('[data-testid="text-error"]');
    assert.match(await text(page, '[data-testid="text-error"]'), /登出失敗/);
    assert.ok(await page.$('[data-testid="button-switch-account"]'), "still shows logged-in user");
    await page.close();
    const ok = await open({ loggedIn: true });
    await ok.page.click('[data-testid="button-switch-account"]');
    await ok.page.waitForSelector('[data-testid="input-email"]');
    await ok.page.close();
  });
  await test("annual live add-on adds second item and +3600", async () => {
    const { page, st } = await open();
    await page.click('[data-testid="button-package-live"]');
    await page.click('[data-testid="button-timing-later"]');
    await page.click('[data-testid="checkbox-addon-monthly-live"]');
    assert.match(await text(page, '[data-testid="text-expected-amount"]'), /11,600/);
    await fillAndPay(page, true);
    assert.deepEqual(st.checkouts[0].items, [{ planCode: "staff-live" }, { planCode: "ai-staff-monthly-live-year" }]);
    assert.deepEqual(st.errors, []);
    await page.close();
  });
  await test("alumni can buy only the annual live plan", async () => {
    const { page, st } = await open({ loggedIn: true, offer: true });
    await page.waitForSelector('[data-testid="monthly-live-offer"]');
    assert.match(await text(page, '[data-testid="text-expected-amount"]'), /3,600/);
    await fillAndPay(page, false);
    assert.deepEqual(st.checkouts[0].items, [{ planCode: "ai-staff-monthly-live-year" }]);
    await page.close();
  });
  await test("annual-only page blocks guests and non-alumni", async () => {
    const g = await open({ offer: true });
    await g.page.waitForSelector('[data-testid="text-need-login"]');
    assert.equal(await g.page.$('[data-testid="input-name"]'), null);
    await g.page.close();
    const n = await open({ loggedIn: true, offer: true, alumni: false });
    await n.page.waitForSelector('[data-testid="text-not-alumni"]');
    assert.ok(await n.page.$eval('[data-testid="button-pay"]', e => e.disabled));
    await n.page.close();
  });
  console.log(`\n${results.length} passed`);
} finally { await browser.close(); }
