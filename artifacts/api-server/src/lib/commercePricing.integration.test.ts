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
    throw rollback;
  });}catch(e){if(e!==rollback)throw e;}
});
