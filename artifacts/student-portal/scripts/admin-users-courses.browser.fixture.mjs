import assert from "node:assert/strict";
import puppeteer from "puppeteer";
const browser=await puppeteer.launch({executablePath:"/repl/tools/bin/chromium",headless:true,args:["--no-sandbox"]});
const catalog=[{id:1,slug:"vibecoding",title:"AI 創業家"},{id:2,slug:"ai-video",title:"AI 影音"},
  {id:3,slug:"ai-staff-gorkbot",title:"AI 超級主理人"},{id:4,slug:"future-course",title:"未來新增課程"}];
const user={id:42,name:"測試學員",email:"fixture@example.invalid",role:"student",credits:0,isActive:true,
  createdAt:"2026-01-01",courses:[{courseId:1,slug:"vibecoding",title:"AI 創業家",totalLessons:0,completedLessons:0}],
  monthlyLiveExpiresAt:"2027-01-01"};
let rights=[{id:"right-1",title:"AI 超級主理人",kind:"monthly_live",startsAt:"2026-01-01",expiresAt:"2027-01-01",status:"active"}];
const calls=[];
try{
 for(const width of [1280,390]){
  const page=await browser.newPage();await page.setViewport({width,height:900});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));page.on("dialog",d=>d.accept());
  await page.setRequestInterception(true);
  page.on("request",req=>{
    const p=new URL(req.url()).pathname;const m=req.method();
    if(!p.startsWith("/api/"))return req.continue();
    const reply=data=>req.respond({status:200,contentType:"application/json",body:JSON.stringify(data)});
    if(p==="/api/auth/me")return reply({id:1,name:"Admin",role:"admin",email:"admin@example.invalid"});
    if(p==="/api/admin/courses")return reply(catalog);
    if(p==="/api/admin/users")return reply([user]);
    if(p.endsWith("/timeline"))return reply({user:{...user,lifecycleStage:"active"},events:[],notes:[],purchases:[],enrollments:[],enrollmentEvents:[]});
    if(p.endsWith("/timed-rights")){
      if(m==="POST"){const data=JSON.parse(req.postData());calls.push(data);
        if(data.action==="revoke")rights=rights.map(r=>({...r,status:"expired"}));
        else rights=[...rights,{...rights[0],id:"new",status:"active"}];
        return reply({success:true});}
      return reply({rights});
    }
    if(/\/courses\/[^/]+$/.test(p)&&m==="POST"){calls.push({course:p});return reply({success:true});}
    return reply([]);
  });
  await page.goto("http://127.0.0.1:80/student-portal/admin/users",{waitUntil:"networkidle0"});
  await page.waitForFunction(()=>document.body.innerText.includes("未來新增課程"));
  const click=async(text)=>{await page.waitForFunction(text=>[...document.querySelectorAll("button")].some(b=>b.textContent.includes(text)&&!b.disabled&&b.getBoundingClientRect().width>0),{},text);await page.evaluate(text=>{
    const b=[...document.querySelectorAll("button")].find(b=>b.textContent.includes(text)&&!b.disabled&&b.getBoundingClientRect().width>0);
    if(!b)throw new Error(`Missing ${text}`);b.click();
  },text);};
  await click("AI 超級主理人");await new Promise(r=>setTimeout(r,250));
  assert.ok(calls.some(c=>c.course?.endsWith("/ai-staff-gorkbot")));
  await click("每月直播年度");
  await page.waitForFunction(()=>document.body.innerText.includes("補發每月直播一年"));
  await click("補發每月直播一年");
  await page.waitForSelector('section[aria-label="每月直播與回放期間權益"] textarea');
  await page.type('section[aria-label="每月直播與回放期間權益"] textarea',"人工補發測試");
  await page.evaluate(()=>document.querySelector('section[aria-label="每月直播與回放期間權益"] form').requestSubmit());
  await page.waitForFunction(()=>!document.querySelector('section[aria-label="每月直播與回放期間權益"] form'));
  assert.ok(calls.some(c=>c.action==="grant_monthly_year"&&c.reason==="人工補發測試"));
  await page.waitForFunction(()=>[...document.querySelectorAll("button")].some(b=>b.textContent.includes("收回這筆權益")));
  await click("收回這筆權益");
  await page.type('section[aria-label="每月直播與回放期間權益"] textarea',"取消測試");
  await page.evaluate(()=>document.querySelector('section[aria-label="每月直播與回放期間權益"] form').requestSubmit());
  await page.waitForFunction(()=>document.body.innerText.includes("已到期／收回"));
  assert.ok(calls.some(c=>c.action==="revoke"&&c.rightId));
  assert.deepEqual(errors,[]);
  await page.screenshot({path:`/tmp/admin-users-rights-${width}.png`});await page.close();
 }
 console.log("PASS: dynamic all-course list, staff grant, monthly management, grant/revoke, desktop 1280 and mobile 390.");
}finally{await browser.close();}
