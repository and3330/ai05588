import assert from "node:assert/strict";
import test from "node:test";

test("service commerce snapshots and agreement fixtures are transactional", async (t) => {
  if (!process.env.DATABASE_URL) { t.skip("DATABASE_URL is required"); return; }
  const [{ db }, schema, access, policy, drizzle, webhook] = await Promise.all([
    import("@workspace/db"), import("@workspace/db/schema"), import("./courseAccess"),
    import("./serviceCommercePolicy"), import("drizzle-orm"), import("../webhookHandler"),
  ]);
  const { and, eq } = drizzle;
  const rollback = Symbol("rollback service commerce fixtures");
  const suffix = `service-commerce-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`;
  try {
    await db.transaction(async (tx) => {
      const [user] = await tx.insert(schema.usersTable).values({
        name: "Commerce fixture", email: `${suffix}@example.invalid`, passwordHash: "not-a-password",
        role: "student", credits: 0, courseTier: "none",
      }).returning();
      const [product] = await tx.insert(schema.productsTable).values({
        slug: `${suffix}-course`, title: "Commerce product", deadline: new Date("2099-01-01"), originalPrice: 100, currency: "TWD",
      }).returning();
      const [course] = await tx.insert(schema.coursesTable).values({ slug: product.slug, title: "Commerce course" }).returning();
      const lessons = await tx.insert(schema.lessonsTable).values([
        { courseId: course.id, slug: `${suffix}-one`, lessonNumber: 1, title: "One", summary: "", duration: "", tierRequired: "full" },
        { courseId: course.id, slug: `${suffix}-two`, lessonNumber: 2, title: "Two", summary: "", duration: "", tierRequired: "full" },
      ]).returning();
      const [level] = await tx.insert(schema.courseAccessLevelsTable).values({
        courseId: course.id, code: `${suffix}-level`, title: "Original scoped", lessonIds: [lessons[0].id],
      }).returning();
      const [plan] = await tx.insert(schema.productPlansTable).values({
        productId: product.id, code: `${suffix}-plan`, title: "Course plan", price: 100, grantsCourseCodes: [course.slug],
      }).returning();
      await tx.insert(schema.productPlanCourseAccessLevelsTable).values({ productPlanId: plan.id, courseId: course.id, accessLevelId: level.id });
      const [service] = await tx.insert(schema.servicesTable).values({
        slug: `${suffix}-service`, name: "Fulfilment service", price: 2500, currency: "TWD",
      }).returning();
      await tx.insert(schema.productPlanServicesTable).values({ productPlanId: plan.id, serviceId: service.id });

      const snapshot: import("./courseAccess").CourseGrantSnapshot = {
        version: 1, mode: "scoped", planCode: plan.code,
        courses: [{ courseId: course.id, courseSlug: course.slug, accessLevelId: level.id, levelCode: level.code, levelTitle: level.title, lessonIds: [lessons[0].id] }],
      };
      const [order] = await tx.insert(schema.ordersTable).values({
        userId: user.id, orderNumber: `${suffix}-order`, productName: "Snapshot basket", amount: 0,
        amountMinor: 12500, currency: "TWD", orderKind: "course_with_addons", status: "pending",
        paymentGateway: "stripe", stripeCheckoutSessionId: `cs_${suffix}`,
      }).returning();
      const [courseLine] = await tx.insert(schema.orderLinesTable).values({
        orderId: order.id, lineType: "course_plan", productPlanId: plan.id, titleSnapshot: plan.title,
        unitAmount: 10000, currency: "TWD", quantity: 1, courseGrantSnapshot: snapshot,
      }).returning();
      const [serviceLine] = await tx.insert(schema.orderLinesTable).values({
        orderId: order.id, lineType: "service", serviceId: service.id, titleSnapshot: service.name,
        unitAmount: 2500, currency: "TWD", quantity: 1,
      }).returning();
      const [agreement] = await tx.insert(schema.purchaseAgreementsTable).values({
        userId: user.id, orderId: order.id, stripeCheckoutSessionId: `cs_${suffix}`, contractVersion: "v1.2",
      }).returning();
      assert.equal(agreement.orderId, order.id, "authenticated course basket agreement is linked to its order");
      assert.equal(agreement.stripeCheckoutSessionId, order.stripeCheckoutSessionId, "agreement is bound to the same Checkout session");

      assert.equal(policy.matchesPaidServiceOrder({
        orderKind: order.orderKind, orderUserId: user.id, orderCurrency: order.currency, orderAmount: order.amountMinor!,
        orderSessionId: order.stripeCheckoutSessionId, metadataUserId: user.id, sessionId: `cs_${suffix}`,
        sessionCurrency: "TWD", sessionAmount: 12500,
        lines: [
          { lineType: "course_plan", amount: courseLine.unitAmount, currency: courseLine.currency, quantity: 1 },
          { lineType: "service", amount: serviceLine.unitAmount, currency: serviceLine.currency, quantity: 1 },
        ],
      }), true);
      assert.equal(policy.matchesPaidServiceOrder({
        orderKind: order.orderKind, orderUserId: user.id, orderCurrency: order.currency, orderAmount: order.amountMinor!,
        orderSessionId: order.stripeCheckoutSessionId, metadataUserId: user.id, sessionId: `cs_${suffix}`,
        sessionCurrency: "USD", sessionAmount: 12500, lines: [{ lineType: "service", amount: 1, currency: "TWD", quantity: 1 }],
      }), false, "wrong amount/currency never fulfils");
      assert.equal((await tx.select().from(schema.servicePurchasesTable).where(eq(schema.servicePurchasesTable.orderId, order.id))).length, 0,
        "no paid service is created before verified fulfillment");

       // A missing immutable course target must abort the whole savepoint,
       // including a service-purchase insert and the pending->paid transition.
       const [missingTargetOrder] = await tx.insert(schema.ordersTable).values({
         userId: user.id, orderNumber: `${suffix}-missing-target`, productName: "Broken snapshot", amount: 0,
         amountMinor: 12000, currency: "TWD", orderKind: "course_with_addons", status: "pending",
         paymentGateway: "stripe", stripeCheckoutSessionId: `cs_${suffix}_missing`,
       }).returning();
       await tx.insert(schema.orderLinesTable).values([
         {
           orderId: missingTargetOrder.id, lineType: "course_plan", productPlanId: plan.id, titleSnapshot: "Missing course",
           unitAmount: 10000, currency: "TWD", quantity: 1,
           courseGrantSnapshot: { version: 1, mode: "legacy", planCode: plan.code, courseSlugs: [`${suffix}-deleted-course`] },
         },
         {
           orderId: missingTargetOrder.id, lineType: "service", serviceId: service.id, titleSnapshot: service.name,
           unitAmount: 2000, currency: "TWD", quantity: 1,
         },
       ]);
       const missingTargetSession = {
         id: `cs_${suffix}_missing`, payment_status: "paid", amount_total: 12000, currency: "twd",
         metadata: { type: "service_order", orderId: String(missingTargetOrder.id), userId: String(user.id) },
       };
       await assert.rejects(
         tx.transaction(async (failureTx) => webhook.handleServiceOrderCompleted(missingTargetSession as any, failureTx)),
         /snapshot target is missing/,
       );
       assert.equal((await tx.select({ status: schema.ordersTable.status }).from(schema.ordersTable)
         .where(eq(schema.ordersTable.id, missingTargetOrder.id)))[0].status, "pending",
       "a failed course target cannot leave the order paid");
       assert.equal((await tx.select().from(schema.servicePurchasesTable)
         .where(eq(schema.servicePurchasesTable.orderId, missingTargetOrder.id))).length, 0,
       "a failed course target rolls back every service line");

       // A pending order must create every service-purchase line or none.
       // A pre-existing line is data corruption, not a legitimate webhook
       // replay, because the conditional pending->paid update is the replay guard.
       const [conflictedOrder] = await tx.insert(schema.ordersTable).values({
         userId: user.id, orderNumber: `${suffix}-line-conflict`, productName: "Two services", amount: 0,
         amountMinor: 5000, currency: "TWD", orderKind: "service", status: "pending",
         paymentGateway: "stripe", stripeCheckoutSessionId: `cs_${suffix}_conflict`,
       }).returning();
       const conflictedLines = await tx.insert(schema.orderLinesTable).values([
         { orderId: conflictedOrder.id, lineType: "service", serviceId: service.id, titleSnapshot: service.name, unitAmount: 2500, currency: "TWD", quantity: 1 },
         { orderId: conflictedOrder.id, lineType: "service", serviceId: service.id, titleSnapshot: "Second service line", unitAmount: 2500, currency: "TWD", quantity: 1 },
       ]).returning();
       await tx.insert(schema.servicePurchasesTable).values({
         orderId: conflictedOrder.id, orderLineId: conflictedLines[0].id, userId: user.id,
         serviceId: service.id, serviceNameSnapshot: service.name, status: "paid",
       });
       const conflictedSession = {
         id: `cs_${suffix}_conflict`, payment_status: "paid", amount_total: 5000, currency: "twd",
         metadata: { type: "service_order", orderId: String(conflictedOrder.id), userId: String(user.id) },
       };
       await assert.rejects(
         tx.transaction(async (failureTx) => webhook.handleServiceOrderCompleted(conflictedSession as any, failureTx)),
         (error: any) => error?.cause?.code === "23505",
       );
       assert.equal((await tx.select({ status: schema.ordersTable.status }).from(schema.ordersTable)
         .where(eq(schema.ordersTable.id, conflictedOrder.id)))[0].status, "pending",
       "a line conflict cannot mark a partial service order paid");
       assert.equal((await tx.select().from(schema.servicePurchasesTable)
         .where(eq(schema.servicePurchasesTable.orderId, conflictedOrder.id))).length, 1,
       "a line conflict cannot create only the remaining service purchases");

      // Simulate admin edits after Checkout opened. The old snapshot must win.
      await tx.update(schema.courseAccessLevelsTable).set({ lessonIds: [lessons[1].id], isActive: false, archivedAt: new Date() })
        .where(eq(schema.courseAccessLevelsTable.id, level.id));
      await tx.update(schema.servicesTable).set({ price: 999999, isActive: false }).where(eq(schema.servicesTable.id, service.id));
      const paidSession = {
        id: `cs_${suffix}`, payment_status: "paid", amount_total: 12500, currency: "twd",
        metadata: { type: "service_order", orderId: String(order.id), userId: String(user.id) },
      };
      await assert.rejects(
        webhook.handleServiceOrderCompleted({ ...paidSession, amount_total: 1 } as any, tx),
        /snapshot mismatch/,
        "wrong amount cannot transition a pending order",
      );
      assert.equal((await tx.select({ status: schema.ordersTable.status }).from(schema.ordersTable).where(eq(schema.ordersTable.id, order.id)))[0].status, "pending");
      await webhook.handleServiceOrderCompleted(paidSession as any, tx);
      await webhook.handleServiceOrderCompleted(paidSession as any, tx);
      const entitlements = await tx.select().from(schema.courseAccessEntitlementsTable).where(and(
        eq(schema.courseAccessEntitlementsTable.userId, user.id), eq(schema.courseAccessEntitlementsTable.sourceKey, `stripe:cs_${suffix}`),
      ));
      assert.equal(entitlements.length, 1, "duplicate fulfilment is replay-safe");
      assert.deepEqual(entitlements[0].lessonIds, [lessons[0].id], "post-checkout archive/edit cannot change scoped lesson snapshot");
      assert.equal((await tx.select().from(schema.servicePurchasesTable).where(eq(schema.servicePurchasesTable.orderId, order.id))).length, 1,
        "verified payment creates exactly one service purchase");
       const [sameUser] = await tx.select({
         tier: schema.usersTable.courseTier, isActive: schema.usersTable.isActive, lifecycleStage: schema.usersTable.lifecycleStage,
       }).from(schema.usersTable).where(eq(schema.usersTable.id, user.id));
      assert.equal(sameUser.tier, "none", "service purchase does not grant a global tier");
       assert.equal(sameUser.isActive, true, "a course-bearing order activates the identity");
       assert.equal(sameUser.lifecycleStage, "paid", "a course-bearing order advances lifecycle state");

       const [serviceOnlyUser] = await tx.insert(schema.usersTable).values({
         name: "Standalone service fixture", email: `${suffix}-service-only@example.invalid`, passwordHash: "not-a-password",
         role: "student", credits: 0, courseTier: "none", isActive: false, lifecycleStage: "prospect",
       }).returning();
       const [serviceOnlyOrder] = await tx.insert(schema.ordersTable).values({
         userId: serviceOnlyUser.id, orderNumber: `${suffix}-service-only`, productName: service.name, amount: 0,
         amountMinor: 2500, currency: "TWD", orderKind: "service", status: "pending",
         paymentGateway: "stripe", stripeCheckoutSessionId: `cs_${suffix}_service_only`,
       }).returning();
       await tx.insert(schema.orderLinesTable).values({
         orderId: serviceOnlyOrder.id, lineType: "service", serviceId: service.id, titleSnapshot: service.name,
         unitAmount: 2500, currency: "TWD", quantity: 1,
       });
       await webhook.handleServiceOrderCompleted({
         id: `cs_${suffix}_service_only`, payment_status: "paid", amount_total: 2500, currency: "twd",
         metadata: { type: "service_order", orderId: String(serviceOnlyOrder.id), userId: String(serviceOnlyUser.id) },
       } as any, tx);
       const [serviceOnlyIdentity] = await tx.select({
         isActive: schema.usersTable.isActive, lifecycleStage: schema.usersTable.lifecycleStage,
       }).from(schema.usersTable).where(eq(schema.usersTable.id, serviceOnlyUser.id));
       assert.equal(serviceOnlyIdentity.isActive, false, "standalone service payment does not activate an identity");
       assert.equal(serviceOnlyIdentity.lifecycleStage, "prospect", "standalone service payment does not advance lifecycle");
      throw rollback;
    });
  } catch (error) {
    if (error !== rollback) throw error;
  }
});