// Mocked browser fixture: admin information architecture (sidebar groups + shared section nav).
// All /api/* intercepted; nothing reaches backend, DB or payments.
// Run: node scripts/admin-ia.browser.fixture.mjs  (portal served at localhost:80/student-portal)
import assert from "node:assert/strict";
import puppeteer from "puppeteer";

const baseUrl = (process.env.STUDENT_PORTAL_E2E_URL || "http://127.0.0.1:80/student-portal").replace(/\/+$/, "");
const browser = await puppeteer.launch({ headless: true, executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || "/repl/tools/bin/chromium", args: ["--no-sandbox"] });
const errors = [];
const course = (id, slug, title) => ({ id, slug, title, subtitle: null, description: null, coverImageUrl: null, landingUrl: null, comingSoon: false, comingSoonMessage: null, sortOrder: id, isActive: true, upsellPriceUsd: null, createdAt: "2099-01-01", updatedAt: "2099-01-01" });
const courses = [course(10, "vibecoding", "AI創業家"), course(30, "ai-staff-gorkbot", "AI 超級員工")];

function handler(role) {
  return (req) => {
    const u = new URL(req.url());
    if (!u.pathname.startsWith("/api/")) return req.continue();
    const p = u.pathname, m = req.method();
    const json = (v, status = 200) => req.respond({ status, contentType: "application/json", body: JSON.stringify(v) });
    if (m !== "GET") return json({ message: "fixture: writes disabled" }, 500);
    if (p === "/api/auth/me") return json({ id: 1, name: "Fixture", email: "f@example.test", role, credits: 0, courseTier: "full" });
    if (p === "/api/courses") return json([{ slug: "vibecoding", enrolled: true }]);
    if (p === "/api/admin/courses") return json(courses);
    if (p === "/api/admin/products") return json([]);
    if (p === "/api/admin/services") return json({ services: [] });
    if (p === "/api/admin/service-purchases") return json({ purchases: [] });
    if (p === "/api/admin/dual-course-offer") return json({ enabled: false, discountTwd: 0 });
    if (p === "/api/admin/email-templates") return json({ templates: [] });
    if (p === "/api/admin/cohorts") return json({ cohorts: [] });
    if (p === "/api/admin/orders/region-stats") return json({ regions: [], totalUsers: 0, totalWithPhone: 0, noPhoneCount: 0, unknownCount: 0, regionCount: 0 });
    if (p === "/api/admin/generations") return json({ records: [], total: 0, totalPages: 1, page: 1 });
    if (/^\/api\/admin\/(finance\/|resource-download-logs|ai-upgrade-submissions|knowledge-base)/.test(p)) return json({ message: "fixture: unavailable" }, 503);
    return json([]);
  };
}

async function open(role, path, viewport = { width: 1280, height: 1000 }) {
  const pg = await browser.newPage();
  await pg.setViewport(viewport);
  await pg.setRequestInterception(true);
  pg.on("request", (r) => void Promise.resolve(handler(role)(r)).catch(() => {}));
  pg.on("pageerror", (e) => errors.push(`${path}: ${e.message}`));
  await pg.goto(`${baseUrl}${path}`, { waitUntil: "networkidle0" });
  return pg;
}
async function expandAll(pg) {
  // Expanding a group rerenders the sidebar; do not retain stale element handles.
  await pg.$$eval("nav button[aria-expanded='false']", buttons => buttons.forEach(button => button.click()));
  await new Promise((r) => setTimeout(r, 400));
}
const sidebarHrefs = async (pg) => (await expandAll(pg), pg.$$eval("a[data-testid^='sidebar-admin-']", (as) => [...new Set(as.map((a) => new URL(a.href).pathname.replace(/^\/student-portal/, "")))]));
const current = (pg, sel) => pg.$$eval(`${sel} [aria-current='page'], ${sel}[aria-current='page']`, (as) => as.map((a) => a.getAttribute("data-testid")));
const noEmoji = (s) => !/\p{Extended_Pictographic}/u.test(s);

