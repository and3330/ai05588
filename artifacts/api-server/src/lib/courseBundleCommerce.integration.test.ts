import assert from "node:assert/strict";
import crypto from "node:crypto";
import test, { after } from "node:test";
import { db, pool } from "@workspace/db";
import * as s from "@workspace/db/schema";
import { and, eq, inArray, sql } from "drizzle-orm";
import { reserveCourseBundle, finalizeBundlePaymentInTransaction, attachBundleCheckout, failBundleCheckout, readDualCourseOffer, multiCourseDiscountTwd, refreshBundle, sessionsOverlap, validateBundleInput, type BundleInput } from "./courseBundleCommerce";
import { finalizeCohortPaymentInTransaction, getCohortIntentByReference, reserveCohort } from "./cohortCommerce";
import { getUserCourseAccess, isLessonAllowedByCourseAccess } from "./courseAccess";

after(async () => { await pool.end(); });
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
function guard() { assert.notEqual(process.env.NODE_ENV,"production"); assert.notEqual(process.env.REPLIT_DEPLOYMENT,"1"); }
async function rollback(fn:(tx:Tx)=>Promise<void>) {
  guard(); const marker = Symbol("rollback");
  try { await db.transaction(async tx => { await fn(tx); throw marker; }); } catch(error) { if (error !== marker) throw error; }
}
async function fixture(tx:Tx,capacity=30) {
  const key = `bundle-fixture-${crypto.randomUUID()}`;
  const courses = await tx.select().from(s.coursesTable).where(inArray(s.coursesTable.slug,["vibecoding","ai-video"]));
  assert.equal(courses.length,2,"The two authentic target course records must exist");
  const [product] = await tx.insert(s.productsTable).values({slug:key,title:"Disposable bundle test",originalPrice:10000,currency:"TWD",deadline:new Date("2099-01-01")}).returning();
  const plans = await tx.insert(s.productPlansTable).values(courses.flatMap((c,i) => [false,true].map(physical => ({
    productId:product.id,code:`${key}-${i}-${physical}`,title:`Fixture ${c.slug} ${physical}`,price:physical ? 6000 : 4000,
    grantsCourseCodes:[c.slug],includesPhysicalClass:physical,
  })))).returning();
  const cohorts = await tx.insert(s.physicalCohortsTable).values(courses.map((c,i) => ({
    courseId:c.id,name:key,location:"Disposable fixture",priceTwd:1000,newStudentPriceTwd:1000,alumniPriceTwd:1000,capacity,status:"open" as const,
    signupDeadline:new Date(Date.now()+7*86400_000),
    sessions:[{startsAt:new Date(Date.now()+(8+i)*86400_000).toISOString(),endsAt:new Date(Date.now()+(8+i)*86400_000+3600_000).toISOString()}],
  }))).returning();
  const [service] = await tx.insert(s.servicesTable).values({slug:key,name:"Original service",price:25000,currency:"TWD"}).returning();
  await tx.insert(s.productPlanServicesTable).values(plans.map(p => ({productPlanId:p.id,serviceId:service.id})));
  const users = await tx.insert(s.usersTable).values(Array.from({length:24},(_,i) => ({
    name:"Disposable fixture",email:`${key}-${i}@example.invalid`,passwordHash:"not-a-password",isActive:false,
  }))).returning();
  await tx.insert(s.commerceSettingsTable).values({key:"dual_course_offer",value:{enabled:true,discountTwd:500}})
    .onConflictDoUpdate({target:s.commerceSettingsTable.key,set:{value:{enabled:true,discountTwd:500}}});
  function input(userIndex=0,physical=[false,false],gateway:BundleInput["gateway"]="stripe"):BundleInput {
    return {userId:users[userIndex].id,gateway,contractVersion:"v1.2",statusTokenHash:"fixture-token",
      items:courses.map((c,i) => ({planCode:plans.find(p => p.grantsCourseCodes[0] === c.slug && p.includesPhysicalClass === physical[i])!.code,
        ...(physical[i] ? {cohortId:cohorts[i].id} : {}),addonIds:[service.id]}))};
  }
  return {key,courses,product,plans,cohorts,service,users,input};
}

test("all four baskets × five gateways: immutable lines, zero surcharge, atomic grants and idempotency (rollback)",async () => {
  await rollback(async tx => {
    const f = await fixture(tx);
    let index=0;
    for (const physical of [[false,false],[false,true],[true,false],[true,true]]) {
      for (const gateway of ["stripe","ecpay","newebpay","airwallex","pay4u"] as const) {
        const row = await reserveCourseBundle(tx,f.input(index++,physical,gateway));
        assert.equal(row.items.filter(i => i.cohort).length,physical.filter(Boolean).length);
        assert.equal(row.amountTwd,physical.reduce((n,p) => n+(p ? 6000 : 4000),0)+500-500);
        assert.equal(row.discountTwd,500);
        assert.ok(row.items.every(i => i.physicalAmountTwd === 0));
        const providerId = `fixture-${row.id}`;
        await attachBundleCheckout(tx,row.id,{type:"redirect",url:"https://example.invalid/never-called",providerId});
        const payment = {gateway,reference:row.reference,amountTwd:row.amountTwd,currency:"TWD",state:"paid" as const,providerPaymentId:providerId};
        assert.equal(await finalizeCohortPaymentInTransaction(tx,{...payment,reference:`${row.reference}unknown`}),false);
        assert.equal(await finalizeCohortPaymentInTransaction(tx,{...payment,gateway:gateway === "stripe" ? "ecpay" : "stripe"}),false);
        await assert.rejects(finalizeBundlePaymentInTransaction(tx,{...payment,amountTwd:row.amountTwd+1}),/金額/);
        await assert.rejects(finalizeBundlePaymentInTransaction(tx,{...payment,currency:"USD"}),/幣別/);
        await assert.rejects(finalizeBundlePaymentInTransaction(tx,{...payment,providerPaymentId:undefined}),/交易編號/);
        if (gateway === "stripe" || gateway === "airwallex") await assert.rejects(finalizeBundlePaymentInTransaction(tx,{...payment,providerPaymentId:"wrong"}),/交易編號/);
        // Unified callback dispatcher, not a bespoke untested fulfillment path.
        const firstNotices = new Set<number>();
        const replayNotices = new Set<number>();
        assert.equal(await finalizeCohortPaymentInTransaction(tx,payment,firstNotices),true);
        assert.equal(await finalizeCohortPaymentInTransaction(tx,payment,replayNotices),true);
        assert.deepEqual([...firstNotices], [row.orderId], "only newly paid orders request a post-commit Slack notice");
        assert.equal(replayNotices.size, 0, "paid callback replays must not notify Slack again");
        await finalizeCohortPaymentInTransaction(tx,{...payment,state:"failed"});
        await assert.rejects(attachBundleCheckout(tx,row.id,{type:"redirect",providerId:"wrong-provider",url:"https://example.invalid/wrong"}),/交易不符/);
        if (row.items.some(i=>i.cohort)) {
          const [seat]=await tx.select().from(s.cohortRegistrationsTable).where(eq(s.cohortRegistrationsTable.orderId,row.orderId));
          await assert.rejects(finalizeCohortPaymentInTransaction(tx,{...payment,reference:seat.reference}),/主付款/);
        }
        const [paid] = await tx.select().from(s.courseBundlesTable).where(eq(s.courseBundlesTable.id,row.id));
        assert.equal(paid.status,"confirmed");
        assert.equal((await tx.select().from(s.courseEnrollmentsTable).where(eq(s.courseEnrollmentsTable.userId,row.userId))).length,2);
        const [buyer]=await tx.select().from(s.usersTable).where(eq(s.usersTable.id,row.userId));
        assert.equal(buyer.courseTier,"none","paid rights must not blindly widen the account tier");
        for (const course of f.courses) {
          const access=await getUserCourseAccess(row.userId,course.id,tx);
          assert.equal(access.enrolled,true);
          assert.equal(isLessonAllowedByCourseAccess(access,1,"full"),true,"the actual lesson authorization authority grants paid legacy course content");
        }
        assert.equal((await tx.select().from(s.servicePurchasesTable).where(eq(s.servicePurchasesTable.orderId,row.orderId))).length,2);
        assert.equal((await tx.select().from(s.orderLinesTable).where(eq(s.orderLinesTable.orderId,row.orderId))).length,4);
      }
    }
  });
});

