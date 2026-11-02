import assert from "node:assert/strict";
import puppeteer from "puppeteer";
const browser=await puppeteer.launch({headless:true,executablePath:"/repl/tools/bin/chromium",args:["--no-sandbox"]});
try {
  const page=await browser.newPage();
  let submitted;
  await page.setRequestInterception(true);
  page.on("request",r=>{
    if(r.url().endsWith("/api/auth/me")) return void r.respond({status:200,contentType:"application/json",body:JSON.stringify({name:"Fixture",email:"fixture@example.invalid"})});
    if(r.url().endsWith("/api/course-bundles/checkout")) {
      submitted=JSON.parse(r.postData());
      return void r.respond({status:400,contentType:"application/json",body:JSON.stringify({message:"測試攔截：未建立訂單"})});
    }
    void r.continue();
  });
  for(const width of [390,1280]) {
    submitted=null;
    await page.setViewport({width,height:900});
    await page.goto("http://localhost:80/physical-classes/checkout",{waitUntil:"networkidle2"});
    await page.click('[data-testid="course-choice-entrepreneur"]');
    assert.equal(await page.$('[data-testid="link-entrepreneur-checkout"]'),null);
    assert.equal(await page.$('[data-testid="checkbox-attendance-consent"]'),null);
    await page.select('[data-testid="select-country"]',"+886");
    await page.type('[data-testid="input-phone"]',"0912345678");
    await page.click('[data-testid="radio-gateway-stripe"]');
    await page.click('[data-testid="checkbox-agree"]');
    await page.click('[data-testid="button-pay"]');
    await page.waitForFunction(()=>document.body.textContent.includes("測試攔截"));
    assert.deepEqual(submitted.items,[{planCode:"vibe02"}]);
    assert.equal(submitted.attendanceConsent,undefined);
    assert.equal(submitted.bundleOfferCode,undefined);
    assert.match(page.url(),/physical-classes\/checkout$/);
    console.log(`PASS ${width}px founder same-page purchase request; no live payment`);
  }
} finally {await browser.close();}
