// Mocked browser fixture: admin integrations (MCP apps, drafts, audit, SellCase) + public staff CTA.
// All /api/* intercepted; nothing reaches backend, DB, SellCase or payments.
// Run: node scripts/admin-integrations.browser.fixture.mjs
import assert from "node:assert/strict";
import puppeteer from "puppeteer";

const portal = (process.env.STUDENT_PORTAL_E2E_URL || "http://127.0.0.1:80/student-portal").replace(/\/+$/, "");
const landing = (process.env.SEMINAR_LANDING_E2E_URL || "http://127.0.0.1:80").replace(/\/+$/, "");
const browser = await puppeteer.launch({ headless: true, executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || "/repl/tools/bin/chromium", args: ["--no-sandbox"] });
const pageErrors = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function mk(role, opts = {}) {
  const calls = [];
  const st = { revoked: false, published: false, sc: opts.sc ?? "connected" };
  const sellcase = () => st.sc === "unconfigured"
    ? { configured: false, missingSettings: ["SELLCASE_CLIENT_ID", "SELLCASE_CLIENT_SECRET"], connection: null, message: null }
    : st.sc === "none" ? { configured: true, missingSettings: [], connection: null, message: null }
    : { configured: true, missingSettings: [], message: "供應商狀態正常", connection: { id: 1, webinarId: "w1", webinarTitle: "AI 主理人說明會", registrationUrl: "https://sellcase.example/r/1", canRegister: true, status: "connected", updatedAt: "2099-01-01T00:00:00Z" } };
  const handler = (req) => {
    const u = new URL(req.url());
    if (!u.pathname.startsWith("/api/")) return req.continue();
    const p = u.pathname, m = req.method();
    calls.push(`${m} ${p}`);
    const json = (v, status = 200) => req.respond({ status, contentType: "application/json", body: JSON.stringify(v) });
    if (p === "/api/auth/me") return json({ id: 1, name: "Fixture", email: "f@example.test", role, credits: 0, courseTier: "full" });
    const adminOnly = /^\/api\/admin\/(mcp\/(drafts|audit)|sellcase)/.test(p);
    if (adminOnly && role !== "admin") return json({ message: "forbidden" }, 403);
    if (p === "/api/admin/mcp/apps") return opts.appsError ? json({ message: "應用程式清單暫時無法載入" }, 500)
      : json({ apps: [{ id: 7, clientName: "Claude 助理", scope: "forum:read forum:draft", createdAt: "2099-01-01T00:00:00Z", revokedAt: st.revoked ? "2099-01-02T00:00:00Z" : null }], mcpUrl: "https://x/mcp", configured: !opts.mcpUnconfigured, role });
    if (p === "/api/admin/mcp/apps/7/revoke" && m === "POST") { st.revoked = true; return json({ ok: true }); }
    if (p === "/api/admin/mcp/drafts") return json({ drafts: [{ id: 3, postId: 42, content: "感謝提問，這是草稿回覆。", createdAt: "2099-01-01T00:00:00Z", status: st.published ? "confirmed" : "pending" }] });
    if (p === "/api/admin/mcp/drafts/3/confirm" && m === "POST") { if (opts.confirmFails) return json({ message: "論壇暫時無法發布" }, 502); st.published = true; return json({ ok: true, replyId: 99 }); }
    if (p === "/api/admin/mcp/audit") return json({ events: [{ id: 1, action: "forum.draft.create", outcome: "success", createdAt: "2099-01-01T00:00:00Z", userId: 1, clientId: "c1" }] });
    if (p === "/api/admin/sellcase") return json(sellcase());
    if (p === "/api/admin/sellcase/refresh") return opts.refreshFails ? json({ message: "SellCase 供應商目前無回應" }, 502) : json(sellcase());
    if (p === "/api/admin/sellcase/publish") return json({ ok: true });
    if (p === "/api/admin/sellcase/disconnect") { st.sc = "none"; return json({ ok: true }); }
    if (p === "/api/admin/sellcase/connect") return json({ authorizationUrl: "https://sellcase.example/oauth?x=1" });
    return json([]);
  };
  return { handler, calls };
}