test("validation, reserve rollback, no coupon stacking, exact retry and paid snapshot integrity (rollback)",async () => {
  await rollback(async tx => {
    const f = await fixture(tx);
    const input=f.input(0,[true,true]);
    await assert.rejects(reserveCourseBundle(tx,{...input,partnerCode:"NO-STACK"}),/不可/);
    await assert.rejects(reserveCourseBundle(tx,{...input,items:[input.items[0],input.items[0]]}),/重複/);
    await assert.rejects(reserveCourseBundle(tx,{...input,items:input.items.map(i=>({planCode:i.planCode}))}),/選擇班次/);
    await assert.rejects(reserveCourseBundle(tx,{...input,items:[{...input.items[0],addonIds:[-1]},input.items[1]]}),/加購/);
    const online=f.input(0);
    await assert.rejects(reserveCourseBundle(tx,{...online,items:[online.items[0],online.items[0]]}),/不同/);
    const [unmapped]=await tx.insert(s.servicesTable).values({slug:`${f.key}-unmapped`,name:"Unmapped fixture",price:50000,currency:"TWD"}).returning();
    await assert.rejects(reserveCourseBundle(tx,{...online,items:[{...online.items[0],addonIds:[unmapped.id]},online.items[1]]}),/加購/);
    await tx.update(s.physicalCohortsTable).set({capacity:1}).where(eq(s.physicalCohortsTable.id,f.cohorts[1].id));
    const occupying=f.input(1,[true,true]);
    await reserveCourseBundle(tx,{...occupying,items:[occupying.items[1]]});
    await assert.rejects(tx.transaction(sub=>reserveCourseBundle(sub,input)),/名額已滿/);
    assert.equal((await tx.select().from(s.cohortRegistrationsTable).where(eq(s.cohortRegistrationsTable.userId,input.userId))).length,0);
    assert.equal((await tx.select().from(s.ordersTable).where(eq(s.ordersTable.userId,input.userId))).length,0);
    const overlapping=f.cohorts[0].sessions.map(s=>({startsAt:new Date(Date.parse(s.startsAt)+30*60_000).toISOString(),endsAt:new Date(Date.parse(s.endsAt)+30*60_000).toISOString()}));
    await tx.update(s.physicalCohortsTable).set({capacity:30,sessions:overlapping}).where(eq(s.physicalCohortsTable.id,f.cohorts[1].id));
    await assert.rejects(tx.transaction(sub=>reserveCourseBundle(sub,input)),/時間衝突/);
    await tx.update(s.physicalCohortsTable).set({sessions:f.cohorts[1].sessions}).where(eq(s.physicalCohortsTable.id,f.cohorts[1].id));
    const row=await reserveCourseBundle(tx,input);
    await assert.rejects(reserveCourseBundle(tx,input),/正在建立/);
    await attachBundleCheckout(tx,row.id,{type:"redirect",url:"https://example.invalid/fixture",providerId:"original-provider"});
    const resumed=await reserveCourseBundle(tx,{...input,items:[...input.items].reverse(),statusTokenHash:"new-token"});
    assert.equal(resumed.id,row.id); assert.equal(resumed.statusTokenHash,"new-token");
    await tx.update(s.productPlansTable).set({isActive:false,price:99999,grantsCourseCodes:[]}).where(inArray(s.productPlansTable.id,f.plans.map(p=>p.id)));
    await tx.update(s.servicesTable).set({isActive:false,name:"Changed",price:999900}).where(eq(s.servicesTable.id,f.service.id));
    const payment={gateway:row.gateway,reference:row.reference,amountTwd:row.amountTwd,currency:"TWD",state:"paid" as const,providerPaymentId:"original-provider"};
    // Force a failure after the first grant; savepoint proves neither course escapes.
    await assert.rejects(tx.transaction(async sub => {
      const badItems=[...row.items.map(i=>({...i}))];
      badItems[1].grant={version:1,mode:"legacy",planCode:badItems[1].planCode,courseSlugs:["missing-fixture-course"]};
      await sub.update(s.courseBundlesTable).set({items:badItems}).where(eq(s.courseBundlesTable.id,row.id));
      await sub.update(s.orderLinesTable).set({courseGrantSnapshot:badItems[1].grant}).where(and(eq(s.orderLinesTable.orderId,row.orderId),eq(s.orderLinesTable.productPlanId,badItems[1].planId)));
      await finalizeBundlePaymentInTransaction(sub,payment);
    }));
    assert.equal((await tx.select().from(s.courseEnrollmentsTable).where(eq(s.courseEnrollmentsTable.userId,row.userId))).length,0);
    assert.equal((await tx.select().from(s.servicePurchasesTable).where(eq(s.servicePurchasesTable.orderId,row.orderId))).length,0);
    const [pending]=await tx.select().from(s.courseBundlesTable).where(eq(s.courseBundlesTable.id,row.id));
    assert.equal(pending.paymentStatus,"pending");
    await assert.rejects(tx.transaction(async sub=>{
      const [line]=await sub.select().from(s.orderLinesTable).where(and(eq(s.orderLinesTable.orderId,row.orderId),eq(s.orderLinesTable.lineType,"service")));
      await sub.insert(s.servicePurchasesTable).values({orderId:row.orderId,orderLineId:line.id,userId:f.users[3].id,serviceId:line.serviceId,serviceNameSnapshot:line.titleSnapshot,status:"paid"});
      await finalizeBundlePaymentInTransaction(sub,payment);
    }),/履約紀錄衝突/);
    assert.equal((await tx.select().from(s.courseEnrollmentsTable).where(eq(s.courseEnrollmentsTable.userId,row.userId))).length,0);
    assert.equal((await tx.select().from(s.servicePurchasesTable).where(eq(s.servicePurchasesTable.orderId,row.orderId))).length,0);
    await finalizeBundlePaymentInTransaction(tx,payment);
    const purchases=await tx.select().from(s.servicePurchasesTable).where(eq(s.servicePurchasesTable.orderId,row.orderId));
    assert.ok(purchases.every(p=>p.serviceNameSnapshot==="Original service"));
    assert.equal(purchases.length,2);
  });
});

test("late payment keeps both courses and both services, never partly confirms seats (rollback)",async () => {
  await rollback(async tx => {
    const f=await fixture(tx,1);
    const row=await reserveCourseBundle(tx,f.input(0,[true,true]));
    await tx.update(s.courseBundlesTable).set({expiresAt:new Date(0)}).where(eq(s.courseBundlesTable.id,row.id));
    await tx.update(s.cohortRegistrationsTable).set({expiresAt:new Date(0)}).where(eq(s.cohortRegistrationsTable.orderId,row.orderId));
    const replacement=await reserveCourseBundle(tx,f.input(1,[true,true]));
    await finalizeBundlePaymentInTransaction(tx,{gateway:row.gateway,reference:row.reference,amountTwd:row.amountTwd,currency:"TWD",state:"paid",providerPaymentId:"late-provider"});
    const [paid]=await tx.select().from(s.courseBundlesTable).where(eq(s.courseBundlesTable.id,row.id));
    assert.equal(paid.status,"needs_review");
    const seats=await tx.select().from(s.cohortRegistrationsTable).where(eq(s.cohortRegistrationsTable.orderId,row.orderId));
    assert.ok(seats.every(s=>s.status==="needs_review" && s.paymentStatus==="paid"));
    assert.equal((await tx.select().from(s.courseEnrollmentsTable).where(eq(s.courseEnrollmentsTable.userId,row.userId))).length,2);
    assert.equal((await tx.select().from(s.servicePurchasesTable).where(eq(s.servicePurchasesTable.orderId,row.orderId))).length,2);
    assert.equal((await tx.select().from(s.cohortRegistrationsTable).where(eq(s.cohortRegistrationsTable.orderId,replacement.orderId))).filter(s=>s.status==="held").length,2);
  });
});

test("offer default, disabled dual, discount cap and noninclusive physical upgrade use authoritative amounts (rollback)",async()=>{
  await rollback(async tx=>{
    const f=await fixture(tx);
    await tx.delete(s.commerceSettingsTable).where(eq(s.commerceSettingsTable.key,"dual_course_offer"));
    assert.deepEqual(await readDualCourseOffer(tx),{enabled:true,discountTwd:0});
    const undiscounted=await reserveCourseBundle(tx,f.input(0));
    assert.equal(undiscounted.discountTwd,0);
    assert.equal(undiscounted.amountTwd,8500);
    await tx.insert(s.commerceSettingsTable).values({key:"dual_course_offer",value:{enabled:false,discountTwd:500}});
    await assert.rejects(reserveCourseBundle(tx,f.input(1)),/未開放/);
    const single=f.input(1);
    const one=await reserveCourseBundle(tx,{...single,items:[single.items[0]]});
    assert.equal(one.amountTwd,4250);
    assert.equal(one.discountTwd,0);
    await tx.update(s.commerceSettingsTable).set({value:{enabled:true,discountTwd:999999}}).where(eq(s.commerceSettingsTable.key,"dual_course_offer"));
    const upgrade=f.input(2);
    const capped=await reserveCourseBundle(tx,{...upgrade,items:upgrade.items.map((i,index)=>({...i,cohortId:f.cohorts[index].id}))});
    assert.equal(capped.discountTwd,8000);
    assert.equal(capped.amountTwd,2500,"services and optional seat surcharges are never discounted");
    assert.ok(capped.items.every(i=>i.physicalAmountTwd===1000 && !i.includesPhysicalClass));
  });
});

