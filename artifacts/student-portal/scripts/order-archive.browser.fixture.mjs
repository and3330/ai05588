// Browser interaction fixture: all API traffic intercepted; no accounts, orders or payments changed.
// Run from student-portal: node scripts/order-archive.browser.fixture.mjs
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import puppeteer from "puppeteer";

const base = (process.env.STUDENT_PORTAL_E2E_URL || "http://127.0.0.1:80/student-portal").replace(/\/+$/, "");
const browser = await puppeteer.launch({ headless: true, executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || "/repl/tools/bin/chromium", args: ["--no-sandbox"] });
const output = "../../.local/review";
await fs.mkdir(output, { recursive: true });
let passed = 0;
try {
  for (const role of ["admin", "sub_admin"]) for (const width of [390, 1280]) {
    const page = await browser.newPage();
    await page.setViewport({ width, height: 1000 });
    const errors = [], mutations = [];
    const rows = ["order", "purchase"].map(source => ({ id: 13, source, archivedAt: null,
      orderNumber: source === "order" ? "COH-ARCHIVE-FIXTURE" : "PUR-000013", productName: "AI 超級主理人｜封存測試",
      userId: 2, userName: "測試學員", userEmail: "demo@example.invalid", amount: 12800, amountTWD: 12800,
      currency: "TWD", status: "paid", paymentGateway: "stripe", paymentMethod: "信用卡",
      createdAt: "2026-11-17T08:00:00Z", updatedAt: "2026-11-17T08:00:00Z", grantStatus: { state: "none" } }));
    let confirm = false, failNext = true;
    page.on("dialog", dialog => confirm ? dialog.accept() : dialog.dismiss());
    page.on("pageerror", error => errors.push(error.message));
    await page.setRequestInterception(true);
    page.on("request", request => void (async () => {
      const u = new URL(request.url());
      if (!u.pathname.startsWith("/api/")) return request.continue();
      const json = (body, status = 200, headers = {}) => request.respond({ status, contentType: "application/json", headers, body: JSON.stringify(body) });
      if (u.pathname === "/api/auth/me") return json({ id: 1, name: "Fixture", email: "fixture@example.invalid", role, courseTier: "full", credits: 0 });
      if (u.pathname === "/api/admin/orders/13/archive") {
        assert.equal(request.method(), "PATCH");
        const body = JSON.parse(request.postData());
        assert.deepEqual(Object.keys(body).sort(), ["archived", "source"]);
        mutations.push(body);
        if (failNext) { failNext = false; return json({ message: "封存失敗測試，資料仍保留" }, 409); }
        const row = rows.find(r => r.source === body.source);
        assert.ok(row); row.archivedAt = body.archived ? "2026-11-17T09:00:00Z" : null;
        return json({ success: true, id: 13, source: row.source, archived: body.archived, archivedAt: row.archivedAt });
      }
      assert.equal(request.method(), "GET", `unexpected write: ${u.pathname}`);
      if (u.pathname === "/api/admin/orders") {
        const archive = u.searchParams.get("archive") || "active";
        const visible = rows.filter(r => archive === "all" || !!r.archivedAt === (archive === "archived"));
        return json(visible, 200, { "X-Total-Count": String(visible.length), "X-Page": "1" });
      }
      if (u.pathname === "/api/admin/orders/region-stats") return json({ regions: [], totalUsers: 0, regionCount: 0 });
      if (u.pathname.endsWith("/enrollments")) return json({ enrollments: [] });
      if (u.pathname === "/api/courses") return json([{ slug: "vibecoding", enrolled: true }]);
      return json([]);
    })().catch(error => { errors.push(error.message); void request.abort(); }));
    await page.goto(`${base}/admin/orders`, { waitUntil: "networkidle0" });
    const button = '[data-testid="button-archive-order-13"]';
    await page.waitForSelector(button);
    await page.click(button); assert.equal(mutations.length, 0, "cancel must not archive");
    confirm = true;
    await page.click(button);
    await page.waitForFunction(() => document.querySelector('[role="alert"]')?.textContent?.includes("封存失敗測試"));
    assert.ok(await page.$(button), "failed request leaves row visible");
    await page.click(button);
    await page.waitForFunction(() => !document.querySelector('[data-testid="button-archive-order-13"]'));
    assert.ok(await page.$('[data-testid="button-archive-purchase-13"]'), "same numeric purchase ID must remain");
    await page.focus('[aria-label="訂單封存狀態"]');
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.querySelector('[data-testid="button-archive-order-13"]')?.textContent?.includes("還原"));
    await page.screenshot({ path: `${output}/order-archive-${role}-${width}.png`, fullPage: true });
    await page.click(button);
    await page.waitForFunction(() => !document.querySelector('[data-testid="button-archive-order-13"]'));
    await page.select('[aria-label="訂單封存狀態"]', "active");
    await page.waitForSelector(button);
    await page.reload({ waitUntil: "networkidle0" });
    await page.waitForSelector(button);
    assert.deepEqual(mutations, [
      { source: "order", archived: true }, { source: "order", archived: true }, { source: "order", archived: false },
    ]);
    assert.deepEqual(errors, []);
    console.log(`PASS ${role} ${width}px: cancel, error retention, archive, source isolation, keyboard filter, restore, reload`);
    passed++; await page.close();
  }
} finally { await browser.close(); }
console.log(`${passed} browser scenarios passed; no real API writes`);
