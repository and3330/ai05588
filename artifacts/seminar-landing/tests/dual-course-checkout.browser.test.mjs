// Mocked browser tests for the dual-course checkout. No real payments or data.
import assert from "node:assert/strict";
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import puppeteer from "puppeteer";

const publicDir = new URL("../dist/public/", import.meta.url).pathname;
const mime = { ".css": "text/css", ".html": "text/html", ".js": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2" };
const server = await new Promise((resolve) => {
  const s = createServer((req, res) => {
    const rel = normalize(new URL(req.url || "/", "http://x").pathname).replace(/^[/\\]+/, "") || "index.html";
    const c = join(publicDir, rel);
    const f = existsSync(c) && statSync(c).isFile() ? c : join(publicDir, "index.html");
    res.writeHead(200, { "content-type": mime[extname(f)] || "application/octet-stream" });
    createReadStream(f).pipe(res);
  });
  s.listen(0, "127.0.0.1", () => resolve(s));
});
const origin = `http://127.0.0.1:${server.address().port}`;

const catalog = {
  vibecoding: [
    { id: 1, code: "vibe-online", title: "Vibe online", description: null, price: 12000, features: [], allowedServiceIds: [81], grantsCourseCodes: ["vibecoding"] },
    { id: 2, code: "vibe-physical", title: "Vibe physical", description: null, price: 18000, features: [], includesPhysicalClass: true, allowPhysicalAddon: false, grantsCourseCodes: ["vibecoding"] },
    { id: 3, code: "vibe-everything", title: "Vibe plus video", description: null, price: 25000, features: [], grantsCourseCodes: ["vibecoding", "ai-video"] },
  ],
  "ai-video": [
    { id: 4, code: "video-online", title: "Video online", description: null, price: 9000, features: [], grantsCourseCodes: ["ai-video"] },
    { id: 5, code: "video-physical", title: "Video physical", description: null, price: 15000, features: [], includesPhysicalClass: true, allowPhysicalAddon: false, grantsCourseCodes: ["ai-video"] },
  ],
};
let services81Price = 150000;
const cohort = (id, slug, seats, day = slug === "vibecoding" ? "01" : "08") => ({ id, courseSlug: slug, courseTitle: slug, name: `${slug} class ${id}`, location: "Taipei", priceTwd: 10000,
  remainingSeats: seats, status: "open", signupDeadline: "2099-01-01T00:00:00.000Z", sessions: [{ startsAt: `2099-02-${day}T01:00:00.000Z`, endsAt: `2099-02-${day}T04:00:00.000Z` }] });

async function open(browser, cap, opts = {}) {
  const page = await browser.newPage();
  await page.setViewport(opts.mobile ? { width: 390, height: 844 } : { width: 1280, height: 900 });
  await page.setRequestInterception(true);
  page.on("request", async (req) => {
    const url = new URL(req.url());
    const json = (b) => req.respond({ contentType: "application/json", body: JSON.stringify(b) });
    const m = url.pathname.match(/^\/api\/products\/(.+)$/);
    if (m) return json({ product: { slug: m[1], title: m[1], originalPrice: 30000, currency: "TWD", deadline: "2099-01-01" }, plans: catalog[m[1]] || [] });
    if (url.pathname === "/api/course-bundles/offer") { cap.offerCalls = (cap.offerCalls || 0) + 1; if (cap.offerFail && cap.offerCalls === 1) return req.respond({ status: 503, contentType: "application/json", body: JSON.stringify({ message: "offer down" }) }); return json(cap.offer ?? { enabled: true, discountTwd: 2000 }); }
    if (url.pathname === "/api/services") return json({ services: [{ id: 81, name: "Review", price: services81Price, currency: "TWD" }] });
    if (url.pathname === "/api/airwallex/status") return json({ available: false });
    if (url.pathname === "/api/cohorts") {
      const slug = url.searchParams.get("courseSlug");
      return json({ cohorts: [{ ...cohort(slug === "vibecoding" ? 701 : 702, slug, cap.noSeats ? 0 : 4, cap.sameTime ? "01" : undefined),
        ...(cap.newStudentPrice !== undefined ? { newStudentPriceTwd: cap.newStudentPrice, alumniPriceTwd: cap.alumniPrice ?? 8000 } : {}),
      }] });
    }
    if (url.pathname === "/api/course-bundles/checkout") {
      cap.body = JSON.parse(req.postData() || "{}");
      const itemPlans = cap.body.items.map(i => Object.values(catalog).flat().find(p => p.code === i.planCode));
      const online = itemPlans.reduce((n, p) => n + p.price, 0);
      const extras = cap.body.items.reduce((n, i, idx) => n + (i.cohortId && !itemPlans[idx].includesPhysicalClass ? cap.newStudentPrice ?? 10000 : 0) + (i.addonIds?.includes(81) ? services81Price / 100 : 0), 0);
      const amount = cap.omitAmount ? {} : { amountTwd: cap.serverAmount ?? online + extras - Math.min(cap.offer?.discountTwd ?? 2000, online) };
      const form = ["ecpay", "newebpay"].includes(cap.body.gateway);
      return json({ ...amount, ...(form
        ? { bundleId: "b-1", statusToken: "tok-1", type: "form", action: `${url.origin}/fixture-gateway`, fields: { TradeInfo: "fixture" }, checkout: { type: "form", action: `${url.origin}/fixture-gateway`, fields: { TradeInfo: "fixture" } } }
        : { bundleId: "b-1", statusToken: "tok-1", type: "redirect", url: `${url.origin}/fixture-gateway`, checkout: { type: "redirect", url: `${url.origin}/fixture-gateway` } }) });
    }
    if (url.pathname === "/api/course-bundles/b-1/status") {
      cap.statusToken = url.searchParams.get("token");
      return json({ bundle: { id: "b-1", bundleId: "b-1", status: cap.bundleStatus === "pending" ? "held" : "confirmed", paymentStatus: cap.bundleStatus === "pending" ? "pending" : "paid", amountTwd: 31000, discountTwd: 2000,
        expiresAt: "2099-01-01T00:00:00.000Z", items: [
          { planCode: "vibe-physical", courseTitle: "Vibecoding", planTitle: "Vibe physical", onlineAmountTwd: 18000, includesPhysicalClass: true, cohort: { courseId: 1, courseSlug: "vibecoding", courseTitle: "Vibecoding", cohortName: "Taipei A", location: "Taipei", sessions: [] } },
          { planCode: "video-physical", courseTitle: "AI Video", planTitle: "Video physical", onlineAmountTwd: 15000, includesPhysicalClass: true, cohort: { courseId: 2, courseSlug: "ai-video", courseTitle: "AI Video", cohortName: "Taipei B", location: "Taipei", sessions: [] } },
        ] }, checkout: cap.bundleStatus === "pending" ? { type: "redirect", url: `${url.origin}/fixture-gateway` } : undefined });
    }
    if (url.pathname === "/fixture-gateway") { cap.dispatch = req.method(); return req.respond({ contentType: "text/html", body: "<p>fixture gateway</p>" }); }
    if (url.pathname.startsWith("/api/")) return json({});
    return req.continue();
  });
  await page.goto(`${origin}/course/vibecoding/checkout?mode=dual`, { waitUntil: "domcontentloaded" });
  if (opts.raw) return page;
  await page.waitForSelector('[data-testid="course-card-ai-video"] [role="radio"]');
  return page;
}
const clickText = (page, scope, text) => page.evaluate((scope, text) => {
  const el = [...document.querySelectorAll(`${scope} button, ${scope} label`)].find((e) => e.textContent?.includes(text));
  if (!el) throw new Error(`missing ${text}`); el.click();
}, scope, text);
const total = (page) => page.$eval('aside [data-testid="dual-total"]', (e) => e.textContent);
async function pick(page, slug, delivery, planTitle) {
  await clickText(page, `[data-testid="course-card-${slug}"]`, delivery === "physical" ? "線上 + 實體" : "純線上");
  if (planTitle) await clickText(page, `[data-testid="course-card-${slug}"]`, planTitle);
  if (delivery === "physical") {
    const sel = `[data-testid="course-card-${slug}"] select`;
    await page.waitForSelector(sel);
    const id = await page.$eval(sel, (s) => [...s.options].find((o) => o.value && !o.disabled)?.value || "");
    if (id) await page.select(sel, id);
  }
}
async function fillAndPay(page, gateway, option) {
  await page.type('input[aria-label="姓名"]', "Test Learner");
  await page.type('input[aria-label="Email"]', "learner@example.test");
  await page.select('select[aria-label="國碼"]', "+886");
  await page.type('input[aria-label="手機"]', "912345678");
  await page.type('input[aria-label="密碼"]', "secret123");
  await clickText(page, "form", "我同意服務條款");
  await page.evaluate(() => { const b = [...document.querySelectorAll("form input[type=checkbox]")]; b[b.length - 1].click(); });
  await clickText(page, "form", gateway);
  if (option) await page.evaluate((t) => [...document.querySelectorAll("form button[aria-pressed]")].find((b) => b.textContent?.trim() === t).click(), option);
  await page.evaluate(() => document.querySelector('[data-testid="dual-checkout"] form button[type=submit]').click());
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const twd = (n) => `TWD ${n.toLocaleString("zh-TW")}`;

const browser = await puppeteer.launch({ headless: true, executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || "/repl/tools/bin/chromium", args: ["--no-sandbox"] });
try {
  // Four combinations, totals and single discount.
  const combos = [["online", "Vibe online", "online", 12000 + 9000], ["online", "Vibe online", "physical", 12000 + 15000],
    ["physical", null, "online", 18000 + 9000], ["physical", null, "physical", 18000 + 15000]];
  for (const [vd, vt, ad, gross] of combos) {
    const cap = {}; const page = await open(browser, cap);
    await pick(page, "vibecoding", vd, vt); await pick(page, "ai-video", ad, ad === "online" ? null : null);
    await wait(150);
    assert.equal(await total(page), twd(gross - 2000), `${vd}/${ad}`);
    assert.equal((await page.$$('aside [data-testid="dual-discount"]')).length, 1);
    await fillAndPay(page, "信用卡一次付清");
    await page.waitForFunction(() => document.body.textContent?.includes("fixture gateway"));
    assert.equal(cap.body.items.length, 2);
    assert.equal(cap.body.items[0].cohortId, vd === "physical" ? 701 : undefined);
    assert.equal(cap.body.items[1].cohortId, ad === "physical" ? 702 : undefined);
    assert.equal(cap.body.partnerCode, undefined);
    await page.close();
  }

  // Both noninclusive courses can optionally add seats. Old plan/cohort rows
  // default to allowed/TWD 10,000, and every gateway retains seats + services.
  for (const [label, gw, opt] of [["信用卡一次付清", "stripe"], ["綠界信用卡分期", "ecpay", "3 期"], ["藍新金流", "newebpay", "ATM 轉帳"], ["Airwallex", "airwallex"], ["Pay4U 分期", "pay4u", "3 期"]]) {
    const cap = {}; const page = await open(browser, cap);
    await pick(page, "vibecoding", "online", "Vibe online"); await pick(page, "ai-video", "online");
    for (const [slug, id] of [["vibecoding", "701"], ["ai-video", "702"]]) {
      await page.waitForSelector(`[data-testid="course-card-${slug}"] select`);
      await page.select(`[data-testid="course-card-${slug}"] select`, id);
    }
    await clickText(page, '[data-testid="course-card-vibecoding"]', "Review");
    assert.equal(await total(page), twd(40500));
    const summary = await page.$eval('aside [data-testid="dual-summary"]', e => e.textContent);
    assert.equal((summary.match(/加購實體課/g) || []).length, 2);
    await fillAndPay(page, label, opt);
    await page.waitForFunction(() => document.body.textContent?.includes("fixture gateway"));
    assert.equal(cap.body.gateway, gw);
    assert.deepEqual(cap.body.items.map(i => i.cohortId), [701, 702]);
    assert.deepEqual(cap.body.items[0].addonIds, [81]);
    assert.equal(cap.dispatch, ["ecpay", "newebpay"].includes(gw) ? "POST" : "GET");
    assert.equal("isAlumni" in cap.body.items[0], false);
    await page.close();
  }

  // Optional configured pricing coexists with a package's zero seat surcharge,
  // even when that included package's allowPhysicalAddon flag is false.
  {
    const cap = { newStudentPrice: 12000, alumniPrice: 9000 }; const page = await open(browser, cap);
    await pick(page, "vibecoding", "online", "Vibe online"); await pick(page, "ai-video", "physical");
    await page.waitForSelector('[data-testid="course-card-vibecoding"] select');
    await page.select('[data-testid="course-card-vibecoding"] select', "701");
    assert.equal(await total(page), twd(37000));
    assert.match(await page.$eval('[data-testid="physical-addon-vibecoding"]', e => e.textContent), /TWD 12,000／已購課 TWD 9,000/);
    await fillAndPay(page, "信用卡一次付清");
    await page.waitForFunction(() => document.body.textContent?.includes("fixture gateway"));
    await page.close();
  }

  // A disabled optional plan hides the selector and clears an existing seat,
  // including reselecting the formerly allowed plan.
  {
    catalog.vibecoding.push({ ...catalog.vibecoding[0], id: 11, code: "no-seat", title: "No physical add-on", allowPhysicalAddon: false });
    const cap = {}; const page = await open(browser, cap);
    await pick(page, "vibecoding", "online", "Vibe online"); await pick(page, "ai-video", "online");
    await page.waitForSelector('[data-testid="course-card-vibecoding"] select');
    await page.select('[data-testid="course-card-vibecoding"] select', "701");
    assert.equal(await total(page), twd(29000));
    await clickText(page, '[data-testid="course-card-vibecoding"]', "No physical add-on");
    await page.waitForSelector('[data-testid="physical-addon-disabled-vibecoding"]');
    assert.equal(await page.$('[data-testid="course-card-vibecoding"] select'), null);
    assert.equal(await total(page), twd(19000));
    await clickText(page, '[data-testid="course-card-vibecoding"]', "Vibe online");
    await page.waitForSelector('[data-testid="course-card-vibecoding"] select');
    assert.equal(await page.$eval('[data-testid="course-card-vibecoding"] select', e => e.value), "");
    await clickText(page, '[data-testid="course-card-vibecoding"]', "No physical add-on");
    await fillAndPay(page, "信用卡一次付清");
    await page.waitForFunction(() => document.body.textContent?.includes("fixture gateway"));
    assert.equal(cap.body.items[0].cohortId, undefined);
    catalog.vibecoding.pop(); await page.close();
  }

  // Existing paid identities get a server alumni amount. Lower re-quotes never
  // silently dispatch; changing a seat invalidates the old confirmation.
  {
    const cap = { serverAmount: 35000 }; const page = await open(browser, cap);
    await pick(page, "vibecoding", "online", "Vibe online"); await pick(page, "ai-video", "online");
    for (const [slug, id] of [["vibecoding", "701"], ["ai-video", "702"]]) {
      await page.waitForSelector(`[data-testid="course-card-${slug}"] select`);
      await page.select(`[data-testid="course-card-${slug}"] select`, id);
    }
    assert.equal(await total(page), twd(39000));
    await fillAndPay(page, "藍新金流", "信用卡");
    await page.waitForSelector('[data-testid="dual-requote"]');
    assert.match(await page.$eval('[data-testid="dual-requote"]', e => e.textContent), /35,000/);
    assert.equal(cap.dispatch, undefined);
    await page.select('[data-testid="course-card-vibecoding"] select', "");
    await page.waitForFunction(() => !document.querySelector('[data-testid="dual-requote"]'));
    assert.equal(cap.dispatch, undefined); await page.close();
  }

  {
    const cap = { noSeats: true }; const page = await open(browser, cap);
    await pick(page, "vibecoding", "online", "Vibe online"); await pick(page, "ai-video", "online");
    await fillAndPay(page, "信用卡一次付清");
    await page.waitForFunction(() => document.body.textContent?.includes("fixture gateway"));
    assert.ok(cap.body.items.every(i => i.cohortId === undefined)); await page.close();
  }

  {
    const cap = { omitAmount: true }; const page = await open(browser, cap);
    await pick(page, "vibecoding", "online", "Vibe online"); await pick(page, "ai-video", "online");
    await fillAndPay(page, "信用卡一次付清");
    await page.waitForFunction(() => document.body.textContent?.includes("伺服器未提供有效應付金額"));
    assert.equal(cap.dispatch, undefined); await page.close();
  }

  // Zero discount shows no savings; change resets stale plan/cohort.
  { const cap = { offer: { enabled: true, discountTwd: 0 } }; const page = await open(browser, cap);
    await pick(page, "vibecoding", "physical"); await pick(page, "ai-video", "online");
    assert.equal((await page.$$('[data-testid="dual-discount"]')).length, 0);
    assert.equal(await total(page), twd(27000));
    await pick(page, "vibecoding", "online", null);
    assert.equal(await page.$('[data-testid="course-card-vibecoding"] select'), null);
    assert.equal(await total(page), twd(9000));
    await page.close(); }

  // No seats blocks submission.
  { const cap = { noSeats: true }; const page = await open(browser, cap);
    await pick(page, "vibecoding", "physical"); await pick(page, "ai-video", "online");
    await fillAndPay(page, "信用卡一次付清");
    await page.waitForSelector('[data-testid="dual-error"]');
    assert.equal(cap.body, undefined); await page.close(); }

  // Discount caps at course subtotal only, never against services.
  { const cap = { offer: { enabled: true, discountTwd: 8500 } };
    catalog.vibecoding.push({ id: 9, code: "vibe-cheap", title: "Vibe cheap", description: null, price: 5000, features: [], allowedServiceIds: [81], grantsCourseCodes: ["vibecoding"] });
    catalog["ai-video"].push({ id: 10, code: "video-cheap", title: "Video cheap", description: null, price: 3000, features: [], grantsCourseCodes: ["ai-video"] });
    services81Price = 100000;
    const page = await open(browser, cap);
    await pick(page, "vibecoding", "online", "Vibe cheap"); await pick(page, "ai-video", "online", "Video cheap");
    await clickText(page, '[data-testid="course-card-vibecoding"]', "Review");
    assert.equal(await total(page), twd(1000));
    assert.match(await page.$eval('aside [data-testid="dual-discount"]', (e) => e.textContent), /8,000/);
    catalog.vibecoding.pop(); catalog["ai-video"].pop(); services81Price = 150000;
    await page.close(); }

  // Server re-quote different from displayed total does not navigate.
  { const cap = { serverAmount: 20000 }; const page = await open(browser, cap);
    await pick(page, "vibecoding", "online", "Vibe online"); await pick(page, "ai-video", "online");
    await fillAndPay(page, "信用卡一次付清");
    await page.waitForSelector('[data-testid="dual-requote"]');
    assert.equal(cap.dispatch, undefined);
    await clickText(page, '[data-testid="dual-requote"]', "繼續付款");
    await page.waitForFunction(() => document.body.textContent?.includes("fixture gateway"));
    await page.close(); }

  // Physical session times overlapping blocks payment.
  { const cap = { sameTime: true }; const page = await open(browser, cap);
    await pick(page, "vibecoding", "physical"); await pick(page, "ai-video", "physical");
    await page.waitForSelector('[data-testid="dual-conflict"]');
    assert.match(await page.$eval('[data-testid="dual-conflict"]', (e) => e.textContent), /時間重疊/);
    await fillAndPay(page, "信用卡一次付清"); await wait(200);
    assert.equal(cap.body, undefined); await page.close(); }

  // Conflict: plan granting both courses.
  { const cap = {}; const page = await open(browser, cap);
    await pick(page, "vibecoding", "online", "Vibe plus video"); await pick(page, "ai-video", "online");
    await page.waitForSelector('[data-testid="dual-conflict"]');
    assert.equal((await page.$$('[data-testid="dual-discount"]')).length, 0);
    await fillAndPay(page, "信用卡一次付清"); await wait(200);
    assert.equal(cap.body, undefined); await page.close(); }

  // Services per item and gateways with installments.
  for (const [label, gw, opt, inst, method] of [["綠界信用卡分期", "ecpay", "6 期", 6], ["藍新金流", "newebpay", "ATM 轉帳", undefined, "atm"], ["藍新金流", "newebpay", "信用卡", undefined, "credit"], ["Airwallex", "airwallex"], ["Pay4U 分期", "pay4u", "3 期", 3]]) {
    const cap = {}; const page = await open(browser, cap);
    await pick(page, "vibecoding", "online", "Vibe online"); await pick(page, "ai-video", "online");
    await clickText(page, '[data-testid="course-card-vibecoding"]', "Review");
    assert.equal(await total(page), twd(12000 + 1500 + 9000 - 2000));
    await fillAndPay(page, label, opt);
    await page.waitForFunction(() => document.body.textContent?.includes("fixture gateway"));
    assert.equal(cap.body.gateway, gw); assert.equal(cap.body.installment, inst); assert.equal(cap.body.paymentMethod, method);
    assert.deepEqual(cap.body.items[0].addonIds, [81]);
    assert.equal(cap.dispatch, ["ecpay", "newebpay"].includes(gw) ? "POST" : "GET");
    await page.close();
  }

  // Mobile sticky summary expands.
  { const page = await open(browser, {}, { mobile: true });
    await pick(page, "vibecoding", "online", "Vibe online"); await pick(page, "ai-video", "online");
    await page.click('[data-testid="dual-mobile-summary"] button[aria-expanded]');
    const t = await page.$eval('[data-testid="dual-mobile-summary"] [data-testid="dual-total"]', (e) => e.textContent);
    assert.equal(t, twd(19000)); await page.close(); }

  // Status page: two items, token from storage, pending resume.
  for (const st of ["paid", "pending"]) {
    const cap = { bundleStatus: st }; const page = await open(browser, cap);
    await page.evaluate(() => sessionStorage.setItem("bundle-status:b-1", "tok-1"));
    await page.goto(`${origin}/physical-class/status?bundleId=b-1`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector('[data-testid="bundle-items"]');
    assert.equal(cap.statusToken, "tok-1");
    const text = await page.$eval("body", (b) => b.textContent);
    assert.ok(text.includes("Vibe physical") && text.includes("Video physical") && text.includes("Taipei A") && text.includes("Taipei B"));
    assert.ok(st === "paid" ? text.includes("報名成功") : text.includes("繼續原訂單付款"));
    await page.close();
  }

  // Offer disabled: no dual checkout, return-to-single notice.
  { const cap = { offer: { enabled: false, discountTwd: 0 } }; const page = await open(browser, cap, { raw: true });
    await page.waitForFunction(() => document.body.textContent?.includes("雙課程購買目前未開放"));
    assert.equal(await page.$('[data-testid="course-card-vibecoding"]'), null);
    await clickText(page, '[data-testid="dual-offer-state"]', "改為購買單一課程");
    await page.waitForFunction(() => !document.querySelector('[data-testid="dual-checkout"]') && !document.querySelector('[data-testid="dual-offer-state"]'));
    assert.equal(cap.body, undefined); await page.close(); }

  // Offer fetch error shows retry, then loads.
  { const cap = { offerFail: true }; const page = await open(browser, cap, { raw: true });
    await page.waitForFunction(() => document.body.textContent?.includes("offer down"));
    await clickText(page, '[data-testid="dual-offer-state"]', "重試");
    await page.waitForSelector('[data-testid="course-card-ai-video"] [role="radio"]');
    await page.close(); }

  // Single mode unaffected.
  { const page = await open(browser, {});
    await clickText(page, '[data-testid="purchase-mode"]', "單一課程");
    assert.equal(await page.$('[data-testid="dual-checkout"]'), null); await page.close(); }
  console.log("dual course checkout browser fixtures passed");
} finally {
  await browser.close(); await new Promise((r) => server.close(r));
}
