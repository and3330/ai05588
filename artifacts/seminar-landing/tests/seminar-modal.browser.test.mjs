// No form submission, real handoff, or provider writes.
import assert from "node:assert/strict";
import puppeteer from "puppeteer";

const origin = `https://${process.env.REPLIT_DEV_DOMAIN}`;
const webinarId = "53d161f6-68b7-4876-b2f3-ebba3f61d752";
const browser = await puppeteer.launch({ headless: true, executablePath: "/repl/tools/bin/chromium", args: ["--no-sandbox"] });
try {
  for (const [width, path] of [[390, "/course/vibecoding"], [390, "/course/vibecoding/"], [1280, "/course/vibecoding/"]]) {
    const page = await browser.newPage();
    await page.setViewport({ width, height: 900 });
    let resultRequests = 0;
    await page.setRequestInterception(true);
    page.on("request", request => {
      const url = new URL(request.url());
      if (url.pathname === "/api/sellcase/registration") {
        return request.respond({ contentType: "application/json", body: JSON.stringify({
          canRegister: true, registrationUrl: `https://icta-webinar.com/register/${webinarId}`,
          webinarId, webinarTitle: "AI 超級主理人體驗課",
        }) });
      }
      if (url.origin === "https://icta-webinar.com" && url.pathname === `/embed/register/${webinarId}`) {
        return request.respond({ contentType: "text/html", body: "<label>姓名<input /></label><label>Email<input type=email /></label>" });
      }
      if (url.pathname === "/api/sellcase/handoff/result") {
        resultRequests++;
        assert.equal(url.searchParams.get("funnel"), "staff");
        return request.respond({ contentType: "application/json", body: JSON.stringify({ webinarId, registrationId: "fixture" }) });
      }
      if (url.origin !== origin) return request.abort();
      request.continue();
    });
    await page.goto(`${origin}${path}?utm_source=modal-test&email=private`, { waitUntil: "networkidle0" });
    const floating = await page.$('[data-testid="entrepreneur-floating-nav"]');
    assert.ok(floating);
    assert.equal(await floating.isVisible(), width < 1024);
    if (width < 1024) {
      const bounds = await floating.boundingBox();
      assert.ok(Math.abs(bounds.y + bounds.height - 900) < 2);
      await page.focus('[data-testid="entrepreneur-floating-register"]');
      await page.keyboard.press("Enter");
      await page.waitForSelector('[role="dialog"] iframe');
      await page.keyboard.press("Escape");
      await page.waitForSelector('[role="dialog"]', { hidden: true });
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      assert.equal(await floating.isVisible(), true);
    }
    const buttons = await page.$$("button");
    const targets = [];
    for (const button of buttons) {
      if ((await button.evaluate(e => e.textContent)).trim() === "報名說明會") targets.push(button);
    }
    assert.ok(targets.length > 0);
    for (const button of targets) {
      if (!await button.isVisible()) continue;
      await button.evaluate(e => e.click());
      await page.waitForSelector('[role="dialog"] iframe');
      const src = new URL(await page.$eval('[role="dialog"] iframe', e => e.src));
      assert.equal(src.pathname, `/embed/register/${webinarId}`);
      assert.equal(src.searchParams.get("utm_source"), "modal-test");
      assert.equal(src.searchParams.has("email"), false);
      assert.equal(new URL(page.url()).pathname, path);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      // A forged message from the top window cannot complete registration.
      await page.evaluate(() => window.postMessage({ type: "ai-university:handoff-ready" }, location.origin));
      await page.keyboard.press("Escape");
      await page.waitForSelector('[role="dialog"]', { hidden: true });
      assert.equal(resultRequests, 0);
    }
    console.log(`PASS ${width}px ${path}: responsive bottom nav, keyboard registration, safe UTM, Escape closes, forged completion rejected`);
    await page.close();
  }
} finally { await browser.close(); }
