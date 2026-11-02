import assert from "node:assert/strict";
import puppeteer from "puppeteer";
const browser = await puppeteer.launch({ headless:true, executablePath:"/repl/tools/bin/chromium", args:["--no-sandbox"] });
try {
  const page=await browser.newPage();
  for (const width of [390,1280]) {
    await page.setViewport({width,height:900});
    await page.goto("http://localhost:80/physical-classes/checkout",{waitUntil:"networkidle2"});
    await page.waitForSelector('[data-testid="course-choice-staff"]');
    assert.match(await page.$eval('[data-testid="course-choice-entrepreneur"]',e=>e.textContent),/8,800/);
    await page.click('[data-testid="course-choice-staff"]');
    await page.click('[data-testid="button-package-live"]');
    assert.match(await page.$eval('[data-testid="course-choice-staff"]',e=>e.textContent),/8,800/);
    await page.click('[data-testid="course-choice-bundle"]');
    assert.match(await page.$eval('[data-testid="course-choice-bundle"]',e=>e.textContent),/17,600/);
    assert.match(await page.$eval('[data-testid="course-choice-bundle"]',e=>e.textContent),/16,800/);
    await page.click('[data-testid="button-package-physical"]');
    assert.match(await page.$eval('[data-testid="course-choice-bundle"]',e=>e.textContent),/21,600/);
    await page.click('[data-testid="course-choice-staff"]');
    assert.match(await page.$eval('[data-testid="course-choice-staff"]',e=>e.textContent),/12,800/);
    console.log(`PASS ${width}px prices, delivery switch and bundle savings`);
  }
  await page.goto("http://localhost:80/physical-classes/register?courseSlug=ai-staff-gorkbot&offer=monthly-live",{waitUntil:"networkidle2"});
  assert.match(await page.$eval("main",e=>e.textContent),/不再單獨販售/);
  assert.equal(await page.$('[data-testid="button-pay"]'),null);
  console.log("PASS monthly standalone sale removed");
} finally { await browser.close(); }