async function open(url, h) {
  const pg = await browser.newPage();
  await pg.setViewport({ width: 1280, height: 1000 });
  await pg.setRequestInterception(true);
  pg.on("request", (r) => {
    if (/sellcase\.example|icta-webinar|livecast/.test(r.url())) { h.calls.push(`EXTERNAL ${r.url()}`); return r.respond({ status: 200, body: "ok" }); }
    void Promise.resolve(h.handler(r)).catch(() => {});
  });
  pg.on("pageerror", (e) => pageErrors.push(`${url}: ${e.message}`));
  await pg.goto(url, { waitUntil: "networkidle0" });
  return pg;
}
const text = (pg) => pg.$eval("[data-testid='page-admin-integrations']", (b) => b.innerText);
const has = async (pg, id) => !!(await pg.$(`[data-testid='${id}']`));
const click = async (pg, id) => { await pg.waitForSelector(`[data-testid='${id}']`); await pg.click(`[data-testid='${id}']`); await sleep(250); };
const noSecretsUi = async (pg) => {
  assert.equal(await pg.$("input[type='password']"), null, "no password/secret input");
  const t = await text(pg);
  assert.ok(!/access[_ ]?token|refresh[_ ]?token|client[_ ]?secret|Bearer /i.test(t.replace(/SELLCASE_CLIENT_SECRET/g, "")), "no token text");
  assert.ok(!/\p{Extended_Pictographic}/u.test(t), "no emoji");
};

// sub_admin: own apps only, no admin calls/sections, sidebar link.
{
  const h = mk("sub_admin");
  const pg = await open(`${portal}/admin/integrations`, h);
  await pg.waitForSelector("[data-testid='row-app-7']");
  for (const s of ["section-drafts", "section-sellcase", "section-audit"]) assert.ok(!(await has(pg, s)), `sub_admin no ${s}`);
  assert.ok(!h.calls.some((c) => /mcp\/(drafts|audit)|sellcase/.test(c)), "sub_admin never calls admin-only APIs");
  for (const b of await pg.$$("nav button[aria-expanded='false']")) await b.click();
  await sleep(300);
  assert.ok(await pg.$("a[href$='/admin/integrations']"), "sidebar shows integrations");
  // revoke needs confirmation; cancel first
  await click(pg, "button-revoke-7");
  assert.ok(await has(pg, "dialog-confirm"));
  await click(pg, "button-confirm-cancel");
  assert.ok(!h.calls.includes("POST /api/admin/mcp/apps/7/revoke"), "cancel does not revoke");
  await click(pg, "button-revoke-7");
  await click(pg, "button-confirm-ok");
  await pg.waitForSelector("[data-testid='status-app-7']");
  assert.ok(h.calls.includes("POST /api/admin/mcp/apps/7/revoke"));
  await noSecretsUi(pg);
  await pg.close();
}

// admin: drafts publish confirm + failure, audit, SellCase publish/refresh/disconnect/reselect.
{
  const h = mk("admin", { confirmFails: true, refreshFails: true });
  const pg = await open(`${portal}/admin/integrations?sellcase=connected`, h);
  await pg.waitForSelector("[data-testid='row-draft-3']");
  assert.ok(await has(pg, "notice"));
  assert.ok(await has(pg, "row-audit-1"));
  await click(pg, "button-publish-draft-3");
  assert.ok(!h.calls.includes("POST /api/admin/mcp/drafts/3/confirm"), "no publish before confirm");
  await click(pg, "button-confirm-ok");
  await pg.waitForSelector("[data-testid='error-confirm']");
  assert.match(await pg.$eval("[data-testid='error-confirm']", (e) => e.textContent), /論壇暫時無法發布/);
  await click(pg, "button-confirm-cancel");
  await click(pg, "button-sellcase-publish");
  assert.ok(!h.calls.includes("POST /api/admin/sellcase/publish"), "no public selection before confirm");
  await click(pg, "button-confirm-ok");
  assert.ok(h.calls.includes("POST /api/admin/sellcase/publish"));
  await click(pg, "button-sellcase-refresh");
  await pg.waitForSelector("[data-testid='error-sellcase-action']");
  await click(pg, "button-sellcase-disconnect");
  assert.ok(!h.calls.includes("POST /api/admin/sellcase/disconnect"));
  await click(pg, "button-confirm-ok");
  await pg.waitForSelector("[data-testid='button-sellcase-connect']");
  await noSecretsUi(pg);
  await Promise.all([pg.waitForNavigation({ timeout: 5000 }).catch(() => {}), click(pg, "button-sellcase-connect")]);
  assert.ok(h.calls.includes("POST /api/admin/sellcase/connect"));
  assert.match(pg.url(), /sellcase\.example\/oauth/, "connect assigns authorization URL");
  await pg.close();
}

