import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { join, extname } from "node:path";
import puppeteer from "puppeteer";

const root = new URL("../dist/public/", import.meta.url).pathname;
const server = createServer((req, res) => {
  let file = join(root, new URL(req.url, "http://local").pathname);
  if (!existsSync(file) || !statSync(file).isFile()) file = join(root, "index.html");
  res.setHeader("Content-Type", ({ ".js": "text/javascript", ".css": "text/css", ".html": "text/html" })[extname(file)] || "application/octet-stream");
  res.end(readFileSync(file));
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await puppeteer.launch({ headless: true, executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || "/repl/tools/bin/chromium", args: ["--no-sandbox", "--disable-setuid-sandbox"] });
const id = "53d161f6-68b7-4876-b2f3-ebba3f61d752";
try {
  for (const width of [1280, 390]) {
    const page = await browser.newPage();
    await page.setViewport({ width, height: 850 });
    await page.setRequestInterception(true);
    let blocked = false;
    let releaseRegistration;
    const registrationReady = new Promise(resolve => { releaseRegistration = resolve; });
    page.on("request", async r => {
      const u = new URL(r.url());
      if (u.pathname === "/api/sellcase/registration") { await registrationReady; return r.respond({ contentType: "application/json", body: JSON.stringify({
        canRegister: true, webinarId: id, webinarTitle: "測試說明會", registrationUrl: `https://icta-webinar.com/register/${id}`,
      }) }); }
      if (u.origin === "https://icta-webinar.com") return blocked ? r.abort() : r.respond({ contentType: "text/html", body: "<html><input aria-label='姓名'></html>" });
      if (u.pathname.startsWith("/api/")) return r.respond({ contentType: "application/json", body: "{}" });
      if (u.origin !== base) return r.respond({ status: 204 });
      r.continue();
    });
    await page.goto(`${base}/physical-classes`, { waitUntil: "domcontentloaded" });
    const button = width < 1024 ? '[data-testid="floating-register"]' : '[data-testid="card-register"]';
    await page.waitForSelector(button);
    assert((await page.$eval(button, el => el.textContent)).includes("參加限時免費講座"));
    await page.$eval(button, el => el.click());
    await page.waitForSelector('[role="dialog"]');
    assert((await page.$eval('[role="dialog"]', el => el.innerText)).includes("正在載入報名表單"));
    releaseRegistration();
    await page.waitForSelector('[role="dialog"] iframe');
    assert.equal(page.url(), `${base}/physical-classes`);
    assert.equal(await page.$eval('[role="dialog"] iframe', el => el.src), `https://icta-webinar.com/embed/register/${id}`);
    const box = await page.$eval('[role="dialog"]', el => { const r = el.getBoundingClientRect(); return { x: r.x, width: r.width, bottom: r.bottom }; });
    assert(box.x >= 0 && box.width <= 481 && box.bottom <= 850);
    assert.equal(await page.evaluate(() => getComputedStyle(document.body).overflow), "hidden");
    assert.equal(await page.$eval('[role="dialog"] a', el => el.target), "_blank");
    await page.keyboard.press("Escape");
    await page.waitForSelector('[role="dialog"]', { hidden: true });
    await page.$eval(button, el => el.click());
    await page.waitForSelector('[role="dialog"]');
    await page.mouse.click(2, 2);
    await page.waitForSelector('[role="dialog"]', { hidden: true });
    blocked = true;
    await page.$eval(button, el => el.click());
    await page.waitForSelector('[role="dialog"]');
    await new Promise(r => setTimeout(r, 8200));
    assert((await page.$eval('[role="dialog"]', el => el.innerText)).includes("若表單未顯示"));
    assert.equal(await page.$eval('[role="dialog"] a', el => el.href), `https://icta-webinar.com/register/${id}`);
    await page.click('[aria-label="關閉報名視窗"]');
    await page.waitForSelector('[role="dialog"]', { hidden: true });
    await page.close();
  }
  console.log("PASS: desktop/mobile modal, embedded URL, scroll lock, Escape/backdrop/close, blocked iframe fallback");
} finally { await browser.close(); await new Promise(r => server.close(r)); }