// [path, expected sidebar section, expected subnav count (0 = no tabs)]
const ADMIN_ROUTES = [
  ["/admin/courses", "courses", 3], ["/admin/lessons", "courses", 3], ["/admin/lessons/new", "courses", 3], ["/student-new", "courses", 3],
  ["/admin/cohorts", "cohorts", 0], ["/admin/assignments", "learning", 2], ["/admin/progress", "learning", 2],
  ["/admin/sales-pages", "sales-pages", 0], ["/admin/products", "products", 2], ["/admin/crowdfunding", "products", 2],
  ["/admin/promo-codes", "promo", 0], ["/admin/email-templates", "marketing", 5], ["/admin/newsletter", "marketing", 5],
  ["/admin/newsletter/subscribers", "marketing", 5], ["/admin/newsletter/campaigns", "marketing", 5], ["/admin/newsletter/sequences", "marketing", 5],
  ["/admin/orders", "orders", 3], ["/admin/invoices", "orders", 3], ["/admin/agreements", "orders", 3],
  ["/admin/finance", "finance-report", 0], ["/admin/referral-commissions", "referral", 2], ["/admin/referral-withdrawals", "referral", 2],
  ["/admin/consultations", "services", 2], ["/admin/subsidy", "services", 2], ["/admin/users", "users", 0],
  ["/admin/announcements", "content", 3], ["/admin/resources", "content", 3], ["/admin/download-logs", "content", 3],
  ["/admin/showcase", "showcase", 0], ["/admin/all-tools", "all-tools", 0], ["/admin/ai-tools", "custom-tools", 0],
  ["/admin/shared-tools", "shared-tools", 0], ["/admin/ai-upgrade", "ai-upgrade", 0], ["/admin/generations", "generations", 0],
  ["/admin/knowledge-base", "knowledge-base", 0],
];

