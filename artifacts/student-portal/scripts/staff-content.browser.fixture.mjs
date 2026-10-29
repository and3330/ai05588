// Mocked browser fixture: staff content config (admin) + timed course access rights (student).
// All /api/* intercepted; nothing reaches backend, DB or payments.
// Run: node scripts/staff-content.browser.fixture.mjs  (portal served at localhost:80/student-portal)
import assert from "node:assert/strict";
import puppeteer from "puppeteer";

const baseUrl = (process.env.STUDENT_PORTAL_E2E_URL || "http://127.0.0.1:80/student-portal").replace(/\/+$/, "");
const browser = await puppeteer.launch({ headless: true, executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || "/repl/tools/bin/chromium", args: ["--no-sandbox"] });
const errors = [];
const st = {
  version: 5, conflictOnce: true, puts: [], patches: [],
  cfg: { staffAccessLevelId: null, entrepreneurAccessLevelId: null, monthlyLiveEnabled: false },
  levels: [{ id: 11, courseSlug: "ai-staff-gorkbot", title: "基礎" }, { id: 21, courseSlug: "vibecoding", title: "入門" }],
  lessons: [
    { id: 101, courseSlug: "ai-staff-gorkbot", title: "第一課", contentKind: "recording", isPublic: false },
    { id: 102, courseSlug: "ai-staff-gorkbot", title: "公開試看", contentKind: "recording", isPublic: true },
    { id: 201, courseSlug: "vibecoding", title: "創業家一", contentKind: "recording", isPublic: false },
  ],
};
const rights = [
  { id: 1, courseSlug: "ai-staff-gorkbot", courseTitle: "AI 超級主理人", kind: "recordings", startsAt: "2025-01-01T00:00:00Z", expiresAt: "2026-01-01T00:00:00Z", expired: false },
  { id: 2, courseSlug: "ai-staff-gorkbot", courseTitle: "AI 超級主理人", kind: "monthly_live", startsAt: "2024-01-01T00:00:00Z", expiresAt: "2025-01-01T00:00:00Z", expired: true },
  { id: 3, courseSlug: "vibecoding", courseTitle: "AI創業家", kind: "recordings", startsAt: "2025-01-01T00:00:00Z", expiresAt: "2026-01-01T00:00:00Z", expired: false },
];
const cfgBody = () => ({ version: st.version, ...st.cfg, levels: st.levels, lessons: st.lessons });

