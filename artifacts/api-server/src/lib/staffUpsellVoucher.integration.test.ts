import test, {after} from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {db,pool} from "@workspace/db";
import * as s from "@workspace/db/schema";
import {eq} from "drizzle-orm";
import {grantStaffUpsellVoucher,STAFF_UPSELL_COURSE} from "./staffUpsellVoucher";
import {redeemCourseSeat} from "./courseSeats";
import {nextAccessYear} from "./timedCourseAccess";
after(async()=>{await pool.end();});
test("staff upsell grants course and one universal voucher; replay never renews or replaces it (rollback)",async()=>{
  assert.notEqual(process.env.NODE_ENV,"production");
  assert.notEqual(process.env.REPLIT_DEPLOYMENT,"1");
  const rollback = Symbol();
  try {await db.transaction(async tx=>{
    const [course] = await tx.select().from(s.coursesTable).where(eq(s.coursesTable.slug,STAFF_UPSELL_COURSE));
    assert.ok(course);
    for (const mode of ["physical","live"] as const) {
      const [user] = await tx.insert(s.usersTable).values({email:`${randomUUID()}@example.invalid`,name:"Upsell fixture",passwordHash:"not-login"}).returning();
      await grantStaffUpsellVoucher(user.id,"stripe_upsell:fixture",tx);
      const [seat] = await tx.select().from(s.courseSeatEntitlementsTable).where(eq(s.courseSeatEntitlementsTable.userId,user.id));
      assert.equal(seat.deliveryMode,"any");assert.equal(seat.source,"upsell");
      assert.equal(seat.expiresAt!.toISOString(),nextAccessYear(seat.createdAt).toISOString());
      assert.equal((await tx.select().from(s.courseEnrollmentsTable).where(eq(s.courseEnrollmentsTable.userId,user.id))).length,1);
      const [cohort] = await tx.insert(s.physicalCohortsTable).values({
        courseId:course.id,name:"Upsell fixture",location:"Fixture",capacity:1,deliveryMode:mode,
        newStudentPriceTwd:12800,alumniPriceTwd:8000,status:"open",signupDeadline:new Date("2098-01-01"),
        sessions:[{startsAt:"2098-02-01T01:00:00Z",endsAt:"2098-02-01T08:00:00Z"}],
      }).returning();
      const result = await redeemCourseSeat(tx,user.id,seat.id,cohort.id);
      const [registration] = await tx.select().from(s.cohortRegistrationsTable).where(eq(s.cohortRegistrationsTable.id,result.registrationId));
      assert.equal(registration.amountTwd,0);assert.equal(registration.snapshot.deliveryMode,mode);
      assert.equal(registration.checkoutData.upsellReference,"stripe_upsell:fixture");
      await grantStaffUpsellVoucher(user.id,"stripe_upsell:fixture",tx);
      await grantStaffUpsellVoucher(user.id,"free_upsell:fixture",tx);
      const seats = await tx.select().from(s.courseSeatEntitlementsTable).where(eq(s.courseSeatEntitlementsTable.userId,user.id));
      assert.equal(seats.length,1);assert.equal(seats[0].registrationId,result.registrationId);
      assert.equal(seats[0].expiresAt!.toISOString(),seat.expiresAt!.toISOString());
    }
    throw rollback;
  });} catch(e) {if(e!==rollback)throw e;}
});