try {
  // Admin desktop: sidebar groups, no duplicate targets, selected parent + subnav on every module.
  for (const [path, section, tabs] of ADMIN_ROUTES) {
    const pg = await open("admin", path);
    const sel = await current(pg, "[data-testid^='sidebar-admin-']");
    assert.deepEqual(sel, [`sidebar-admin-${section}`], `${path} sidebar parent`);
    const nav = await pg.$("[data-testid='admin-section-nav']");
    if (tabs > 0) {
      assert.ok(nav, `${path} has shared section nav`);
      const n = await pg.$$eval("[data-testid='admin-section-nav'] nav a", (a) => a.length);
      assert.equal(n, tabs, `${path} subnav count`);
      const act = await pg.$$eval("[data-testid='admin-section-nav'] nav a[aria-current='page']", (a) => a.length);
      assert.equal(act, 1, `${path} single selected subnav`);
    }
    assert.equal(await pg.$$eval("[data-testid='admin-section-nav']", (x) => x.length), 0 + (nav ? 1 : 0), "no duplicate nav");
    await pg.close();
  }

  {
    const pg = await open("admin", "/admin/orders");
    const hrefs = await sidebarHrefs(pg);
    const groups = await pg.$$eval("nav button[aria-expanded]", (b) => b.map((x) => x.textContent.trim()));
    for (const g of ["課程與教學", "招生與銷售", "訂單與財務", "學員與內容", "AI 工具管理"]) assert.ok(groups.includes(g), `group ${g}`);
    for (const sub of ["/admin/invoices", "/admin/agreements", "/admin/newsletter/subscribers", "/admin/referral-withdrawals", "/admin/subsidy", "/admin/resources", "/admin/progress"]) {
      assert.ok(!hrefs.includes(sub), `sub-feature ${sub} not a duplicate sidebar target`);
    }
    assert.ok(noEmoji(groups.filter((g) => ["課程與教學", "招生與銷售", "訂單與財務", "學員與內容", "AI 工具管理"].includes(g)).join("")), "admin group headers contain no emoji");
    assert.ok(await pg.$("[data-testid='admin-section-note']"), "orders explains transaction vs person");
    await pg.close();
  }

  // Query context: carried allow-listed key, unrelated keys dropped; legacy deep links still render originals.
  {
    const pg = await open("admin", "/admin/lessons?courseId=10&junk=1");
    const href = await pg.$eval("[data-testid='subnav-admin-courses']", (a) => a.getAttribute("href"));
    assert.match(href, /\/admin\/courses\?courseId=10$/, "carries courseId only");
    await pg.close();
  }
  {
    const pg = await open("admin", "/admin/courses?course=vibecoding&tab=sales");
    await pg.waitForSelector("[data-testid='workspace-course-vibecoding']");
    assert.deepEqual(await current(pg, "[data-testid^='sidebar-admin-']"), ["sidebar-admin-courses"]);
    assert.ok(await pg.$("[data-testid='link-products-overview']"));
    await pg.close();
  }
  {
    const pg = await open("admin", "/admin/products?course=vibecoding");
    assert.ok(await pg.$("[data-testid='panel-authoritative-editing']"), "authoritative editing notice");
    const t = await pg.$eval("[data-testid='panel-authoritative-editing']", (e) => e.textContent);
    assert.ok(t.includes("USD") && t.includes("TWD"), "legacy USD distinguished from TWD");
    assert.equal(await pg.$eval("[data-testid='select-product-course-filter']", (s) => s.value), "vibecoding");
    await pg.close();
  }

  // Mobile admin: open menu, parent selected, subnav present.
  {
    const pg = await open("admin", "/admin/newsletter/campaigns", { width: 390, height: 844 });
    assert.ok(await pg.$("[data-testid='admin-section-nav']"), "mobile subnav");
    await pg.click("button[aria-label='開啟主選單']");
    await pg.waitForSelector("[data-testid='sidebar-admin-marketing']");
    assert.equal(await pg.$eval("[data-testid='sidebar-admin-marketing']", (a) => a.getAttribute("aria-current")), "page");
    await pg.close();
  }

  // sub_admin: teaching operations added; catalog, units and pricing remain hidden.
  {
    const allowed = ["/admin/orders", "/admin/finance", "/admin/users", "/admin/subsidy", "/admin/consultations", "/admin/integrations", "/admin/courses", "/admin/cohorts"];
    for (const path of ["/admin/orders", "/admin/consultations", "/admin/users"]) {
      const pg = await open("sub_admin", path);
      const links = await pg.$$eval("a[href*='/admin/']", (as) => [...new Set(as.map((a) => new URL(a.href).pathname.replace(/^\/student-portal/, "")))]);
      for (const l of links) assert.ok(allowed.includes(l), `sub_admin leaked ${l} on ${path}`);
      await pg.close();
    }
    const pg = await open("sub_admin", "/admin/orders");
    const side = await sidebarHrefs(pg);
    for (const a of ["/admin/orders", "/admin/finance", "/admin/users", "/admin/consultations"]) assert.ok(side.includes(a), `sub_admin sees ${a}`);
    assert.equal(await pg.$("[data-testid='admin-section-nav'] nav"), null, "orders hub has no tabs for sub_admin");
    await pg.close();
    const pg2 = await open("sub_admin", "/admin/consultations");
    const tabs = await pg2.$$eval("[data-testid='admin-section-nav'] nav a", (as) => as.map((a) => a.getAttribute("href")));
    assert.equal(tabs.length, 2);
    await pg2.close();
  }

  // Ordinary student: learner menu intact, no admin links or section nav.
  {
    const pg = await open("student", "/my-courses");
    await expandAll(pg);
    const all = await pg.$$eval("nav a", (as) => as.map((a) => new URL(a.href, location.href).pathname.replace(/^\/student-portal/, "")));
    assert.ok(!all.some((h) => h.startsWith("/admin")), "student sees no admin links");
    for (const h of ["/my-courses", "/my-cohorts", "/ai-tools", "/announcements", "/referral", "/settings"]) assert.ok(all.includes(h), `student nav ${h}`);
    assert.equal(await pg.$("[data-testid='admin-section-nav']"), null);
    await pg.close();
  }

  assert.deepEqual(errors, [], "no page errors");
  console.log(`admin IA fixture passed (${ADMIN_ROUTES.length} admin routes + query, mobile, sub_admin, student checks)`);
} finally {
  await browser.close();
}
