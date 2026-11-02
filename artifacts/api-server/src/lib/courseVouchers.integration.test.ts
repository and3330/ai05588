import assert from "node:assert/strict";
import crypto from "node:crypto";
import test, { after } from "node:test";
import { db, pool } from "@workspace/db";
import * as s from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { issueCourseVoucher, revokeCourseVoucher, voucherStatus } from "./courseVouchers";
import { redeemCourseSeat } from "./courseSeats";
import { setVoucherRedemption, voucherRedemptionEnabled } from "./voucher-redemption-policy";
import { nextAccessYear } from "./timedCourseAccess";
import { isBlockedTestAccount } from "./blockedTestAccounts";
import { reserveCourseBundle, finalizeBundlePaymentInTransaction } from "./courseBundleCommerce";
after(async () => { await pool.end(); });

test("production blocks bootstrap accounts, including normalized email; regular accounts and dev unaffected", () => {
  assert.equal(isBlockedTestAccount(" STUDENT1@TEST.COM ", "production"), true);
  assert.equal(isBlockedTestAccount("student2@test.com", undefined, "1"), true);
  assert.equal(isBlockedTestAccount("student1@test.com", "development", ""), false);
  assert.equal(isBlockedTestAccount("someone@example.com", "production"), false);
});
test("voucher issue, authorization, idempotency, expiry and free exactly-once redemption (rollback)", async () => {
  assert.notEqual(process.env.NODE_ENV, "production");
  assert.notEqual(process.env.REPLIT_DEPLOYMENT, "1");
  const rollback = Symbol(), key = crypto.randomUUID();
  try {
    await db.transaction(async tx => {
      const [admin] = await tx.insert(s.usersTable).values({ email: `${key}a@test.invalid`, name: "Admin", passwordHash: "test-only", role: "admin" }).returning();
      const [user] = await tx.insert(s.usersTable).values({ email: `${key}@test.invalid`, name: "Member", passwordHash: "test-only", role: "student" }).returning();
      const [other] = await tx.insert(s.usersTable).values({ email: `${key}b@test.invalid`, name: "Other", passwordHash: "test-only", role: "student" }).returning();
      const [course] = await tx.insert(s.coursesTable).values({slug: key, title: "New voucher course"}).returning();
      const [product] = await tx.insert(s.productsTable).values({slug:key,title:"Voucher product",currency:"TWD",originalPrice:10000,deadline:new Date("2099-01-01")}).returning();
      for (const mode of ["physical","live"] as const) {
        const [plan] = await tx.insert(s.productPlansTable).values({productId:product.id,code:`${key}-${mode}`,title:"Includes voucher",price:10000,grantsCourseCodes:[course.slug],includesPhysicalClass:true,seatDeliveryMode:mode}).returning();
        for (const gateway of ["stripe","ecpay","newebpay","airwallex","pay4u"] as const) {
          const [buyer] = await tx.insert(s.usersTable).values({email:`${key}-${mode}-${gateway}@test.invalid`,name:"Buyer",passwordHash:"fixture"}).returning();
          const bundle = await reserveCourseBundle(tx,{items:[{planCode:plan.code}],userId:buyer.id,gateway,contractVersion:"v1.2",statusTokenHash:"fixture"});
          assert.equal(bundle.items[0].cohortId,null);
          assert.equal(bundle.items[0].seatValidityMonths,12);
          // Existing pending purchases without the new validity snapshot stay unchanged.
          const legacy = gateway === "pay4u";
          if (legacy) await tx.update(s.courseBundlesTable).set({items:bundle.items.map(({seatValidityMonths:_,...item})=>item)}).where(eq(s.courseBundlesTable.id,bundle.id));
          const settle = {gateway,reference:bundle.reference,providerPaymentId:`vouchers-${key}-${mode}-${gateway}`,amountTwd:10000,currency:"TWD",state:"paid" as const};
          await finalizeBundlePaymentInTransaction(tx,settle); await finalizeBundlePaymentInTransaction(tx,settle);
          const issued = await tx.select().from(s.courseSeatEntitlementsTable).where(eq(s.courseSeatEntitlementsTable.bundleId,bundle.id));
          assert.equal(issued.length,1);
          assert.equal(issued[0].deliveryMode,mode);
          assert.equal(issued[0].expiresAt === null,legacy);
        }
      }
      const input = { courseId: course.id, userEmail: user.email.toUpperCase(), deliveryMode: "physical" as const, reason: "Customer gift", requestKey: crypto.randomUUID() };
      await assert.rejects(issueCourseVoucher(tx, user.id, input), /管理員/);
      const seat = await issueCourseVoucher(tx, admin.id, input);
      assert.equal(seat.expiresAt!.toISOString(), nextAccessYear(seat.createdAt).toISOString());
      assert.equal(seat.bundleId, null);
      assert.equal(seat.source, "admin");
      assert.equal((await issueCourseVoucher(tx, admin.id, input)).id, seat.id);
      await assert.rejects(issueCourseVoucher(tx, admin.id, {...input, reason:"changed"}), /已使用/);
      assert.equal(voucherStatus(seat), "available");
      assert.equal(voucherStatus(seat, seat.expiresAt!), "expired");
      assert.equal(voucherStatus({...seat, expiresAt:null}, new Date("2099-01-01")), "available");
      const [cohort] = await tx.insert(s.physicalCohortsTable).values({
        courseId: course.id, name: "Voucher class", location: "Taipei", deliveryMode: "physical", capacity: 1,
        newStudentPriceTwd: 10000, alumniPriceTwd: 8000, signupDeadline: new Date("2098-01-01"), status: "open",
        sessions: [{startsAt:"2098-02-01T01:30:00Z",endsAt:"2098-02-01T08:30:00Z"}],
      }).returning();
      await assert.rejects(redeemCourseSeat(tx, other.id, seat.id, cohort.id), /找不到/);
      assert.equal(await voucherRedemptionEnabled(course.id,tx),true);
      await setVoucherRedemption(tx,course.id,false);
      assert.equal(await voucherRedemptionEnabled(course.id,tx),false);
      await assert.rejects(redeemCourseSeat(tx,user.id,seat.id,cohort.id),/暫停選課券兌換/);
      const [unused]=await tx.select().from(s.courseSeatEntitlementsTable).where(eq(s.courseSeatEntitlementsTable.id,seat.id));
      assert.equal(unused.registrationId,null);
      assert.equal(unused.revokedAt,null);
      await setVoucherRedemption(tx,course.id,true);
      assert.equal(await voucherRedemptionEnabled(course.id,tx),true);
      const expired = await issueCourseVoucher(tx, admin.id, {...input,requestKey:crypto.randomUUID()});
      await tx.update(s.courseSeatEntitlementsTable).set({expiresAt:new Date("2000-01-01")}).where(eq(s.courseSeatEntitlementsTable.id, expired.id));
      await assert.rejects(redeemCourseSeat(tx, user.id, expired.id, cohort.id), /已到期/);
      const live = await issueCourseVoucher(tx, admin.id, {...input,deliveryMode:"live",requestKey:crypto.randomUUID()});
      await assert.rejects(redeemCourseSeat(tx, user.id, live.id, cohort.id), /授課方式/);
      const redeemed = await redeemCourseSeat(tx, user.id, seat.id, cohort.id);
      assert.deepEqual(await redeemCourseSeat(tx, user.id, seat.id, cohort.id), redeemed);
      const [registration] = await tx.select().from(s.cohortRegistrationsTable).where(eq(s.cohortRegistrationsTable.id,redeemed.registrationId));
      assert.equal(registration.gateway, "admin");
      assert.equal(registration.amountTwd, 0);
      await assert.rejects(revokeCourseVoucher(tx,admin.id,seat.id,"不能收回已使用券"),/已兌換/);
      const revokeSeat = await issueCourseVoucher(tx,admin.id,{...input,deliveryMode:"any",requestKey:crypto.randomUUID()});
      await assert.rejects(revokeCourseVoucher(tx,user.id,revokeSeat.id,"無權限"),/管理員/);
      await assert.rejects(revokeCourseVoucher(tx,admin.id,revokeSeat.id," "),/原因/);
      const revoked = await revokeCourseVoucher(tx,admin.id,revokeSeat.id,"管理員誤發");
      assert.equal(voucherStatus(revoked),"revoked");
      assert.equal(revoked.revokeReason,"管理員誤發");
      assert.equal(revoked.revokedByActorId,admin.id);
      assert.equal((await revokeCourseVoucher(tx,admin.id,revokeSeat.id,"重試")).revokeReason,"管理員誤發");
      await assert.rejects(redeemCourseSeat(tx,user.id,revokeSeat.id,cohort.id),/已收回/);
      const otherSeat = await issueCourseVoucher(tx, admin.id, {...input,userEmail:other.email,requestKey:crypto.randomUUID()});
      await assert.rejects(redeemCourseSeat(tx, other.id, otherSeat.id, cohort.id), /額滿/);
      assert.equal((await tx.select().from(s.courseEnrollmentsTable).where(eq(s.courseEnrollmentsTable.userId,user.id))).length, 0);
      // Universal vouchers remain course-bound and single-use, for either delivery.
      const [differentCourse] = await tx.insert(s.coursesTable).values({slug:`${key}-other`,title:"Other course"}).returning();
      for (const mode of ["physical", "live"] as const) {
        const [target] = await tx.insert(s.physicalCohortsTable).values({
          courseId: course.id, name: `Universal ${mode}`, location: mode, deliveryMode: mode,
          capacity: 1, newStudentPriceTwd: 12800, alumniPriceTwd: 8000,
          signupDeadline: new Date("2098-01-01"), status: "open",
          sessions: [{startsAt:`2098-03-${mode === "physical" ? "01" : "02"}T01:30:00Z`,endsAt:`2098-03-${mode === "physical" ? "01" : "02"}T08:30:00Z`}],
        }).returning();
        const universalInput = {...input, deliveryMode:"any" as const,requestKey:crypto.randomUUID()};
        const universal = await issueCourseVoucher(tx, admin.id, universalInput);
        assert.equal((await issueCourseVoucher(tx, admin.id, universalInput)).id, universal.id);
        assert.equal(universal.deliveryMode,"any");
        assert.equal(universal.expiresAt!.toISOString(),nextAccessYear(universal.createdAt).toISOString());
        await tx.update(s.physicalCohortsTable).set({courseId:differentCourse.id}).where(eq(s.physicalCohortsTable.id,target.id));
        await assert.rejects(redeemCourseSeat(tx,user.id,universal.id,target.id),/課程與授課方式/);
        await tx.update(s.physicalCohortsTable).set({courseId:course.id}).where(eq(s.physicalCohortsTable.id,target.id));
        const result = await redeemCourseSeat(tx,user.id,universal.id,target.id);
        assert.deepEqual(await redeemCourseSeat(tx,user.id,universal.id,target.id),result);
        await assert.rejects(redeemCourseSeat(tx,user.id,universal.id,cohort.id),/已選過梯次/);
        const [booked] = await tx.select().from(s.cohortRegistrationsTable).where(eq(s.cohortRegistrationsTable.id,result.registrationId));
        assert.equal(booked.snapshot.deliveryMode,mode);
        assert.equal(booked.amountTwd,0);
        const full = await issueCourseVoucher(tx,admin.id,{...universalInput,userEmail:other.email,requestKey:crypto.randomUUID()});
        await assert.rejects(redeemCourseSeat(tx,other.id,full.id,target.id),/額滿/);
        await tx.update(s.courseSeatEntitlementsTable).set({expiresAt:new Date("2000-01-01")}).where(eq(s.courseSeatEntitlementsTable.id,full.id));
        await assert.rejects(redeemCourseSeat(tx,other.id,full.id,target.id),/已到期/);
      }
      throw rollback;
    });
  } catch (error) { if (error !== rollback) throw error; }
});