test("mixed scoped/legacy bundle grants usable guest lessons without widening scoped or historical rights (rollback)",async()=>{
  await rollback(async tx=>{
    const f=await fixture(tx);
    const input=f.input(0);
    const plan=f.plans.find(p=>p.code===input.items[0].planCode)!;
    const lessons=await tx.select().from(s.lessonsTable).where(eq(s.lessonsTable.courseId,f.courses[0].id)).limit(2);
    assert.equal(lessons.length,2);
    const [level]=await tx.insert(s.courseAccessLevelsTable).values({courseId:f.courses[0].id,code:f.key,title:"Fixture limited lesson",lessonIds:[lessons[0].id]}).returning();
    await tx.insert(s.productPlanCourseAccessLevelsTable).values({productPlanId:plan.id,courseId:f.courses[0].id,accessLevelId:level.id});
    const [historicalCourse]=await tx.insert(s.coursesTable).values({slug:f.key,title:"Unrelated historical fixture",isActive:true}).returning();
    await tx.insert(s.courseEnrollmentsTable).values({userId:f.users[0].id,courseId:historicalCourse.id,tier:"full",accessMode:"legacy"});
    const row=await reserveCourseBundle(tx,input);
    await finalizeCohortPaymentInTransaction(tx,{gateway:row.gateway,reference:row.reference,amountTwd:row.amountTwd,currency:"TWD",state:"paid",providerPaymentId:"mixed-provider"});
    const scoped=await getUserCourseAccess(row.userId,f.courses[0].id,tx);
    assert.equal(scoped.mode,"scoped");
    assert.equal(isLessonAllowedByCourseAccess(scoped,lessons[0].id,"full"),true,"included full-tier lesson is usable");
    assert.equal(isLessonAllowedByCourseAccess(scoped,lessons[1].id,"starter"),false,"unbought scoped lesson remains denied");
    const legacy=await getUserCourseAccess(row.userId,f.courses[1].id,tx);
    assert.equal(isLessonAllowedByCourseAccess(legacy,lessons[1].id,"full"),true,"legacy course paid rights are effective for a global-none guest");
    assert.equal((await getUserCourseAccess(row.userId,historicalCourse.id,tx)).legacyTier,"none","unrelated historical default-full enrollment is NOT widened");
    await tx.update(s.usersTable).set({courseTier:"starter"}).where(eq(s.usersTable.id,row.userId));
    assert.equal((await getUserCourseAccess(row.userId,historicalCourse.id,tx)).legacyTier,"starter","preexisting account rights are preserved");
    assert.equal((await getUserCourseAccess(row.userId,f.courses[1].id,tx)).legacyTier,"full","purchased local full rights remain additive");
    assert.equal(isLessonAllowedByCourseAccess(await getUserCourseAccess(row.userId,f.courses[0].id,tx),lessons[1].id,"starter"),false);
  });
});

test("single-to-bundle and bundle-to-single TIME conflicts reject in both directions (rollback)",async()=>{
  await rollback(async tx=>{
    const f=await fixture(tx);
    const [extra]=await tx.insert(s.physicalCohortsTable).values({
      courseId:f.cohorts[0].courseId,name:f.key,location:"Overlap fixture",priceTwd:1000,capacity:30,status:"open",
      signupDeadline:f.cohorts[0].signupDeadline,sessions:f.cohorts[0].sessions.map(s=>({
        startsAt:new Date(Date.parse(s.startsAt)+30*60_000).toISOString(),endsAt:new Date(Date.parse(s.endsAt)+30*60_000).toISOString(),
      })),
    }).returning();
    const input=f.input(0,[true,true]);
    await reserveCourseBundle(tx,input);
    const single={userId:input.userId,cohortId:extra.id,mode:"bundle" as const,gateway:"stripe" as const,contractVersion:"v1.2",planCode:input.items[0].planCode};
    await assert.rejects(tx.transaction(sub=>reserveCohort(sub,single)),/時間衝突/);
    const second=f.input(1,[true,true]);
    await reserveCohort(tx,{...single,userId:second.userId});
    await assert.rejects(tx.transaction(sub=>reserveCourseBundle(sub,second)),/時間衝突/);
    for(const userId of [input.userId,second.userId]) assert.equal((await tx.select().from(s.ordersTable).where(eq(s.ordersTable.userId,userId))).length,1);
  });
});

test("paid bundle status reflects admin seat cancellation without changing paid rights or snapshots (rollback)",async()=>{
  await rollback(async tx=>{
    const f=await fixture(tx);
    const row=await reserveCourseBundle(tx,f.input(0,[true,true]));
    const payment={gateway:row.gateway,reference:row.reference,amountTwd:row.amountTwd,currency:"TWD",state:"paid" as const,providerPaymentId:"cancelled-seat-provider"};
    await finalizeCohortPaymentInTransaction(tx,payment);
    assert.equal((await refreshBundle(tx,row)).status,"confirmed");
    const {cancelCohortRegistrations}=await import("../routes/cohorts");
    await tx.update(s.physicalCohortsTable).set({status:"cancelled"}).where(eq(s.physicalCohortsTable.id,f.cohorts[0].id));
    await cancelCohortRegistrations(tx,f.cohorts[0].id);
    const reviewed=await refreshBundle(tx,row);
    assert.equal(reviewed.status,"needs_review");
    assert.equal(reviewed.needsReview,true);
    assert.equal(reviewed.paymentStatus,"paid");
    assert.match(reviewed.reviewReason!,/取消.*尚未退款/);
    assert.deepEqual(reviewed.items,row.items,"original purchased schedules and amounts remain immutable");
    await finalizeCohortPaymentInTransaction(tx,payment);
    assert.equal((await refreshBundle(tx,row)).status,"needs_review","callback replay cannot restore cancelled success");
    assert.equal((await tx.select().from(s.courseEnrollmentsTable).where(eq(s.courseEnrollmentsTable.userId,row.userId))).length,2);
    assert.equal((await tx.select().from(s.servicePurchasesTable).where(eq(s.servicePurchasesTable.orderId,row.orderId))).length,2);
    const [order]=await tx.select().from(s.ordersTable).where(eq(s.ordersTable.id,row.orderId));
    assert.equal(order.status,"paid");
  });
});

