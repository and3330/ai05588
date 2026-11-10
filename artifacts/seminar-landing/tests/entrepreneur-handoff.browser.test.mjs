// Mocked provider and API only. No registration, email, or production writes.
import assert from "node:assert/strict";
import puppeteer from "puppeteer";
const origin = `https://${process.env.REPLIT_DEV_DOMAIN}`;
const webinarId = "f9c686d9-1a2c-47aa-bccf-8bcc3af2dc98";
const browser = await puppeteer.launch({ headless: true, executablePath: "/repl/tools/bin/chromium", args: ["--no-sandbox"] });
try {
  for (const width of [390, 1280]) {
    const page = await browser.newPage();
    await page.setViewport({ width, height: 900 });
    let exchanges = 0;
    let unavailable = false;
    const errors = [];
    const result = { kind: "instant", registrationId: `fixture-${width}`, webinarId, title: "AI創業家｜用AI打造你的第一個賺錢系統",
      watchUrl: `https://icta-webinar.com/webinar/${webinarId}?watchToken=fixture-private` };
    await page.evaluateOnNewDocument(() => {
      window.fbq = (...args) => {
        const events = JSON.parse(sessionStorage.getItem("events") || "[]");
        events.push(args); sessionStorage.setItem("events", JSON.stringify(events));
      };
    });
    page.on("pageerror", error => errors.push(error.message));
    await page.setRequestInterception(true);
    page.on("request", request => {
      const url = new URL(request.url());
      if (url.pathname.startsWith("/api/sellcase/handoff/")) {
        assert.equal(url.searchParams.get("funnel"), "entrepreneur");
        if (url.pathname.endsWith("/exchange")) {
          exchanges++;
          assert.deepEqual(JSON.parse(request.postData()), { handoff: "fixture-handoff" });
        }
        return request.respond({ status: unavailable ? 404 : 200, contentType: "application/json",
          body: JSON.stringify(unavailable ? { message: "尚未確認報名資訊" } : url.pathname.endsWith("/session") ? { ready: true } : result) });
      }
      if (url.origin !== origin) return request.abort();
      request.continue();
    });
    await page.goto(`${origin}/thank-you?handoff=fixture-handoff&email=private#token=private`, { waitUntil: "networkidle0" });
    await page.waitForSelector('[data-testid="link-watch-now"]');
    assert.equal(exchanges, 1);
    assert.equal(await page.evaluate(() => location.search + location.hash), "");
    assert.equal(await page.$eval('[data-testid="link-watch-now"]', e => e.href), result.watchUrl);
    await page.reload({ waitUntil: "networkidle0" });
    assert.equal(exchanges, 1);
    const events = await page.evaluate(() => JSON.parse(sessionStorage.getItem("events") || "[]").filter(e => e[1] === "CompleteRegistration"));
    assert.equal(events.length, 1);
    assert.equal(events[0][2].content_name, "AI創業家 線上說明會");
    assert.equal(JSON.stringify(events).includes("private"), false);
    result.kind = "scheduled"; result.startsAt = "2026-12-01T12:00:00.000Z";
    await page.reload({ waitUntil: "networkidle0" });
    await page.waitForSelector('[data-testid="link-join-webinar"]');
    assert.match(await page.$eval('[data-testid="text-starts-at"]', e => e.textContent), /20:00/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    unavailable = true;
    await page.reload({ waitUntil: "networkidle0" });
    await page.waitForSelector('[data-testid="status-unavailable"]');
    assert.equal(await page.$('[data-testid="link-watch-now"]'), null);
    assert.match(await page.$eval('[data-testid="status-unavailable"]', e => e.parentElement.textContent), /AI 創業家/);
    assert.ok(await page.$('[data-testid="link-support-line"]'));
    assert.deepEqual(errors, []);
    assert.equal(await page.evaluate(() => [...document.scripts].some(s => s.src.includes("ewebinar"))), false);
    console.log(`PASS ${width}px: verified instant/scheduled, URL cleanup, refresh/dedupe, safe fallback, no eWebinar`);
    await page.close();
  }
} finally { await browser.close(); }
