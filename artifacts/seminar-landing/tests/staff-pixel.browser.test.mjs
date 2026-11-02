import assert from "node:assert/strict";
import puppeteer from "puppeteer";

const browser = await puppeteer.launch({ headless: true, executablePath: "/repl/tools/bin/chromium", args: ["--no-sandbox"] });
const base = process.env.COHORT_TEST_URL || "http://localhost:80";
const webinarId = "53d161f6-68b7-4876-b2f3-ebba3f61d752";
try {
  const page = await browser.newPage();
  let paid = false;
  await page.evaluateOnNewDocument(() => {
    window.pixelEvents = [];
    window.fbq = (...args) => window.pixelEvents.push(args);
  });
  await page.setRequestInterception(true);
  page.on("request", r => {
    const u = new URL(r.url());
    if (u.origin === "https://icta-webinar.com") return r.respond({ contentType: "text/html", body: "<html><body>Mock registration form</body></html>" });
    if (u.pathname === "/api/sellcase/registration") return r.respond({ contentType: "application/json", body: JSON.stringify({ canRegister: true, webinarId, registrationUrl: `https://icta-webinar.com/register/${webinarId}`, webinarTitle: "測試" }) });
    if (u.pathname === "/api/course-bundles/pixel-test/status") return r.respond({ contentType: "application/json", body: JSON.stringify({ bundle: { id: "pixel-test", status: paid ? "confirmed" : "held", paymentStatus: paid ? "paid" : "pending", amountTwd: 12800, items: [{ planCode: "ai-staff-package-live", courseTitle: "AI 超級主理人" }] } }) });
    if (u.pathname.startsWith("/api/")) return r.respond({ contentType: "application/json", body: "{}" });
    if (u.hostname.includes("facebook")) return r.abort();
    return r.continue();
  });
  for (const width of [390, 1280]) {
    await page.setViewport({ width, height: 900 });
    await page.goto(`${base}/physical-classes`, { waitUntil: "networkidle2" });
    assert.equal(await page.evaluate(() => window.pixelEvents.filter(e => e[1] === "ViewContent").length), 1);
    await page.evaluate(() => document.querySelector('[data-testid="final-register"]').click());
    await page.waitForSelector('iframe[title="SellCase 說明會報名表單"]');
    const signals = async (origin, correctSource, id = webinarId) => page.evaluate(({ origin, correctSource, id }) => {
      const iframe = document.querySelector('iframe[title="SellCase 說明會報名表單"]');
      window.dispatchEvent(new MessageEvent("message", { origin, source: correctSource ? iframe.contentWindow : window, data: { type: "livecast:registered", webinarId: id } }));
    }, { origin, correctSource, id });
    await signals("https://evil.example", true);
    await signals("https://icta-webinar.com", false);
    await signals("https://icta-webinar.com", true, "wrong");
    assert.equal(await page.evaluate(() => window.pixelEvents.filter(e => e[1] === "CompleteRegistration").length), 0);
    if (width === 390) {
      await signals("https://icta-webinar.com", true);
      await signals("https://icta-webinar.com", true);
      assert.equal(await page.evaluate(() => window.pixelEvents.filter(e => e[1] === "CompleteRegistration").length), 1);
    }
    assert.equal(await page.evaluate(() => window.pixelEvents.filter(e => e[1] === "StaffWebinarClick").length), 1);
    console.log(`PASS ${width}px view/click/registration origin+source+ID validation`);
  }
  await page.goto(`${base}/physical-class/status?bundleId=pixel-test`, { waitUntil: "networkidle2" });
  assert.equal(await page.evaluate(() => window.pixelEvents.filter(e => e[1] === "Purchase").length), 0);
  paid = true;
  await page.reload({ waitUntil: "networkidle2" });
  const purchase = await page.evaluate(() => window.pixelEvents.filter(e => e[1] === "Purchase"));
  assert.equal(purchase.length, 1);
  assert.equal(purchase[0][2].value, 12800);
  await page.reload({ waitUntil: "networkidle2" });
  assert.equal(await page.evaluate(() => window.pixelEvents.filter(e => e[1] === "Purchase").length), 0);
  console.log("PASS pending excluded; confirmed paid uses server amount; reload deduplicated");
} finally { await browser.close(); }