test("two separate connections competing in opposite item order reserve both final seats or neither",async () => {
  guard();
  let f:Awaited<ReturnType<typeof fixture>>|undefined;
  let originalOffer:typeof s.commerceSettingsTable.$inferSelect|undefined;
  try {
    [originalOffer]=await db.select().from(s.commerceSettingsTable).where(eq(s.commerceSettingsTable.key,"dual_course_offer"));
    f=await db.transaction(tx=>fixture(tx,1));
    const data=f;
    let ready=0; let release!:()=>void;
    const barrier=new Promise<void>(resolve=>{release=resolve;});
    const pids:number[]=[];
    const results=await Promise.allSettled([0,1].map(i=>db.transaction(async tx=>{
      await tx.execute(sql`SET LOCAL lock_timeout = '8s'`);
      const pid=await tx.execute(sql`SELECT pg_backend_pid() AS pid`); pids.push(Number(pid.rows[0].pid));
      if(++ready===2) release(); await barrier;
      const input=data.input(i,[true,true]);
      if(i) input.items.reverse();
      return reserveCourseBundle(tx,input);
    })));
    assert.equal(new Set(pids).size,2);
    assert.equal(results.filter(r=>r.status==="fulfilled").length,1);
    const rejected=results.find(r=>r.status==="rejected"); assert.ok(rejected?.status==="rejected");
    assert.match(rejected.reason.message,/名額已滿/);
    const rows=await db.select().from(s.courseBundlesTable).where(inArray(s.courseBundlesTable.userId,data.users.map(u=>u.id)));
    assert.equal(rows.length,1);
    const intent=await getCohortIntentByReference(rows[0].gateway,rows[0].reference);
    assert.equal(intent?.id,rows[0].id,"all gateway callbacks can resolve the durable parent reference");
    assert.ok(intent && "items" in intent);
    const seats=await db.select().from(s.cohortRegistrationsTable).where(inArray(s.cohortRegistrationsTable.cohortId,data.cohorts.map(c=>c.id)));
    assert.equal(seats.length,2); assert.equal(new Set(seats.map(s=>s.userId)).size,1);
    for (const seat of seats) assert.equal(await getCohortIntentByReference(seat.gateway,seat.reference),null,"child seats cannot be independently paid");
    assert.equal((await db.select().from(s.ordersTable).where(inArray(s.ordersTable.userId,data.users.map(u=>u.id)))).length,1);
    const {default:adminRouter}=await import("../routes/cohorts");
    const adminRoute=(path:string)=>(adminRouter as any).stack.find((l:any)=>l.route?.path===path).route.stack.at(-1).handle;
    const rosterResponse={body:undefined as any,json(body:unknown){this.body=body;return this;},send(body:unknown){this.body=body;return this;},setHeader(){}};
    await adminRoute("/admin/cohorts/:id/registrations")({params:{id:String(data.cohorts[0].id)}},rosterResponse,()=>{});
    assert.equal(rosterResponse.body.registrations[0].bundleId,rows[0].id);
    assert.equal(rosterResponse.body.registrations[0].amountTwd,rows[0].amountTwd);
    assert.equal(rosterResponse.body.registrations[0].amountScope,"parent_order_total_not_seat_charge");
    await adminRoute("/admin/cohorts/:id/registrations.csv")({params:{id:String(data.cohorts[0].id)}},rosterResponse,()=>{});
    assert.match(rosterResponse.body,/bundleId.*amountTwd.*amountScope/);
    assert.ok(rosterResponse.body.includes(rows[0].id));
    assert.ok(rosterResponse.body.includes("parent_order_total_not_seat_charge"));
    await db.transaction(tx=>attachBundleCheckout(tx,rows[0].id,{type:"redirect",url:"https://example.invalid/resume-only",providerId:"fixture-provider"}));
    const {default:router}=await import("../routes/courseBundles");
    const route=(path:string)=>(router as any).stack.find((l:any)=>l.route?.path===path).route.stack.at(-1).handle;
    const response=()=>({code:200,body:undefined as any,status(code:number){this.code=code;return this;},json(body:unknown){this.body=body;return this;},setHeader(){}});
    const status=async (token?:string,userId?:number)=>{
      const res=response();
      await route("/course-bundles/:id/status")({params:{id:rows[0].id},session:{userId},query:{token}},res);
      return res;
    };
    assert.equal((await status()).code,404);
    assert.equal((await status("invalid-token")).code,404);
    assert.equal((await status(undefined,rows[0].userId)).body.bundle.id,rows[0].id);
    const password="disposable-fixture-password";
    await db.update(s.usersTable).set({passwordHash:await (await import("bcryptjs")).hash(password,4)}).where(eq(s.usersTable.id,rows[0].userId));
    const guest=async (submittedPassword:string)=>{
      const res=response();
      const userIndex=data.users.findIndex(u=>u.id===rows[0].userId);
      await route("/course-bundles/checkout")({session:{},ip:"127.0.0.1",body:{...data.input(userIndex,[true,true]),
        email:data.users[userIndex].email,name:"Disposable fixture",phone:"0900000000",password:submittedPassword}},res);
      return res;
    };
    assert.equal((await guest("wrong-password")).code,401);
    const resumed=await guest(password);
    assert.equal(resumed.code,200); assert.equal(resumed.body.resumed,true); assert.equal(resumed.body.bundleId,rows[0].id);
    assert.match(resumed.body.statusToken,/^[a-f0-9]{64}$/);
    const visible=await status(resumed.body.statusToken);
    assert.equal(visible.code,200);
    assert.equal(visible.body.checkout.url,"https://example.invalid/resume-only");
    assert.equal(visible.body.bundle.email,undefined,"status never leaks buyer identity");
    assert.ok(visible.body.bundle.items.every((i:any)=>i.grant===undefined),"no private entitlement internals");
    // Simulate provider-creation cleanup without calling a real gateway.
    await failBundleCheckout(rows[0].id);
    const cancelled=await status(resumed.body.statusToken);
    assert.equal(cancelled.body.bundle.status,"cancelled");
    assert.equal(cancelled.body.checkout,undefined);
    const cancelledSeats=await db.select().from(s.cohortRegistrationsTable).where(eq(s.cohortRegistrationsTable.orderId,rows[0].orderId));
    assert.ok(cancelledSeats.every(s=>s.status==="cancelled" && s.paymentStatus==="failed"));
    const [overlapping]=await db.insert(s.physicalCohortsTable).values({
      courseId:data.cohorts[0].courseId,name:data.key,location:"Cross-path fixture",priceTwd:1000,capacity:1,status:"open",
      signupDeadline:data.cohorts[0].signupDeadline,sessions:data.cohorts[0].sessions.map(s=>({
        startsAt:new Date(Date.parse(s.startsAt)+30*60_000).toISOString(),endsAt:new Date(Date.parse(s.endsAt)+30*60_000).toISOString(),
      })),
    }).returning();
    data.cohorts.push(overlapping);
    let crossReady=0; let crossRelease!:()=>void;
    const crossBarrier=new Promise<void>(resolve=>{crossRelease=resolve;});
    const crossPids:number[]=[];
    const crossInput=data.input(2,[true,true]);
    const crossResults=await Promise.allSettled([false,true].map(single=>db.transaction(async tx=>{
      await tx.execute(sql`SET LOCAL lock_timeout = '8s'`);
      const pid=await tx.execute(sql`SELECT pg_backend_pid() AS pid`); crossPids.push(Number(pid.rows[0].pid));
      if(++crossReady===2) crossRelease(); await crossBarrier;
      if(single) return reserveCohort(tx,{userId:crossInput.userId,cohortId:overlapping.id,mode:"bundle",gateway:"stripe",
        contractVersion:"v1.2",planCode:crossInput.items[0].planCode});
      return reserveCourseBundle(tx,crossInput);
    })));
    assert.equal(new Set(crossPids).size,2);
    assert.equal(crossResults.filter(r=>r.status==="fulfilled").length,1,"same buyer cannot reserve overlapping times across legacy and bundle APIs");
    const crossRejected=crossResults.find(r=>r.status==="rejected"); assert.ok(crossRejected?.status==="rejected");
    assert.match(crossRejected.reason.message,/時間衝突/);
    const crossOrders=await db.select().from(s.ordersTable).where(eq(s.ordersTable.userId,crossInput.userId));
    assert.equal(crossOrders.length,1,"loser path leaves no order, agreement, lines or seats");
    const crossSeats=await db.select().from(s.cohortRegistrationsTable).where(eq(s.cohortRegistrationsTable.userId,crossInput.userId));
    assert.equal(new Set(crossSeats.map(r=>r.orderId)).size,1);
  } finally {
    if(f) {
      const data=f;
      await db.transaction(async tx=>{
        const rows=await tx.select().from(s.ordersTable).where(inArray(s.ordersTable.userId,data.users.map(u=>u.id)));
        const orderIds=rows.map(r=>r.id);
        await tx.delete(s.courseBundlesTable).where(inArray(s.courseBundlesTable.userId,data.users.map(u=>u.id)));
        await tx.delete(s.cohortRegistrationsTable).where(inArray(s.cohortRegistrationsTable.cohortId,data.cohorts.map(c=>c.id)));
        if(orderIds.length) {
          await tx.delete(s.purchaseAgreementsTable).where(inArray(s.purchaseAgreementsTable.orderId,orderIds));
          await tx.delete(s.orderLinesTable).where(inArray(s.orderLinesTable.orderId,orderIds));
          await tx.delete(s.ordersTable).where(inArray(s.ordersTable.id,orderIds));
        }
        await tx.delete(s.physicalCohortsTable).where(inArray(s.physicalCohortsTable.id,data.cohorts.map(c=>c.id)));
        await tx.delete(s.productPlanServicesTable).where(inArray(s.productPlanServicesTable.productPlanId,data.plans.map(p=>p.id)));
        await tx.delete(s.productPlansTable).where(inArray(s.productPlansTable.id,data.plans.map(p=>p.id)));
        await tx.delete(s.productsTable).where(eq(s.productsTable.id,data.product.id));
        await tx.delete(s.servicesTable).where(eq(s.servicesTable.id,data.service.id));
        await tx.delete(s.usersTable).where(inArray(s.usersTable.id,data.users.map(u=>u.id)));
        if(originalOffer) await tx.update(s.commerceSettingsTable).set({value:originalOffer.value,updatedAt:originalOffer.updatedAt}).where(eq(s.commerceSettingsTable.key,"dual_course_offer"));
        else await tx.delete(s.commerceSettingsTable).where(eq(s.commerceSettingsTable.key,"dual_course_offer"));
      });
    }
  }
});