// admin: missing settings + MCP not configured + apps error with retry.
{
  const h = mk("admin", { sc: "unconfigured", mcpUnconfigured: true });
  const pg = await open(`${portal}/admin/integrations?sellcase=error`, h);
  await pg.waitForSelector("[data-testid='list-missing-settings']");
  assert.ok(await has(pg, "status-mcp-not-configured"));
  assert.ok(!(await has(pg, "button-sellcase-connect")), "no connect when unconfigured");
  await noSecretsUi(pg);
  await pg.close();
  const h2 = mk("admin", { appsError: true });
  const pg2 = await open(`${portal}/admin/integrations`, h2);
  await pg2.waitForSelector("[data-testid='error-apps-retry']");
  await pg2.close();
}

// Public CTA on seminar-landing: unavailable then available.
async function cta(reg) {
  const h = { calls: [], handler: (req) => {
    const u = new URL(req.url());
    if (!u.pathname.startsWith("/api/")) return req.continue();
    h.calls.push(u.pathname);
    if (u.pathname === "/api/sellcase/registration") return reg === "fail" ? req.respond({ status: 503, body: "" }) : req.respond({ status: 200, contentType: "application/json", body: JSON.stringify(reg) });
    return req.respond({ status: 200, contentType: "application/json", body: "[]" });
  } };
  const pg = await open(`${landing}/physical-classes`, h);
  await pg.waitForSelector("[data-testid='card-register'], [data-testid='card-register-reason']");
  await sleep(300);
  const el = await pg.$("[data-testid='card-register']");
  const info = el ? await el.evaluate((e) => ({ tag: e.tagName, href: e.getAttribute("href") })) : { tag: null, href: null };
  const reason = await pg.$("[data-testid='card-register-reason']") && await pg.$eval("[data-testid='card-register-reason']", (e) => e.textContent);
  const scripts = await pg.$$eval("script[src]", (s) => s.map((x) => x.src));
  assert.ok(!scripts.some((s) => /livecast|icta-webinar/.test(s)), "no widget script");
  assert.ok(!h.calls.some((c) => c.startsWith("EXTERNAL")), "no widget request");
  await pg.close();
  return { ...info, reason };
}
{
  const off = await cta({ canRegister: false, registrationUrl: null, webinarTitle: null, reason: "說明會場次確認中，請稍後再來。" });
  assert.equal(off.tag, null); assert.equal(off.href, null); assert.match(off.reason, /場次確認中/);
  const failed = await cta("fail");
  assert.equal(failed.tag, null); assert.ok(failed.reason);
  const insecure = await cta({ canRegister: true, registrationUrl: "http://insecure.example/r", webinarTitle: "X", reason: null });
  assert.equal(insecure.tag, null, "non-HTTPS hidden");
  const on = await cta({ canRegister: true, registrationUrl: "https://sellcase.example/r/1", webinarTitle: "AI 主理人說明會", reason: null });
  assert.equal(on.tag, "A"); assert.equal(on.href, "https://sellcase.example/r/1");
}

await browser.close();
assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join("\n")}`);
console.log("admin integrations fixture passed (sub_admin, admin, confirmations, errors, missing settings, public CTA)");
