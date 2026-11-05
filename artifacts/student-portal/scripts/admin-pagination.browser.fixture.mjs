import assert from "node:assert/strict";
import puppeteer from "puppeteer";
const browser=await puppeteer.launch({executablePath:"/repl/tools/bin/chromium",headless:true,args:["--no-sandbox"]});
const base=process.env.PREVIEW_URL||`https://${process.env.REPLIT_DEV_DOMAIN}`;
try{
 for(const width of [1280,390]){
  for(const kind of ["users","orders"]){
   const page=await browser.newPage();await page.setViewport({width,height:900});
   const errors=[];const requests=[];
   page.on("pageerror",e=>errors.push(e.message));
   await page.setRequestInterception(true);
   page.on("request",req=>{
    const url=new URL(req.url());const p=url.pathname;
    if(!p.startsWith("/api/"))return req.continue();
    const reply=(data,headers={})=>req.respond({status:200,contentType:"application/json",headers,body:JSON.stringify(data)});
    if(p==="/api/auth/me")return reply({id:1,name:"Admin",email:"admin@example.invalid",role:"admin",isActive:true,credits:0});
    if(p===`/api/admin/${kind}`){
     requests.push(url.searchParams.toString());
     const n=Number(url.searchParams.get("page")||1);
     const search=url.searchParams.get("search")||"";
     const all=Array.from({length:23},(_,i)=>({
      id:i+1,name:`分頁學員${i+1}`,email:`student${i+1}@example.invalid`,role:"student",credits:0,isActive:true,
      createdAt:"2026-01-01",courses:[],courseTier:"none",
      orderNumber:`ORDER-${i+1}`,productName:`課程${i+1}`,userName:`分頁學員${i+1}`,
       userEmail:`student${i+1}@example.invalid`,source:"order",amount:100,currency:"TWD",status:"pending",
       ...(kind==="orders" && i<2 ? {
        orderNumber:i===0?"COH-fixture":"PUR-000002",
        productName:"AI 超級主理人｜實體班",planCode:i===1?"ai-staff-gorkbot":null,
        source:i===0?"order":"purchase",
       }:{}),
     })).filter(r=>!search||r.email.includes(search));
     return reply(all.slice((n-1)*10,n*10),{"X-Total-Count":String(all.length),"X-Page":String(n)});
    }
    if(p.endsWith("/region-stats"))return reply({regions:[]});
    return reply([]);
   });
   await page.goto(`${base}/student-portal/admin/${kind}`,{waitUntil:"networkidle2"});
   await page.waitForFunction(()=>document.body.innerText.includes("共 23 筆"));
    if(kind==="orders"){
     const text=await page.evaluate(()=>document.body.innerText);
     assert.ok(text.includes("本頁 2 筆課程"));
     assert.ok(text.includes("本頁 8 筆充值"));
     assert.equal(await page.$eval('option[value="ai-staff-gorkbot"]',e=>e.textContent),"AI 超級主理人");
     const row=await page.evaluate(()=>[...document.querySelectorAll("tbody tr")].find(r=>r.innerText.includes("COH-fixture"))?.innerText);
     assert.ok(row.includes("AI 超級主理人"));
     assert.ok(!row.includes("充值"));
    }
   await page.evaluate(()=>[...document.querySelectorAll("button")].find(b=>b.textContent==="下一頁").click());
   await page.waitForFunction(()=>document.body.innerText.includes("第 2／3 頁"));
   await page.waitForFunction(()=>document.body.innerText.includes("student11@example.invalid"));
   const input=await page.$('input[placeholder*="搜尋"]');
   assert.ok(input,"search input exists");
   await input.type("student23@example.invalid");
   await page.waitForFunction(()=>document.body.innerText.includes("共 1 筆"));
   assert.ok((await page.evaluate(()=>document.body.innerText)).includes("分頁學員23"));
   assert.ok(requests.every(q=>new URLSearchParams(q).has("page")),"no full-list request");
   assert.ok(requests.some(q=>new URLSearchParams(q).get("page")==="2"));
   assert.deepEqual(errors,[]);
   console.log(`PASS ${kind} ${width}px: 10 per page, next page, all-record search, reset page, no JS errors`);
   await page.close();
  }
 }
}finally{await browser.close();}