test("policy boundary: adjacency is not overlap and malformed arrays/coupons reject",()=>{
  assert.equal(sessionsOverlap([{startsAt:"2099-01-01T00:00:00Z",endsAt:"2099-01-01T01:00:00Z"}],
    [{startsAt:"2099-01-01T01:00:00Z",endsAt:"2099-01-01T02:00:00Z"}]),false);
  assert.equal(sessionsOverlap([{startsAt:"2099-01-01T23:30:00Z",endsAt:"2099-01-02T01:00:00Z"}],
    [{startsAt:"2099-01-02T00:30:00Z",endsAt:"2099-01-02T02:00:00Z"}]),true,"overlap across calendar midnight");
  assert.equal(sessionsOverlap([{startsAt:"2099-01-01T08:00:00+08:00",endsAt:"2099-01-01T09:00:00+08:00"}],
    [{startsAt:"2099-01-01T00:30:00Z",endsAt:"2099-01-01T02:00:00Z"}]),true,"compare instants, not date strings");
  assert.throws(()=>validateBundleInput({items:null} as unknown as BundleInput));
  assert.throws(()=>validateBundleInput({items:[null]} as unknown as BundleInput));
});
test("three courses in one order: three-course discount, fallback to the two-course amount, absurd counts rejected (rollback)",async()=>{
  assert.equal(multiCourseDiscountTwd({discountTwd:500},1),0);
  assert.equal(multiCourseDiscountTwd({discountTwd:500},2),500);
  assert.equal(multiCourseDiscountTwd({discountTwd:500},3),500,"unset three-course amount falls back");
  assert.equal(multiCourseDiscountTwd({discountTwd:500,tripleDiscountTwd:1500},3),1500);
  assert.equal(multiCourseDiscountTwd({discountTwd:500,tripleDiscountTwd:-1},3),500,"an invalid stored amount is ignored");
  assert.equal(multiCourseDiscountTwd({discountTwd:500,tripleDiscountTwd:1500},4),1500,"four courses use the three-course amount until a full-set amount is set");
  assert.equal(multiCourseDiscountTwd({discountTwd:500,tripleDiscountTwd:1500,quadDiscountTwd:6144},4),6144);
  assert.equal(multiCourseDiscountTwd({discountTwd:500,tripleDiscountTwd:1500,quadDiscountTwd:6144},7),6144,"more than four is still the full-set amount");
  assert.equal(multiCourseDiscountTwd({discountTwd:500,quadDiscountTwd:6144},3),500);
  await rollback(async tx=>{
    const key=`triple-fixture-${crypto.randomUUID()}`;
    const slugs=["vibecoding","ai-video","ai-starter"];
    const courses=await tx.select().from(s.coursesTable).where(inArray(s.coursesTable.slug,slugs));
    assert.equal(courses.length,3,"The three course records must exist");
    const [product]=await tx.insert(s.productsTable).values({slug:key,title:"Disposable triple test",originalPrice:10000,currency:"TWD",deadline:new Date("2099-01-01")}).returning();
    const plans=await tx.insert(s.productPlansTable).values(courses.map((c,i)=>({
      productId:product.id,code:`${key}-${i}`,title:`Fixture ${c.slug}`,price:3000+i*1000,grantsCourseCodes:[c.slug],
    }))).returning();
    const users=await tx.insert(s.usersTable).values(Array.from({length:4},(_,i)=>({
      name:"Disposable fixture",email:`${key}-${i}@example.invalid`,passwordHash:"not-a-password",isActive:false,
    }))).returning();
    const setOffer=async(value:Record<string,unknown>)=>{
      await tx.insert(s.commerceSettingsTable).values({key:"dual_course_offer",value:value as never})
        .onConflictDoUpdate({target:s.commerceSettingsTable.key,set:{value:value as never}});
    };
    const input=(userIndex:number,count:number):BundleInput=>({userId:users[userIndex].id,gateway:"stripe",contractVersion:"v1.2",statusTokenHash:"fixture-token",
      items:plans.slice(0,count).map(p=>({planCode:p.code}))});
    const sum=3000+4000+5000;

    await setOffer({enabled:true,discountTwd:500,tripleDiscountTwd:1500});
    const three=await reserveCourseBundle(tx,input(0,3));
    assert.equal(three.items.length,3);
    assert.equal(three.discountTwd,1500);
    assert.equal(three.amountTwd,sum-1500);
    const lines=await tx.select().from(s.orderLinesTable).where(eq(s.orderLinesTable.orderId,three.orderId));
    assert.equal(lines.length,3);
    assert.equal(lines.reduce((n,l)=>n+l.unitAmount,0),(sum-1500)*100,"the order lines add up to what is charged");

    await setOffer({enabled:true,discountTwd:500});
    const fallback=await reserveCourseBundle(tx,input(1,3));
    assert.equal(fallback.discountTwd,500);
    assert.equal(fallback.amountTwd,sum-500);
    const two=await reserveCourseBundle(tx,input(2,2));
    assert.equal(two.discountTwd,500);
    assert.equal(two.amountTwd,7000-500);

    await setOffer({enabled:false,discountTwd:500,tripleDiscountTwd:1500});
    // A buyer with no order waiting, so the refusal is the switched-off offer and not a resumed one.
    await assert.rejects(reserveCourseBundle(tx,input(3,3)),/未開放/);
    assert.throws(()=>validateBundleInput({...input(0,3),items:Array.from({length:21},(_,i)=>({planCode:`plan-${i}`}))}),/最多 20 門/);
    assert.throws(()=>validateBundleInput({...input(0,3),partnerCode:"ANY"}),/不可與優惠碼併用/);
  });
});

test("a seat-voucher package shares an order with another course: one payment, voucher issued once, other course granted (rollback)",async()=>{
  await rollback(async tx=>{
    const key=`mixed-fixture-${crypto.randomUUID()}`;
    await tx.insert(s.staffContentSettingsTable).values({key:"staff",value:{staffAccessLevelId:null,entrepreneurAccessLevelId:null,monthlyLiveEnabled:false}}).onConflictDoNothing();
    const [staffCourse]=await tx.select().from(s.coursesTable).where(eq(s.coursesTable.slug,"ai-staff-gorkbot"));
    const [starter]=await tx.select().from(s.coursesTable).where(eq(s.coursesTable.slug,"ai-starter"));
    assert.ok(staffCourse&&starter,"both course records must exist");
    const [product]=await tx.insert(s.productsTable).values({slug:key,title:"Disposable mixed test",originalPrice:12000,currency:"TWD",deadline:new Date("2099-01-01")}).returning();
    const [packagePlan]=await tx.insert(s.productPlansTable).values({productId:product.id,code:`${key}-package`,title:"Package fixture",
      grantsCourseCodes:[staffCourse.slug],price:12000,alumniPriceTwd:8000,seatDeliveryMode:"physical",includesPhysicalClass:true,allowPhysicalAddon:false}).returning();
    const [coursePlan]=await tx.insert(s.productPlansTable).values({productId:product.id,code:`${key}-course`,title:"Course fixture",
      grantsCourseCodes:[starter.slug],price:3280}).returning();
    const users=await tx.insert(s.usersTable).values(Array.from({length:3},(_,i)=>({
      name:"Disposable fixture",email:`${key}-${i}@example.invalid`,passwordHash:"not-a-password",isActive:false,
    }))).returning();
    await tx.insert(s.commerceSettingsTable).values({key:"dual_course_offer",value:{enabled:true,discountTwd:300} as never})
      .onConflictDoUpdate({target:s.commerceSettingsTable.key,set:{value:{enabled:true,discountTwd:300} as never}});
    const base={gateway:"stripe" as const,contractVersion:"v1.2",statusTokenHash:"fixture-token"};

    // The package on its own is priced exactly as before: no multi-course discount.
    const alone=await reserveCourseBundle(tx,{...base,userId:users[0].id,items:[{planCode:packagePlan.code}]});
    assert.equal(alone.amountTwd,12000);
    assert.equal(alone.discountTwd,0);

    const mixed=await reserveCourseBundle(tx,{...base,userId:users[1].id,items:[{planCode:coursePlan.code},{planCode:packagePlan.code}]});
    assert.equal(mixed.items.length,2);
    assert.equal(mixed.discountTwd,300,"two courses in one order");
    assert.equal(mixed.amountTwd,12000+3280-300);
    await assert.rejects(reserveCourseBundle(tx,{...base,userId:users[2].id,partnerCode:"ANY",items:[{planCode:coursePlan.code},{planCode:packagePlan.code}]}),/優惠碼/);

    const payment={gateway:"stripe" as const,reference:mixed.reference,amountTwd:mixed.amountTwd,currency:"TWD",providerPaymentId:`fixture-${mixed.id}`,state:"paid" as const};
    await attachBundleCheckout(tx,mixed.id,{type:"redirect",url:"https://example.invalid/never-called",providerId:payment.providerPaymentId});
    await finalizeBundlePaymentInTransaction(tx,payment);
    await finalizeBundlePaymentInTransaction(tx,payment);
    const vouchers=await tx.select().from(s.courseSeatEntitlementsTable).where(eq(s.courseSeatEntitlementsTable.bundleId,mixed.id));
    assert.equal(vouchers.length,1,"one class voucher, issued once");
    const enrolled=await tx.select().from(s.courseEnrollmentsTable).where(and(eq(s.courseEnrollmentsTable.userId,users[1].id),eq(s.courseEnrollmentsTable.courseId,starter.id)));
    assert.equal(enrolled.length,1,"the other course is granted by the same payment");
  });
});

