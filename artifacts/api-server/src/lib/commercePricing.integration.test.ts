import assert from "node:assert/strict";
import crypto from "node:crypto";
import test, {after} from "node:test";
import {readCommercePricing,saveCommercePricing,founderPrice} from "./commercePricing";
import {STAFF_ATTENDANCE_POLICY} from "./staffAttendancePolicy";
after(async()=>{const {pool}=await import("@workspace/db");await pool.end();});
test("中央價格儲存、版本衝突、即時結帳、優惠碼與舊生不疊加、歷史快照（回滾）",async()=>{
  assert.notEqual(process.env.REPLIT_DEPLOYMENT,"1");
  const [{db},s,{eq},c]=await Promise.all([import("@workspace/db"),import("@workspace/db/schema"),import("drizzle-orm"),import("./courseBundleCommerce")]);
  const rollback=Symbol("rollback");
  try{await db.transaction(async tx=>{
    const before=await readCommercePricing(tx);
    const data=structuredClone(before);
    data.entrepreneur.priceTwd=9000;data.staff.priceTwd=13000;data.bundle.priceTwd=17000;
    data.monthlyLive.priceTwd=4000;
    const after=await saveCommercePricing(data,tx);
    assert.equal(await founderPrice(tx),9000);
    assert.equal(after.bundle.standaloneTotalTwd,22000);
    assert.equal(after.bundle.savingsTwd,5000);
    assert.equal(after.monthlyLive.priceTwd,4000);
    await assert.rejects(saveCommercePricing(data,tx),/已被更新/);
    const [user]=await tx.insert(s.usersTable).values({name:"Price fixture",email:`${crypto.randomUUID()}@example.invalid`,passwordHash:"not-a-password"}).returning();
    const code=`TEST${crypto.randomBytes(8).toString("hex")}`.toUpperCase();
    await tx.insert(s.partnerCodesTable).values({code,discountType:"fixed",discountValue:500,active:true,applicablePlanCodes:["entrepreneur-staff-live","ai-staff-package-live-standard"]});
    const input={userId:user.id,gateway:"stripe" as const,contractVersion:"v1.2",statusTokenHash:"fixture",
      attendanceConsent:true,attendancePolicyVersion:STAFF_ATTENDANCE_POLICY.version,partnerCode:code};
    const bundle=await c.reserveCourseBundle(tx,{...input,bundleOfferCode:"entrepreneur-staff-live",
      items:[{planCode:"ai-staff-monthly-live-year"},{planCode:"ai-staff-package-live-standard"}]});
    assert.equal(bundle.amountTwd,16500);
    assert.equal(bundle.items[1].onlineAmountTwd,0);
    assert.equal((bundle.checkoutData.partner as any).discountAmount,500);
    const [course]=await tx.select().from(s.coursesTable).where(eq(s.coursesTable.slug,"vibecoding"));
    await tx.insert(s.courseEnrollmentsTable).values({userId:user.id,courseId:course.id});
    await assert.rejects(c.reserveCourseBundle(tx,{...input,items:[{planCode:"ai-staff-package-live-standard"}]}),/舊生價/);
    const next=await readCommercePricing(tx);next.discounts.allowAlumniCouponStack=true;
    await saveCommercePricing(next,tx);
    const alumni=await c.reserveCourseBundle(tx,{...input,items:[{planCode:"ai-staff-package-live-standard"}]});
    assert.equal(alumni.amountTwd,next.staff.liveAlumniPriceTwd-500);
    const [old]=await tx.select().from(s.courseBundlesTable).where(eq(s.courseBundlesTable.id,bundle.id));
    assert.equal(old.amountTwd,16500,"儲存設定不重算既有訂單");
    // All supported gateways use the stored zero-price gift snapshot, for both modes.
    for (const gateway of ["stripe","ecpay","newebpay","airwallex","pay4u"] as const) {
      for (const planCode of ["ai-staff-package-physical","ai-staff-package-live-standard"]) {
        const [buyer]=await tx.insert(s.usersTable).values({name:"Gift fixture",email:`${crypto.randomUUID()}@example.invalid`,passwordHash:"not-a-password"}).returning();
        const giftOrder=await c.reserveCourseBundle(tx,{...input,userId:buyer.id,gateway,partnerCode:undefined,items:[{planCode}]});
        assert.equal(giftOrder.amountTwd,13000,"gift never increases new-student price");
        const gift=giftOrder.items.find(i=>i.planCode==="ai-staff-monthly-live-year")!;
        assert.ok(gift,"server includes gift even when client omits it");
        assert.equal(gift.onlineAmountTwd,0);
        assert.equal(gift.contentValidityMonths,12);
        const paid={gateway,reference:giftOrder.reference,amountTwd:giftOrder.amountTwd,currency:"TWD",providerPaymentId:crypto.randomUUID(),state:"paid" as const};
        await c.finalizeBundlePaymentInTransaction(tx,paid);
        const rights=await tx.select().from(s.timedCourseAccessTable).where(eq(s.timedCourseAccessTable.userId,buyer.id));
        const monthly=rights.filter(r=>r.kind==="monthly_live");
        assert.ok(monthly.length>0,"payment grants monthly access");
        for (const right of monthly) {
          const days=(right.expiresAt.getTime()-right.startsAt.getTime())/86400000;
          assert.ok(days>=365 && days<=366,"one calendar year");
        }
        await c.finalizeBundlePaymentInTransaction(tx,paid);
        assert.equal((await tx.select().from(s.timedCourseAccessTable).where(eq(s.timedCourseAccessTable.userId,buyer.id))).length,rights.length,"callback replay does not grant twice");
        const renewal=await c.reserveCourseBundle(tx,{...input,userId:buyer.id,gateway,partnerCode:undefined,items:[{planCode:"ai-staff-monthly-live-year"}]});
        assert.equal(renewal.amountTwd,4000,"standalone annual plan remains paid");
      }
    }
    throw rollback;
  });}catch(e){if(e!==rollback)throw e;}
});
