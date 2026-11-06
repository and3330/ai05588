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
    await page.waitForSelector('[data-testid="course-choice-staff"]');
    assert.equal(await page.$('[data-testid="course-choice-entrepreneur"]'),null);
    assert.equal(await page.$('[data-testid="link-entrepreneur-checkout"]'),null);
    assert.equal(await page.$('[data-testid="entrepreneur-panel"]'),null);
    assert.equal(submitted,null);
    assert.match(page.url(),/physical-classes\/checkout$/);
    console.log(`PASS ${width}px standalone founder removed from staff checkout; no live payment`);
  }
} finally {await browser.close();}