test("any course can sell a class voucher: bought with a package in one order, each voucher redeemed for its own course (rollback)",async()=>{
  const {redeemCourseSeat}=await import("./courseSeats");
  await rollback(async tx=>{
    const key=`voucher-fixture-${crypto.randomUUID()}`;
    await tx.insert(s.staffContentSettingsTable).values({key:"staff",value:{staffAccessLevelId:null,entrepreneurAccessLevelId:null,monthlyLiveEnabled:false}}).onConflictDoNothing();
    const [staffCourse]=await tx.select().from(s.coursesTable).where(eq(s.coursesTable.slug,"ai-staff-gorkbot"));
    const [starter]=await tx.select().from(s.coursesTable).where(eq(s.coursesTable.slug,"ai-starter"));
    const [product]=await tx.insert(s.productsTable).values({slug:key,title:"Disposable voucher test",originalPrice:12000,currency:"TWD",deadline:new Date("2099-01-01")}).returning();
    const [packagePlan]=await tx.insert(s.productPlansTable).values({productId:product.id,code:`${key}-package`,title:"Package fixture",
      grantsCourseCodes:[staffCourse.slug],price:12000,alumniPriceTwd:8000,seatDeliveryMode:"physical",includesPhysicalClass:true,allowPhysicalAddon:false}).returning();
    const [classPlan]=await tx.insert(s.productPlansTable).values({productId:product.id,code:`${key}-class`,title:"In-person class fixture",
      grantsCourseCodes:[starter.slug],price:3280,seatDeliveryMode:"physical",includesPhysicalClass:true,allowPhysicalAddon:false}).returning();
    const cohorts=await tx.insert(s.physicalCohortsTable).values([starter,staffCourse].map((course,i)=>({
      courseId:course.id,name:`${key}-${i}`,location:"Disposable fixture",deliveryMode:"physical" as const,capacity:10,status:"open" as const,
      signupDeadline:new Date("2098-01-01"),sessions:[{startsAt:`2099-02-0${i+1}T01:30:00Z`,endsAt:`2099-02-0${i+1}T08:30:00Z`}],
    }))).returning();
    const [user]=await tx.insert(s.usersTable).values({name:"Disposable fixture",email:`${key}@example.invalid`,passwordHash:"not-a-password",isActive:false}).returning();
    await tx.insert(s.commerceSettingsTable).values({key:"dual_course_offer",value:{enabled:true,discountTwd:0} as never})
      .onConflictDoUpdate({target:s.commerceSettingsTable.key,set:{value:{enabled:true,discountTwd:0} as never}});

    // No date is asked for at purchase: both lines are vouchers.
    const order=await reserveCourseBundle(tx,{userId:user.id,gateway:"stripe",contractVersion:"v1.2",statusTokenHash:"fixture-token",
      items:[{planCode:classPlan.code},{planCode:packagePlan.code}]});
    assert.equal(order.amountTwd,3280+12000);
    assert.ok(order.items.every(i=>i.cohortId===null&&i.seatDeliveryMode==="physical"));
    const payment={gateway:"stripe" as const,reference:order.reference,amountTwd:order.amountTwd,currency:"TWD",providerPaymentId:`fixture-${order.id}`,state:"paid" as const};
    await attachBundleCheckout(tx,order.id,{type:"redirect",url:"https://example.invalid/never-called",providerId:payment.providerPaymentId});
    await finalizeBundlePaymentInTransaction(tx,payment);
    const vouchers=await tx.select().from(s.courseSeatEntitlementsTable).where(eq(s.courseSeatEntitlementsTable.bundleId,order.id));
    assert.equal(vouchers.length,2,"one voucher per course");
    const starterVoucher=vouchers.find(v=>v.courseSlug===starter.slug)!;
    await assert.rejects(redeemCourseSeat(tx,user.id,starterVoucher.id,cohorts[1].id),/.+/,"a voucher is not good for another course's class");
    const seat=await redeemCourseSeat(tx,user.id,starterVoucher.id,cohorts[0].id);
    assert.ok(seat,"the voucher books a class of its own course");
  });
});

test("local form retries: double click, switch method, delayed success and terminal replacement (rollback)",async () => {
  const {guardLocalCheckout,withLocalRetry} = await import("./localCheckoutRetry");
  await rollback(async tx => {
    const f = await fixture(tx);
    for (const [i,gw] of (["ecpay","newebpay"] as const).entries()) {
      const input = f.input(i,[false,false],gw);
      const reserve = async () => {
        await guardLocalCheckout(tx,input.userId,input);
        return reserveCourseBundle(tx,input);
      };
      const row = await reserve();
      await assert.rejects(reserve(), /正在建立/);
      await attachBundleCheckout(tx,row.id,{type:"form",fields:{}});
      input.gateway = gw === "ecpay" ? "newebpay" : "ecpay";
      await tx.update(s.ordersTable).set({status:"paid"}).where(eq(s.ordersTable.id,row.orderId));
      await assert.rejects(reserve(), /不一致/);
      await tx.update(s.ordersTable).set({status:"pending"}).where(eq(s.ordersTable.id,row.orderId));
      const settle = (payment: Parameters<typeof finalizeCohortPaymentInTransaction>[1]) => finalizeCohortPaymentInTransaction(tx,payment);
      await assert.rejects(withLocalRetry(reserve,async()=>({state:"unknown"}),settle),/不要重複付款/);
      await assert.rejects(withLocalRetry(reserve,async()=>({state:"wait",until:Date.now()+290_000}),settle),/約 5 分鐘/);
      await assert.rejects(withLocalRetry(reserve,async()=>({state:"paid"}),settle),/已付款/);
      if (gw === "newebpay") {
        await assert.rejects(withLocalRetry(reserve,async()=>({state:"atm",bank:"012",account:"1234567890",deadline:"2099-01-01"}),settle),/原訂單.*1234567890/);
        const next = await withLocalRetry(reserve,async()=>({state:"closed"}),settle);
        assert.notEqual(next.reference,row.reference);
        assert.equal(next.gateway,"ecpay");
        await assert.rejects(reserve(),/正在建立/);
        // The released order is paid after all (old tab): it is still booked, and a third payment is stopped.
        await settle({gateway:gw,reference:row.reference,amountTwd:row.amountTwd,currency:"TWD",state:"paid",providerPaymentId:"fixture-late-"+row.id});
        const [late] = await tx.select().from(s.courseBundlesTable).where(eq(s.courseBundlesTable.id,row.id));
        assert.equal(late.paymentStatus,"paid");
        await assert.rejects(reserve(),/已付款/);
      } else {
        await assert.rejects(withLocalRetry(reserve,async()=>{
          await settle({gateway:gw,reference:row.reference,amountTwd:row.amountTwd,currency:"TWD",state:"paid",providerPaymentId:"fixture-"+row.id});
          return {state:"closed"};
        },settle),/已付款/);
        const rows = await tx.select().from(s.courseBundlesTable).where(eq(s.courseBundlesTable.userId,input.userId));
        assert.equal(rows.length,1); assert.equal(rows[0].paymentStatus,"paid");
      }
    }
  });
});

