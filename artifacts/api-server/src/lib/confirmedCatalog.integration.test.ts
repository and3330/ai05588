import test, { after } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { db, pool } from "@workspace/db";
import { usersTable, timedCourseAccessTable, courseBundlesTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { readCommercePricing, saveCommercePricing } from "./commercePricing";
import { reserveCourseBundle, finalizeBundlePaymentInTransaction } from "./courseBundleCommerce";
import { STAFF_ATTENDANCE_POLICY } from "./staffAttendancePolicy";
import { STAFF_PACKAGE_CODES } from "./staffPackageCatalog";
after(() => pool.end());
test("confirmed catalog: split prices, new grants, free gift, alumni and immutable snapshots", async () => {
  assert.notEqual(process.env.REPLIT_DEPLOYMENT, "1");
  const rollback = Symbol("rollback");
  try { await db.transaction(async tx => {
    const prices = await readCommercePricing(tx);
    assert.equal(prices.entrepreneur.priceTwd,8800);
    assert.equal(prices.starter.priceTwd,3280);
    assert.equal(prices.staff.priceTwd,12800);
    assert.equal(prices.staff.livePriceTwd,8800);
    assert.equal(prices.bundle.priceTwd,16800);
    for (const gateway of ["stripe","ecpay","newebpay","airwallex","pay4u"] as const) {
      const [founder] = await tx.insert(usersTable).values({name:"Founder fixture",email:`${crypto.randomUUID()}@example.invalid`,passwordHash:"not-a-login"}).returning();
      const founderOrder = await reserveCourseBundle(tx,{userId:founder.id,gateway,contractVersion:"v1.2",statusTokenHash:"fixture",items:[{planCode:"vibe02"}]});
      assert.equal(founderOrder.amountTwd,8800);
      assert.equal(founderOrder.items.length,1);
      assert.equal(founderOrder.items[0].courseSlug,"vibecoding");
      assert.equal(founderOrder.items[0].cohortId,null);
      await finalizeBundlePaymentInTransaction(tx,{gateway,reference:founderOrder.reference,amountTwd:8800,currency:"TWD",providerPaymentId:crypto.randomUUID(),state:"paid"});
      assert.ok((await tx.select().from(timedCourseAccessTable).where(eq(timedCourseAccessTable.userId,founder.id))).some(r=>r.kind==="monthly_live"));
      for (const mode of ["physical","live"] as const) {
        for (const combined of [false,true]) {
          const [user] = await tx.insert(usersTable).values({name:"Catalog fixture",email:`${crypto.randomUUID()}@example.invalid`,passwordHash:"not-a-login"}).returning();
          const row = await reserveCourseBundle(tx,{userId:user.id,gateway,contractVersion:"v1.2",statusTokenHash:"fixture",
            attendanceConsent:true,attendancePolicyVersion:STAFF_ATTENDANCE_POLICY.version,
            items:[{planCode:STAFF_PACKAGE_CODES[mode]}],...(combined ? {bundleOfferCode:`entrepreneur-staff-${mode}`} : {})});
          assert.equal(row.amountTwd,combined ? 16800 : mode === "live" ? 8800 : 12800);
          const recording = row.items.find(i => i.contentAccessKind === "recordings")!;
          assert.equal(recording.grant.mode,"timed");
          if (recording.grant.mode === "timed") assert.deepEqual((recording.grant.courses as {courseSlug:string}[]).map(c=>c.courseSlug).sort(),
            combined ? ["ai-staff-gorkbot","vibecoding"] : ["ai-staff-gorkbot"]);
          assert.equal(row.items.find(i => i.contentAccessKind === "monthly_live")?.onlineAmountTwd,0);
          const payment = { gateway, reference: row.reference, amountTwd: row.amountTwd, currency:"TWD",
            providerPaymentId:crypto.randomUUID(), state:"paid" as const };
          await finalizeBundlePaymentInTransaction(tx,payment);
          const rights = await tx.select().from(timedCourseAccessTable).where(eq(timedCourseAccessTable.userId,user.id));
          assert.equal(rights.filter(r=>r.kind==="recordings").length,combined ? 2 : 1);
          assert.equal(rights.filter(r=>r.kind==="monthly_live").length,2);
          await finalizeBundlePaymentInTransaction(tx,payment);
          assert.equal((await tx.select().from(timedCourseAccessTable).where(eq(timedCourseAccessTable.userId,user.id))).length,rights.length);
          const alumni = await reserveCourseBundle(tx,{userId:user.id,gateway,contractVersion:"v1.2",statusTokenHash:"fixture",
            attendanceConsent:true,attendancePolicyVersion:STAFF_ATTENDANCE_POLICY.version,items:[{planCode:STAFF_PACKAGE_CODES[mode]}]});
          assert.equal(alumni.amountTwd,mode==="physical" ? 8000 : 6888);
          await assert.rejects(reserveCourseBundle(tx,{userId:user.id,gateway,contractVersion:"v1.2",statusTokenHash:"fixture",items:[{planCode:"ai-staff-monthly-live-year"}]}),/不開放單獨/);
        }
      }
    }
    const input=await readCommercePricing(tx);
    input.staff.livePriceTwd=9000;
    const saved=await saveCommercePricing(input,tx);
    assert.equal(saved.staff.livePriceTwd,9000);
    assert.equal(saved.staff.priceTwd,12800);
    assert.ok((await tx.select().from(courseBundlesTable)).some(r=>r.amountTwd===8800));
    throw rollback;
  }); } catch(e) { if(e!==rollback) throw e; }
});
