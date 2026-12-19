import assert from "node:assert/strict";
import test, { after } from "node:test";
import crypto from "node:crypto";
import { inArray, sql } from "drizzle-orm";
import { paidCourseBuyer } from "./coursePaidBuyers";
import { getCourseStudentRoster } from "./courseStudentRoster";
import { courseStudentTag, syncCourseStudentTags } from "./courseStudentTags";

after(async () => { const { pool } = await import("@workspace/db"); await pool.end(); });

test("only people who paid (or companions on a paid order) count as a course's students (rollback)", async () => {
  assert.notEqual(process.env.NODE_ENV, "production");
  assert.notEqual(process.env.REPLIT_DEPLOYMENT, "1");
  const [{ db }, s] = await Promise.all([import("@workspace/db"), import("@workspace/db/schema")]);
  const rollback = Symbol("rollback");
  const tag = crypto.randomUUID();
  try {
    await db.transaction(async tx => {
      const [course, other] = await tx.insert(s.coursesTable).values([
        { slug: `paid-${tag}`, title: `付款測試課 ${tag}` }, { slug: `paid-other-${tag}`, title: `另一門課 ${tag}` },
      ]).returning();
      const names = ["purchase", "adminGrant", "refunded", "orderBuyer", "companion", "revokedCompanion", "paidSeat",
        "adminSeat", "unpaidSeat", "planPurchase", "legacyName", "otherCourse", "giftOnly", "refundedOrder", "zeroAmount"] as const;
      const rows = await tx.insert(s.usersTable).values(names.map(n => ({
        name: n, email: `${n}-${tag}@Example.invalid`, passwordHash: "fixture-not-real",
      }))).returning();
      const u = Object.fromEntries(names.map((n, i) => [n, rows[i]])) as Record<(typeof names)[number], (typeof rows)[number]>;
      const end = new Date(Date.now() + 86400_000);

      // Access rows alone prove nothing about payment.
      await tx.insert(s.courseEnrollmentsTable).values([
        { courseId: course.id, userId: u.adminGrant.id, source: "admin_single_grant", grantSource: "admin_manual" },
        { courseId: course.id, userId: u.giftOnly.id, source: "free_upsell:1:x", grantSource: "free_upsell" },
        { courseId: course.id, userId: u.refunded.id, source: "stripe:cs_x", grantSource: "stripe" },
      ]);
      await tx.insert(s.timedCourseAccessTable).values({
        id: crypto.randomUUID(), courseId: course.id, userId: u.giftOnly.id, kind: "monthly_live",
        sourceKey: "student-monthly-gift-v1", planCode: "student-monthly-gift", startsAt: new Date(), expiresAt: end,
      });

      const [product] = await tx.insert(s.productsTable).values({
        slug: `paid-product-${tag}`, title: "Fixture", deadline: end, originalPrice: 1,
      }).returning();
      await tx.insert(s.productPlansTable).values({
        productId: product.id, code: `paid-plan-${tag}`, title: "Fixture plan", price: 1, grantsCourseCodes: [course.slug],
      });
      const purchase = (userId: number, extra: Record<string, unknown>) =>
        ({ userId, productName: "Fixture", amount: 100, status: "completed" as const, ...extra });
      await tx.insert(s.purchasesTable).values([
        purchase(u.purchase.id, { planCode: course.slug }),
        purchase(u.refunded.id, { planCode: course.slug, status: "refunded" }),
        purchase(u.planPurchase.id, { planCode: `paid-plan-${tag}` }),
        purchase(u.legacyName.id, { planCode: null, productName: "AI創業家 完整課程" }),
        purchase(u.otherCourse.id, { planCode: other.slug }),
        purchase(u.zeroAmount.id, { planCode: course.slug, amount: 0 }),
      ]);

      const grant = { mode: "legacy", planCode: "fixture", courseSlugs: [course.slug] };
      const order = async (userId: number, status: "paid" | "refunded", suffix: string) => (await tx.insert(s.ordersTable).values({
        userId, orderNumber: `paid-${suffix}-${tag}`, productName: "Fixture", amount: 1, status,
      }).returning())[0];
      const bundle = (userId: number, orderId: number, suffix: string, checkoutData: Record<string, unknown>) => tx.insert(s.courseBundlesTable).values({
        id: crypto.randomUUID(), userId, orderId, gateway: "newebpay", reference: `paid-${suffix}-${tag}`, amountTwd: 100,
        items: [{ courseSlug: course.slug, planCode: "fixture", grant, partySize: 3, companions: [{ name: "c", email: "c@example.invalid" }] }] as never,
        requestKey: `${suffix}-${tag}`, status: "confirmed", paymentStatus: "paid", name: "x", email: "x@example.invalid", expiresAt: end, checkoutData,
      });
      const line = (orderId: number) => tx.insert(s.orderLinesTable).values({
        orderId, lineType: "course_plan", titleSnapshot: "Fixture", unitAmount: 100, currency: "TWD", courseGrantSnapshot: grant,
      });

      const paidOrder = await order(u.orderBuyer.id, "paid", "a");
      await line(paidOrder.id);
      await bundle(u.orderBuyer.id, paidOrder.id, "a", { partyMembers: [{ userId: u.companion.id, email: u.companion.email }] });
      // A party the admin took back: the buyer still paid, the companion no longer counts.
      const revoked = await order(u.purchase.id, "paid", "b");
      await bundle(u.purchase.id, revoked.id, "b", { partyMembers: [{ userId: u.revokedCompanion.id }], partyRevokedAt: new Date().toISOString() });
      // Refunds are marked on the order only; the bundle keeps saying paid.
      const refundedOrder = await order(u.refundedOrder.id, "refunded", "c");
      await line(refundedOrder.id);
      await bundle(u.refundedOrder.id, refundedOrder.id, "c", {});

      const [cohort] = await tx.insert(s.physicalCohortsTable).values({
        courseId: course.id, name: "Paid cohort", location: "Zoom", deliveryMode: "live", capacity: 20, status: "open",
        signupDeadline: end, sessions: [{ startsAt: end.toISOString(), endsAt: new Date(end.getTime() + 3600_000).toISOString() }],
      }).returning();
      const seat = (userId: number, extra: Record<string, unknown>) => ({
        id: crypto.randomUUID(), cohortId: cohort.id, userId, mode: "standalone" as const, gateway: "stripe" as const,
        reference: `paid-seat-${userId}-${tag}`, amountTwd: 100, expiresAt: end, name: "x", email: "x@example.invalid",
        snapshot: {
          courseId: course.id, courseSlug: course.slug, courseTitle: course.title, cohortName: cohort.name, location: "Zoom",
          sessions: [], deliveryMode: "live" as const, timezone: "Asia/Taipei", priceTwd: 100, signupDeadline: end.toISOString(), version: 1,
        },
        ...extra,
      });
      await tx.insert(s.cohortRegistrationsTable).values([
        seat(u.paidSeat.id, { status: "confirmed", paymentStatus: "paid" }),
        seat(u.adminSeat.id, { status: "confirmed", paymentStatus: "paid", gateway: "admin", amountTwd: 0 }),
        seat(u.unpaidSeat.id, { status: "held", paymentStatus: "pending" }),
      ] as never);

      const buyers = async (courseId: number, slug: string) => new Set((await tx.select({ name: s.usersTable.name }).from(s.usersTable)
        .where(sql`${inArray(s.usersTable.id, rows.map(r => r.id))} AND ${paidCourseBuyer(sql`${s.usersTable.id}`, courseId, slug)}`)).map(r => r.name));
      const expected = ["purchase", "orderBuyer", "companion", "paidSeat", "planPurchase"];
      assert.deepEqual([...await buyers(course.id, course.slug)].sort(), [...expected].sort());
      assert.deepEqual([...await buyers(other.id, other.slug)], ["otherCourse"]);
      // Old orders have no plan code; the product name is all that says which course it was.
      assert.ok((await buyers(course.id, "vibecoding")).has("legacyName"));
      assert.equal((await buyers(course.id, course.slug)).has("legacyName"), false);

      const roster = await getCourseStudentRoster(tx, course.id, "", 1);
      assert.equal(roster.total, expected.length);
      assert.deepEqual(roster.students.map(p => p.name).sort(), [...expected].sort());
      assert.equal((await getCourseStudentRoster(tx, 2147483000, "", 1)).total, 0, "unknown course lists nobody");

      // Newsletter tags follow the same rule, add and remove, and never resubscribe anyone.
      const courseTag = courseStudentTag(course.title), staleTag = `學員：已改名的課 ${tag}`;
      const emailOf = (n: (typeof names)[number]) => u[n].email.toLowerCase();
      await tx.insert(s.newsletterSubscribersTable).values([
        { email: emailOf("purchase"), tags: ["說明會"], status: "unsubscribed" },
        { email: emailOf("adminGrant"), tags: ["學員", courseTag, staleTag] },
      ]);
      const first = await syncCourseStudentTags(tx);
      const mine = first.courses.find(c => c.courseId === course.id)!;
      assert.deepEqual({ tag: mine.tag, students: mine.students, created: mine.created, tagged: mine.tagged, untagged: mine.untagged },
        { tag: courseTag, students: 5, created: 4, tagged: 1, untagged: 1 });
      const subs = await tx.select().from(s.newsletterSubscribersTable)
        .where(inArray(s.newsletterSubscribersTable.email, names.map(emailOf)));
      const byEmail = new Map(subs.map(x => [x.email, x]));
      assert.deepEqual(byEmail.get(emailOf("purchase"))!.tags, ["說明會", courseTag]);
      assert.equal(byEmail.get(emailOf("purchase"))!.status, "unsubscribed");
      assert.deepEqual(byEmail.get(emailOf("adminGrant"))!.tags, ["學員"], "tag taken back, renamed-course tag cleaned, other tags kept");
      assert.deepEqual(byEmail.get(emailOf("companion"))!.tags, [courseTag]);
      assert.equal(byEmail.get(emailOf("companion"))!.userId, u.companion.id);
      assert.deepEqual(byEmail.get(emailOf("otherCourse"))!.tags, [courseStudentTag(other.title)]);
      assert.equal(byEmail.has(emailOf("giftOnly")), false);
      const again = (await syncCourseStudentTags(tx)).courses.find(c => c.courseId === course.id)!;
      assert.deepEqual([again.students, again.created, again.tagged, again.untagged], [5, 0, 0, 0], "a rerun changes nothing");
      throw rollback;
    });
  } catch (error) { if (error !== rollback) throw error; }
});