test("seminar page sells 小學班 at its own price with a class voucher; hidden cards are refused (rollback)",async()=>{
  const {seminarGiftPlan}=await import("./courseBundleCommerce");
  await rollback(async tx=>{
    const key=`seminar-starter-${crypto.randomUUID()}`;
    const [course]=await tx.select().from(s.coursesTable).where(eq(s.coursesTable.slug,"ai-starter"));
    const [product]=await tx.select().from(s.productsTable).where(eq(s.productsTable.slug,"ai-starter"));
    assert.ok(course&&product,"幼幼班 course and product must exist");
    await tx.update(s.coursesTable).set({isActive:true}).where(eq(s.coursesTable.id,course.id));
    await tx.update(s.productsTable).set({isActive:true}).where(eq(s.productsTable.id,product.id));
    await tx.update(s.productPlansTable).set({isActive:true}).where(eq(s.productPlansTable.productId,product.id));
    const setOffer=(value:Record<string,unknown>)=>tx.insert(s.commerceSettingsTable).values({key:"seminar_offer_v2",value:value as never})
      .onConflictDoUpdate({target:s.commerceSettingsTable.key,set:{value:value as never}});
    await setOffer({enabled:true});
    const gift=await seminarGiftPlan(tx,"ai-starter");
    assert.ok(gift.plan&&gift.voucherMode,"幼幼班 needs a class-voucher plan");
    const [onlinePlan]=(await tx.select().from(s.productPlansTable).where(eq(s.productPlansTable.productId,product.id))).filter(p=>!p.includesPhysicalClass);
    const users=await tx.insert(s.usersTable).values([0,1,2].map(i=>({name:"Disposable fixture",email:`${key}-${i}@example.invalid`,passwordHash:"not-a-password",isActive:false}))).returning();
    const base=(i:number)=>({userId:users[i].id,gateway:"stripe" as const,contractVersion:"v1.2" as const,statusTokenHash:"fixture-token"});

    // Hidden by default: the two single-course cards. Not a card: the online plan.
    await assert.rejects(reserveCourseBundle(tx,{...base(0),seminarOfferCode:"seminar",items:[{planCode:"vibe02"}]}),/未開放/);
    if (onlinePlan) await assert.rejects(reserveCourseBundle(tx,{...base(0),seminarOfferCode:"seminar",items:[{planCode:onlinePlan.code}]}),/內容不符/);
    await assert.rejects(reserveCourseBundle(tx,{...base(0),seminarOfferCode:"seminar",partnerCode:"ANYCODE",items:[{planCode:gift.plan!.code}]}),/優惠碼/);

    const order=await reserveCourseBundle(tx,{...base(0),seminarOfferCode:"seminar",source:"seminar_offer:starter",items:[{planCode:gift.plan!.code}]});
    assert.equal(order.amountTwd,2980);
    assert.equal(order.items.length,1);
    assert.equal(order.items[0].seatDeliveryMode,gift.voucherMode);
    const payment={gateway:"stripe" as const,reference:order.reference,amountTwd:order.amountTwd,currency:"TWD",providerPaymentId:`fixture-${order.id}`,state:"paid" as const};
    await attachBundleCheckout(tx,order.id,{type:"redirect",url:"https://example.invalid/never-called",providerId:payment.providerPaymentId});
    await finalizeBundlePaymentInTransaction(tx,payment);
    await finalizeBundlePaymentInTransaction(tx,payment);
    const vouchers=await tx.select().from(s.courseSeatEntitlementsTable).where(eq(s.courseSeatEntitlementsTable.bundleId,order.id));
    assert.equal(vouchers.length,1,"exactly one class voucher, also after a repeated payment notice");
    assert.equal(vouchers[0].userId,users[0].id);
    assert.equal(vouchers[0].courseSlug,"ai-starter");
    const enrolled=await tx.select().from(s.courseEnrollmentsTable).where(and(eq(s.courseEnrollmentsTable.userId,users[0].id),eq(s.courseEnrollmentsTable.courseId,course.id)));
    assert.equal(enrolled.length,1,"the course is opened");

    // The same plan without the seminar code keeps its own price.
    const publicOrder=await reserveCourseBundle(tx,{...base(1),items:[{planCode:gift.plan!.code}]});
    assert.equal(publicOrder.amountTwd,gift.plan!.price);
    // The owner's price and switches are what counts.
    await setOffer({enabled:true,starterPriceTwd:1500,hiddenCards:["starter"]});
    await assert.rejects(reserveCourseBundle(tx,{...base(2),seminarOfferCode:"seminar",items:[{planCode:gift.plan!.code}]}),/未開放/);
    await setOffer({enabled:true,starterPriceTwd:1500,hiddenCards:[]});
    assert.equal((await reserveCourseBundle(tx,{...base(2),seminarOfferCode:"seminar",items:[{planCode:gift.plan!.code}]})).amountTwd,1500);
  });
});

