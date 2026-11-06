import assert from "node:assert/strict";
import puppeteer from "puppeteer";
const browser = await puppeteer.launch({headless:true,executablePath:"/repl/tools/bin/chromium",args:["--no-sandbox"]});
try {
  for (const width of [390,1280]) {
    const page = await browser.newPage(); await page.setViewport({width,height:900});
    let exchanges=0, gets=0;
    const result={kind:"instant",registrationId:`fixture-${width}`,webinarId:"fixture-webinar",title:"體驗課",
      watchUrl:"https://icta-webinar.com/webinar/fixture-webinar?watchToken=synthetic"};
    await page.evaluateOnNewDocument(()=>{
      window.fbq=(...args)=>{const events=JSON.parse(sessionStorage.getItem("test-events")||"[]"); events.push(args);sessionStorage.setItem("test-events",JSON.stringify(events));};
    });
    await page.setRequestInterception(true);
    page.on("request",r=>{
      const u=new URL(r.url());
      if(u.pathname.startsWith("/api/")){
        let data={},status=200;
        if(u.pathname.endsWith("/handoff/session")) data={ready:true};
        else if(u.pathname.endsWith("/handoff/exchange")){
          exchanges++;assert.deepEqual(JSON.parse(r.postData()),{handoff:"synthetic-handoff"});data=result;
        } else if(u.pathname.endsWith("/handoff/result")) {gets++;data=result;}
        else status=404;
        return r.respond({status,contentType:"application/json",body:JSON.stringify(data)});
      }
      if(u.origin!=="http://localhost")return r.abort();
      r.continue();
    });
    await page.goto("http://localhost/physical-classes/thanks?handoff=synthetic-handoff&watchUrl=evil",{waitUntil:"networkidle0"});
    await page.waitForSelector('[data-testid="link-watch-now"]');
    assert.equal(exchanges,1);
    assert.equal(await page.evaluate(()=>location.search+location.hash),"");
    await page.reload({waitUntil:"networkidle0"});
    assert.equal(exchanges,1);assert.ok(gets>=1);
    const events=await page.evaluate(()=>JSON.parse(sessionStorage.getItem("test-events")||"[]").filter(e=>e[1]==="CompleteRegistration"));
    assert.equal(events.length,1);
    assert.equal(JSON.stringify(events).includes("synthetic"),false);
    result.kind="scheduled";result.startsAt="2026-12-01T12:00:00.000Z";
    await page.reload({waitUntil:"networkidle0"});
    await page.waitForSelector('[data-testid="text-starts-at"]');
    assert.match(await page.$eval('[data-testid="text-starts-at"]',e=>e.textContent),/20:00/);
    assert.equal(await page.$('[data-testid="link-watch-now"]'),null);
    assert.equal(await page.$eval('[data-testid="link-join-webinar"]',e=>e.href),result.watchUrl);
    for (const watchUrl of [undefined, "https://icta-webinar.com.evil.example/webinar/test"]) {
      result.watchUrl=watchUrl;
      await page.reload({waitUntil:"networkidle0"});
      await page.waitForSelector('[data-testid="status-watch-invalid"]');
      assert.equal(await page.$('[data-testid="link-join-webinar"]'),null);
    }
    console.log(`PASS ${width}: exchange once, clean URL, reload, pixel dedupe/no tokens, scheduled Taipei time`);
    await page.close();
  }
} finally {await browser.close();}