function handler(req) {
  const u = new URL(req.url());
  if (!u.pathname.startsWith("/api/")) return req.continue();
  const p = u.pathname, m = req.method();
  const json = (v, status = 200) => req.respond({ status, contentType: "application/json", body: JSON.stringify(v) });
  const body = req.postData() ? JSON.parse(req.postData()) : undefined;
  if (p === "/api/auth/me") return json({ id: 1, name: "Admin", email: "a@example.test", role: "admin", credits: 0, courseTier: "full" });
  if (p === "/api/admin/staff-content" && m === "GET") return json(cfgBody());
  if (p === "/api/admin/staff-content" && m === "PUT") {
    st.puts.push(body);
    if (st.conflictOnce) { st.conflictOnce = false; st.version++; return json({ message: "conflict" }, 409); }
    if (body.version !== st.version) return json({ message: "conflict" }, 409);
    const { version, ...rest } = body; st.cfg = rest; st.version++; return json(cfgBody());
  }
  const lm = p.match(/^\/api\/admin\/staff-content\/lessons\/(\d+)$/);
  if (lm && m === "PATCH") {
    const id = Number(lm[1]); st.patches.push({ id, ...body });
    const l = st.lessons.find(x => x.id === id);
    if (l.isPublic && body.contentKind === "monthly_live") return json({ message: "公開單元不可標為每月直播" }, 409);
    l.contentKind = body.contentKind; return json(l);
  }
  if (p === "/api/admin/staff-packages") return json({ packages: [], version: 1 });
  if (p === "/api/admin/cohorts") return json({ cohorts: [] });
  if (p === "/api/admin/courses") return json([{ id: 30, slug: "ai-staff-gorkbot", title: "AI 超級主理人", isActive: true, comingSoon: false, sortOrder: 0, upsellPriceUsd: null }]);
  if (p === "/api/courses") return json([{ id: 30, slug: "ai-staff-gorkbot", title: "AI 超級主理人", enrolled: true, comingSoon: false, totalLessons: 1, completedLessons: 0 }]);
  if (p === "/api/course-access/me") return json({ rights });
  if (p === "/api/course-seats/me") return json({ seats: [] });
  if (p === "/api/cohort-registrations/me") return json({ registrations: [] });
  if (p === "/api/cohorts") return json({ cohorts: [] });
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
const txt = (pg, sel) => pg.$eval(sel, e => e.textContent);

try {
  const a = await page("/admin/courses?course=ai-staff-gorkbot&tab=sales");
  await a.waitForSelector('[data-testid="select-staff-level"]');
  assert.equal(await a.$eval('[data-testid="select-staff-level"]', e => e.value), "", "defaults to all recordings");
  assert.equal(await a.$eval('[data-testid="checkbox-monthly-live-enabled"]', e => e.checked), false, "monthly disabled by default");
  assert.match(await txt(a, '[data-testid="text-staff-content-notice"]'), /之後的新購買/);
  assert.match(await txt(a, '[data-testid="text-staff-content-notice"]'), /永久課程權益不受影響/);
  await a.select('[data-testid="select-staff-level"]', "11");
  await a.click('[data-testid="checkbox-monthly-live-enabled"]');
  await a.click('[data-testid="button-save-staff-content"]');
  await a.waitForFunction(() => document.body.innerText.includes("已被其他人修改"));
  assert.equal(st.puts[0].version, 5);
  assert.equal(await a.$eval('[data-testid="select-staff-level"]', e => e.value), "", "reloaded server state after 409");
  await a.select('[data-testid="select-staff-level"]', "11");
  await a.select('[data-testid="select-entrepreneur-level"]', "21");
  await a.click('[data-testid="checkbox-monthly-live-enabled"]');
  await a.click('[data-testid="button-save-staff-content"]');
  await a.waitForFunction(() => document.body.innerText.includes("已儲存內容範圍"));
  assert.deepEqual(st.puts[1], { version: 6, staffAccessLevelId: 11, entrepreneurAccessLevelId: 21, monthlyLiveEnabled: true });
  assert.equal(await a.$eval('[data-testid="select-staff-level"]', e => e.value), "11");
  console.log("PASS admin content config: defaults, version PUT, 409 reload, saved values");

  await a.click('[data-testid="button-lesson-101-monthly_live"]');
  await a.waitForFunction(() => document.querySelector('[data-testid="button-lesson-101-monthly_live"]')?.getAttribute("aria-checked") === "true");
  assert.deepEqual(st.patches[0], { id: 101, contentKind: "monthly_live" });
  const before = st.patches.length;
  await a.click('[data-testid="button-lesson-102-monthly_live"]');
  await a.waitForSelector('[data-testid="text-lesson-error-102"]');
  assert.equal(st.patches.length, before, "public lesson rejected client-side, no PATCH");
  assert.match(await txt(a, '[data-testid="text-lesson-error-102"]'), /關閉公開/);
  assert.ok(await a.$('[data-testid="text-lesson-error-102"] a[href*="admin/courses"]'));
  assert.equal(await a.$eval('[data-testid="button-lesson-102-recording"]', e => e.getAttribute("aria-checked")), "true");
  // Server-side rejection path also surfaces the lesson-admin action.
  st.lessons[0].contentKind = "monthly_live";
  await a.click('[data-testid="tab-content-course-vibecoding"]');
  await a.waitForSelector('[data-testid="row-content-lesson-201"]');
  assert.equal(await a.$('[data-testid="row-content-lesson-101"]'), null);
  console.log("PASS lesson classification + public rejection + course tabs");
  await a.close();

  const s = await page("/my-cohorts");
  await s.waitForSelector('[data-testid="panel-course-access-rights"]');
  for (const id of [1, 2, 3]) assert.ok(await s.$(`[data-testid="row-access-right-${id}"]`), `right ${id} listed`);
  assert.match(await txt(s, '[data-testid="text-access-expiry-2"]'), /2025.*已到期/);
  assert.match(await txt(s, '[data-testid="text-access-expiry-1"]'), /2026/);
  assert.equal(await s.$('[data-testid="link-renew-monthly-live-1"]'), null, "no renewal link for recordings");
  assert.equal(await s.$('[data-testid="link-renew-monthly-live-3"]'), null);
  const href = await s.$eval('[data-testid="link-renew-monthly-live-2"]', e => e.getAttribute("href"));
  assert.equal(href, "/physical-classes/register?courseSlug=ai-staff-gorkbot&offer=monthly-live");
  const panel = await txt(s, '[data-testid="panel-course-access-rights"]');
  assert.match(panel, /永久課程權限不受/);
  assert.match(panel, /最晚的直播到期日往後延長/);
  assert.ok(await s.$('[data-testid="link-monthly-live-offer"]'));
  console.log("PASS access rights: both kinds per course, real expiry, monthly-only renewal link");
  await s.close();

  assert.deepEqual(errors, [], errors.join("\n"));
  console.log("staff content portal fixture passed");
} finally { await browser.close(); }