test("seminar page sells 中學班 with 小學班, and AI 大學全修班 with everything for one year (rollback)",async()=>{
  const {STAFF_PACKAGE_CODES}=await import("./staffPackageCatalog");
  const {STAFF_ATTENDANCE_POLICY}=await import("./staffAttendancePolicy");
  const {seedCourses}=await import("../seed-courses");
  await rollback(async tx=>{
    const key=`seminar-plans-${crypto.randomUUID()}`;
    await seedCourses(tx);
    await tx.update(s.coursesTable).set({isActive:true}).where(inArray(s.coursesTable.slug,["ai-starter","ai-middle","ai-video","vibecoding","ai-staff-gorkbot"]));
    // The real catalogue rows when the database has them, else rows as the seed creates them.
    async function plan(slug:string,code:string,price:number,seat:"physical"|null){
      await tx.insert(s.productsTable).values({slug,title:slug,originalPrice:price,currency:"TWD",deadline:new Date("2099-01-01")}).onConflictDoNothing();
      const [product]=await tx.update(s.productsTable).set({isActive:true}).where(eq(s.productsTable.slug,slug)).returning();
      const set={productId:product.id,title:code,price,isActive:true,grantsCourseCodes:[slug],includesPhysicalClass:!!seat,seatDeliveryMode:seat,allowPhysicalAddon:false};
      await tx.insert(s.productPlansTable).values({code,...set}).onConflictDoUpdate({target:s.productPlansTable.code,set});
    }
    await plan("ai-starter","ai-starter-physical",3280,"physical");
    await plan("ai-middle","ai-middle-physical",18800,"physical");
    await plan("ai-video",`${key}-video`,1,null);
    await plan("ai-staff-gorkbot",STAFF_PACKAGE_CODES.physical,12800,"physical");
    await tx.update(s.productPlansTable).set({alumniPriceTwd:9800}).where(eq(s.productPlansTable.code,STAFF_PACKAGE_CODES.physical));
    await plan("ai-staff-gorkbot","ai-staff-monthly-live-year",3000,null);
    const content={staffAccessLevelId:null,entrepreneurAccessLevelId:null,monthlyLiveEnabled:true};
    await tx.insert(s.staffContentSettingsTable).values({key:"staff",value:content}).onConflictDoUpdate({target:s.staffContentSettingsTable.key,set:{value:content}});
    // Prices saved for the old plans must not reach the new ones.
    await tx.delete(s.commerceSettingsTable).where(eq(s.commerceSettingsTable.key,"seminar_offer_v2"));
    const old={enabled:true,starterPriceTwd:2000,bundlePriceTwd:18800} as never;
    await tx.insert(s.commerceSettingsTable).values({key:"seminar_offer",value:old}).onConflictDoUpdate({target:s.commerceSettingsTable.key,set:{value:old}});
    const users=await tx.insert(s.usersTable).values([0,1,2].map(i=>({name:"Disposable fixture",email:`${key}-${i}@example.invalid`,passwordHash:"not-a-password",isActive:false}))).returning();
    const base=(i:number)=>({userId:users[i].id,gateway:"stripe" as const,contractVersion:"v1.2" as const,statusTokenHash:"fixture-token"});
    const settle=async(order:Awaited<ReturnType<typeof reserveCourseBundle>>)=>{
      const payment={gateway:"stripe" as const,reference:order.reference,amountTwd:order.amountTwd,currency:"TWD",providerPaymentId:`fixture-${order.id}`,state:"paid" as const};
      await attachBundleCheckout(tx,order.id,{type:"redirect",url:"https://example.invalid/never-called",providerId:payment.providerPaymentId});
      await finalizeBundlePaymentInTransaction(tx,payment);
      await finalizeBundlePaymentInTransaction(tx,payment);
      return (await tx.select().from(s.courseSeatEntitlementsTable).where(eq(s.courseSeatEntitlementsTable.bundleId,order.id))).map(v=>v.courseSlug).sort();
    };
    const courseId=async(slug:string)=>(await tx.select().from(s.coursesTable).where(eq(s.coursesTable.slug,slug)))[0].id;

    // 中學班: keep both courses, swap its voucher for staff and add a year of recordings.
    const middleItems=[{planCode:"ai-middle-physical"}];
    await assert.rejects(reserveCourseBundle(tx,{...base(0),items:middleItems}),/方案頁/,"the shared checkout does not sell it");
    await assert.rejects(reserveCourseBundle(tx,{...base(0),seminarOfferCode:"seminar",partnerCode:"ANYCODE",items:middleItems}),/優惠碼/);
    const middleInput={seminarOfferCode:"seminar",items:middleItems,attendanceConsent:true,attendancePolicyVersion:STAFF_ATTENDANCE_POLICY.version};
    await assert.rejects(reserveCourseBundle(tx,{...base(0),...middleInput,attendanceConsent:false}),/參加條款/);
    const middle=await reserveCourseBundle(tx,{...base(0),...middleInput});
    assert.equal(middle.amountTwd,18800); assert.equal(middle.discountTwd,0);
    assert.deepEqual(middle.items.map(i=>[i.courseSlug,i.onlineAmountTwd]),[["ai-middle",18800],["ai-starter",0],["ai-staff-gorkbot",0]]);
    assert.match(middle.items[0].planTitle,/打造自己的超級 AI 小幫手/);
    assert.deepEqual(await settle(middle),["ai-staff-gorkbot","ai-starter"]);
    const staffId=await courseId("ai-staff-gorkbot");
    const access=await tx.select().from(s.timedCourseAccessTable).where(and(eq(s.timedCourseAccessTable.userId,users[0].id),eq(s.timedCourseAccessTable.kind,"recordings")));
    assert.deepEqual(access.map(r=>[r.courseId,r.kind]),[[staffId,"recordings"]]);
    const {nextAccessYear}=await import("./timedCourseAccess");
    assert.deepEqual(access[0].expiresAt,nextAccessYear(access[0].startsAt));
    const [seat]=await tx.select().from(s.courseSeatEntitlementsTable).where(and(eq(s.courseSeatEntitlementsTable.bundleId,middle.id),eq(s.courseSeatEntitlementsTable.courseId,staffId)));
    assert.equal(seat.deliveryMode,"any");
    assert.ok(seat.expiresAt && seat.expiresAt.getTime()>Date.now()+364*86400000);
    const {redeemCourseSeat}=await import("./courseSeats");
    const {setVoucherRedemption}=await import("./voucher-redemption-policy");
    await setVoucherRedemption(tx,staffId,true);
    const cohorts=await tx.insert(s.physicalCohortsTable).values((["physical","live"] as const).map(deliveryMode=>({courseId:staffId,deliveryMode,name:key,location:"Test",priceTwd:1000,newStudentPriceTwd:1000,alumniPriceTwd:1000,capacity:5,status:"open" as const,signupDeadline:new Date(Date.now()+86400000),sessions:[{startsAt:new Date(Date.now()+172800000).toISOString(),endsAt:new Date(Date.now()+176400000).toISOString()}]}))).returning();
    for (const cohort of cohorts) {
      await tx.execute(sql`SAVEPOINT test_staff_mode`);
      assert.ok(await redeemCourseSeat(tx,users[0].id,seat.id,cohort.id));
      await assert.rejects(redeemCourseSeat(tx,users[0].id,seat.id,cohorts.find(c=>c.id!==cohort.id)!.id),/已選過/);
      await tx.execute(sql`ROLLBACK TO SAVEPOINT test_staff_mode`);
    }
    for (const slug of ["ai-middle","ai-starter"]) {
      const enrolled=await tx.select().from(s.courseEnrollmentsTable).where(and(eq(s.courseEnrollmentsTable.userId,users[0].id),eq(s.courseEnrollmentsTable.courseId,await courseId(slug))));
      assert.equal(enrolled.length,1,`${slug} is opened`);
    }

    // AI 大學全修班: 39,800, five courses for one year, three vouchers, the meetings on the order.
    const university=await reserveCourseBundle(tx,{...base(1),seminarOfferCode:"seminar",bundleOfferCode:"entrepreneur-staff-physical",
      attendanceConsent:true,attendancePolicyVersion:STAFF_ATTENDANCE_POLICY.version,items:[{planCode:STAFF_PACKAGE_CODES.physical},{planCode:"ai-staff-monthly-live-year"}]});
    assert.equal(university.amountTwd,39800);
    // 12 months: ECPay and AI 大學全修班 only.
    const uni={seminarOfferCode:"seminar",bundleOfferCode:"entrepreneur-staff-physical",attendanceConsent:true,attendancePolicyVersion:STAFF_ATTENDANCE_POLICY.version,items:[{planCode:STAFF_PACKAGE_CODES.physical},{planCode:"ai-staff-monthly-live-year"}]};
    const twelve=await reserveCourseBundle(tx,{...base(2),...uni,gateway:"ecpay",installment:12});
    assert.equal(twelve.amountTwd,39800); assert.equal(twelve.checkoutData.installment,12);
    await assert.rejects(reserveCourseBundle(tx,{...base(2),...uni,gateway:"newebpay",installment:12}),/12 期/);
    await assert.rejects(reserveCourseBundle(tx,{...base(2),gateway:"ecpay",installment:12,seminarOfferCode:"seminar",items:middleItems}),/12 期/);
    await assert.rejects(reserveCourseBundle(tx,{...base(2),gateway:"ecpay",installment:12,items:[{planCode:"ai-starter-physical"}]}),/12 期/);
    await assert.rejects(reserveCourseBundle(tx,{...base(2),gateway:"ecpay",installment:12,seminarOfferCode:"seminar",bundleOfferCode:"entrepreneur-staff-physical",items:middleItems}),/內容不符/);
    // 中學班 keeps 3 and 6.
    assert.equal((await reserveCourseBundle(tx,{...base(2),gateway:"ecpay",installment:6,...middleInput})).amountTwd,18800); assert.equal(university.discountTwd,0);
    assert.match(university.items[0].planTitle,/AI 大學全修班/);
    assert.equal(university.checkoutData.coaching,undefined,"no coaching meetings are sold");
    assert.deepEqual(await settle(university),["ai-middle","ai-staff-gorkbot","ai-starter"]);
    const rights=(await tx.select().from(s.timedCourseAccessTable).where(eq(s.timedCourseAccessTable.userId,users[1].id))).filter(r=>r.kind==="recordings");
    for (const slug of ["ai-starter","ai-middle","ai-video","vibecoding","ai-staff-gorkbot"]) {
      const id=await courseId(slug), mine=rights.filter(r=>r.courseId===id);
      assert.equal(mine.length,1,`${slug} for one year, once`);
      const days=(mine[0].expiresAt.getTime()-mine[0].startsAt.getTime())/86400_000;
      assert.ok(days>=365&&days<=366,`${slug} lasts a year`);
      assert.equal((await getUserCourseAccess(users[1].id,id,tx as never)).enrolled,true);
      const forGood=await tx.select().from(s.courseEnrollmentsTable).where(and(eq(s.courseEnrollmentsTable.userId,users[1].id),eq(s.courseEnrollmentsTable.courseId,id)));
      assert.equal(forGood.length,0,`${slug} is not opened for good`);
    }
  });
});

test("幼幼班 is renamed AI 小學 once; a later admin name is kept (rollback)",async()=>{
  const {renameStarterCourse,newStarterName}=await import("./renameStarterCourse");
  assert.equal(newStarterName("AI大學幼幼班｜全齡學AI的入門必修課"),"AI 小學｜全齡學AI的入門必修課");
  assert.equal(newStarterName("幼幼班實體課(北、中、南）"),"AI 小學實體課(北、中、南）");
  assert.equal(newStarterName("三人同行實體課(北、中、南）"),"三人同行實體課(北、中、南）");
  await rollback(async tx=>{
    const title=async()=>(await tx.select().from(s.coursesTable).where(eq(s.coursesTable.slug,"ai-starter")))[0].title;
    const set=(value:string)=>tx.update(s.coursesTable).set({title:value}).where(eq(s.coursesTable.slug,"ai-starter"));
    await tx.delete(s.commerceSettingsTable).where(eq(s.commerceSettingsTable.key,"starter_course_renamed_2026_12_27"));
    await set("AI大學幼幼班｜全齡學AI的入門必修課");
    const [product]=await tx.select().from(s.productsTable).where(eq(s.productsTable.slug,"ai-starter"));
    const before=await tx.select().from(s.productPlansTable).where(eq(s.productPlansTable.productId,product.id));
    await renameStarterCourse(tx);
    assert.equal(await title(),"AI 小學｜全齡學AI的入門必修課");
    const plans=await tx.select().from(s.productPlansTable).where(eq(s.productPlansTable.productId,product.id));
    assert.ok(plans.every(p=>!p.title.includes("幼幼班")));
    assert.deepEqual(plans.map(p=>[p.code,p.price,p.isActive]).sort(),before.map(p=>[p.code,p.price,p.isActive]).sort(),"only titles change");
    await set("幼幼班 admin choice");
    await renameStarterCourse(tx);
    assert.equal(await title(),"幼幼班 admin choice");
  });
});
