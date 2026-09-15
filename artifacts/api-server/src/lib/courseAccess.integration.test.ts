import assert from "node:assert/strict";
import test from "node:test";

test("course scoped grants are isolated, additive, replay-safe, and legacy-dominant", async (t) => {
  // The suite is intentionally transactional and never commits fixtures. It
  // runs only against an already-migrated development/test database.
  if (!process.env.DATABASE_URL) {
    t.skip("DATABASE_URL is required for transactional integration coverage");
    return;
  }
  const [{ db }, schema, access] = await Promise.all([
    import("@workspace/db"),
    import("@workspace/db/schema"),
    import("./courseAccess"),
  ]);
  const { and, eq, sql } = await import("drizzle-orm");

  const rollback = Symbol("rollback fixtures");
  const suffix = `course-access-test-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`;
  try {
    await db.transaction(async (tx) => {
      // Install only the additive objects inside this transaction. PostgreSQL
      // DDL is transactional, so a database without startup migration still
      // receives no persistent schema or data change from this test.
      await tx.execute(sql.raw(`
        ALTER TABLE course_enrollments ADD COLUMN IF NOT EXISTS access_mode text NOT NULL DEFAULT 'legacy';
        CREATE TABLE IF NOT EXISTS course_access_levels (
          id serial PRIMARY KEY, course_id integer NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
          code text NOT NULL, title text NOT NULL, description text, lesson_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
          is_active boolean NOT NULL DEFAULT true, archived_at timestamp, created_at timestamp NOT NULL DEFAULT now(), updated_at timestamp NOT NULL DEFAULT now());
        CREATE UNIQUE INDEX IF NOT EXISTS course_access_levels_course_code_uniq ON course_access_levels(course_id, code);
        CREATE TABLE IF NOT EXISTS product_plan_course_access_levels (
          id serial PRIMARY KEY, product_plan_id integer NOT NULL REFERENCES product_plans(id) ON DELETE CASCADE,
          course_id integer NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
          access_level_id integer NOT NULL REFERENCES course_access_levels(id) ON DELETE RESTRICT,
          created_at timestamp NOT NULL DEFAULT now(), updated_at timestamp NOT NULL DEFAULT now());
        CREATE UNIQUE INDEX IF NOT EXISTS product_plan_course_access_levels_plan_course_uniq ON product_plan_course_access_levels(product_plan_id, course_id);
        CREATE TABLE IF NOT EXISTS course_access_entitlements (
          id serial PRIMARY KEY, user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          course_id integer NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
          access_level_id integer REFERENCES course_access_levels(id) ON DELETE SET NULL,
          level_code text NOT NULL, level_title text NOT NULL, lesson_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
          plan_code text NOT NULL, source_key text NOT NULL, created_at timestamp NOT NULL DEFAULT now());
        CREATE UNIQUE INDEX IF NOT EXISTS course_access_entitlements_replay_uniq ON course_access_entitlements(user_id, course_id, source_key);
      `));
      const [user] = await tx.insert(schema.usersTable).values({
        name: "Scoped fixture", email: `${suffix}@example.invalid`, passwordHash: "not-a-real-password",
        role: "student", credits: 0, courseTier: "none",
      }).returning();
      const [legacyUser] = await tx.insert(schema.usersTable).values({
        name: "Legacy fixture", email: `legacy-${suffix}@example.invalid`, passwordHash: "not-a-real-password",
        role: "student", credits: 0, courseTier: "starter",
      }).returning();
      const [product] = await tx.insert(schema.productsTable).values({
        slug: `${suffix}-product`, title: "Fixture product", deadline: new Date("2099-01-01"),
        originalPrice: 1, currency: "TWD",
      }).returning();
      const [course] = await tx.insert(schema.coursesTable).values({ slug: `${suffix}-a`, title: "Fixture A" }).returning();
      const [otherCourse] = await tx.insert(schema.coursesTable).values({ slug: `${suffix}-b`, title: "Fixture B" }).returning();
      const lessons = await tx.insert(schema.lessonsTable).values([
        { courseId: course.id, slug: `${suffix}-one`, lessonNumber: 1, title: "One", summary: "", duration: "", tierRequired: "full" },
        { courseId: course.id, slug: `${suffix}-two`, lessonNumber: 2, title: "Two", summary: "", duration: "", tierRequired: "full" },
        { courseId: course.id, slug: `${suffix}-three`, lessonNumber: 3, title: "Three", summary: "", duration: "", tierRequired: "full" },
      ]).returning();
      const [starterLevel] = await tx.insert(schema.courseAccessLevelsTable).values({
        courseId: course.id, code: `${suffix}-starter`, title: "Selected", lessonIds: [lessons[0].id, lessons[2].id],
      }).returning();
      const [upgradeLevel] = await tx.insert(schema.courseAccessLevelsTable).values({
        courseId: course.id, code: `${suffix}-upgrade`, title: "Upgrade", lessonIds: [lessons[1].id],
      }).returning();
      const [plan] = await tx.insert(schema.productPlansTable).values({
        productId: product.id, code: `${suffix}-plan`, title: "Scoped", price: 1, grantsCourseCodes: [course.slug],
      }).returning();
      const [upgradePlan] = await tx.insert(schema.productPlansTable).values({
        productId: product.id, code: `${suffix}-upgrade-plan`, title: "Upgrade", price: 1, grantsCourseCodes: [course.slug],
      }).returning();
      await tx.insert(schema.productPlanCourseAccessLevelsTable).values([
        { productPlanId: plan.id, courseId: course.id, accessLevelId: starterLevel.id },
        { productPlanId: upgradePlan.id, courseId: course.id, accessLevelId: upgradeLevel.id },
      ]);

      await access.grantCoursesByPlanCode(user.id, plan.code, `test:${suffix}:one`, undefined, tx);
      const first = await access.getUserCourseAccess(user.id, course.id, tx);
      assert.equal(first.mode, "scoped");
      assert.equal(first.lessonIds?.has(lessons[0].id), true, "new scoped none-tier user gets included lesson");
      assert.equal(first.lessonIds?.has(lessons[1].id), false, "global/full tier is not inherited by scoped enrollment");
      assert.equal((await tx.select({ tier: schema.usersTable.courseTier }).from(schema.usersTable)
        .where(eq(schema.usersTable.id, user.id)))[0].tier, "none");
      await tx.update(schema.usersTable).set({ courseTier: "full" }).where(eq(schema.usersTable.id, user.id));
      const globalFullStillScoped = await access.getUserCourseAccess(user.id, course.id, tx);
      assert.equal(globalFullStillScoped.lessonIds?.has(lessons[1].id), false, "scoped enrollment remains restricted even if legacy global tier is full");
      assert.equal((await access.getUserCourseAccess(user.id, otherCourse.id, tx)).enrolled, false, "course isolation");

      await access.grantCoursesByPlanCode(user.id, plan.code, `test:${suffix}:one`, undefined, tx);
      const replayRows = await tx.select().from(schema.courseAccessEntitlementsTable)
        .where(eq(schema.courseAccessEntitlementsTable.userId, user.id));
      assert.equal(replayRows.length, 1, "same source replay has one immutable snapshot");

      await access.grantCoursesByPlanCode(user.id, upgradePlan.code, `test:${suffix}:two`, undefined, tx);
      const union = await access.getUserCourseAccess(user.id, course.id, tx);
      assert.deepEqual(Array.from(union.lessonIds ?? []).sort((a, b) => a - b), lessons.map((lesson) => lesson.id).sort((a, b) => a - b), "upgrade unions without downgrade");
      assert.equal(union.accessLevel?.code, starterLevel.code, "access-level metadata deterministically selects largest snapshot");
      assert.equal(await access.assertScopedPlanConfiguration(plan.code, tx), true, "mapped plan must cover every granted course");
      await tx.update(schema.productPlansTable).set({ grantsCourseCodes: [course.slug, `${course.slug}-missing`] })
        .where(eq(schema.productPlansTable.id, plan.id));
      await assert.rejects(() => access.assertScopedPlanConfiguration(plan.code, tx), /無效|scoped configuration/i,
        "an extra unmapped grant invalidates a scoped plan before checkout");
      await tx.update(schema.productPlansTable).set({ grantsCourseCodes: [course.slug] })
        .where(eq(schema.productPlansTable.id, plan.id));
      await tx.update(schema.courseAccessLevelsTable).set({ isActive: false, archivedAt: new Date() })
        .where(eq(schema.courseAccessLevelsTable.id, starterLevel.id));
      await assert.rejects(() => access.assertScopedPlanConfiguration(plan.code, tx), /無效|scoped configuration/i,
        "an archived mapped level rejects a fresh checkout before charge");
      assert.equal(await access.grantCoursesByPlanCode(user.id, plan.code, `test:${suffix}:one`, undefined, tx), true,
        "a replay after archive is idempotent against the immutable prior snapshot");
      await tx.update(schema.courseAccessLevelsTable).set({ isActive: true, archivedAt: null })
        .where(eq(schema.courseAccessLevelsTable.id, starterLevel.id));

      await access.grantCourse({ userId: user.id, courseSlug: course.slug, source: `admin:${suffix}`, tier: "full" }, tx);
      const [promoted] = await tx.select({ mode: schema.courseEnrollmentsTable.accessMode, tier: schema.courseEnrollmentsTable.tier })
        .from(schema.courseEnrollmentsTable).where(and(
          eq(schema.courseEnrollmentsTable.userId, user.id),
          eq(schema.courseEnrollmentsTable.courseId, course.id),
        ));
      assert.deepEqual(promoted, { mode: "legacy", tier: "full" }, "later legacy grant dominates scoped enrollment");

      await access.grantCourse({ userId: legacyUser.id, courseSlug: course.slug, source: `admin:${suffix}`, tier: "starter" }, tx);
      await access.grantCoursesByPlanCode(legacyUser.id, plan.code, `test:${suffix}:legacy-scoped`, undefined, tx);
      const legacyWithScopedUpgrade = await access.getUserCourseAccess(legacyUser.id, course.id, tx);
      assert.equal(legacyWithScopedUpgrade.mode, "legacy", "legacy enrollment remains legacy");
      assert.equal(access.isLessonAllowedByCourseAccess(legacyWithScopedUpgrade, lessons[2].id, "full"), true,
        "legacy starter unions a scoped full-required purchased unit");
      assert.equal((await tx.select({ tier: schema.usersTable.courseTier }).from(schema.usersTable)
        .where(eq(schema.usersTable.id, legacyUser.id)))[0].tier, "starter", "legacy identity tier is unchanged by enrollment grant");

      const [badPlan] = await tx.insert(schema.productPlansTable).values({
        productId: product.id, code: `${suffix}-bad`, title: "Invalid", price: 1, grantsCourseCodes: [],
      }).returning();
      await tx.insert(schema.productPlanCourseAccessLevelsTable).values({
        productPlanId: badPlan.id, courseId: otherCourse.id, accessLevelId: starterLevel.id,
      });
      await assert.rejects(
        access.grantCoursesByPlanCode(user.id, badPlan.code, `test:${suffix}:bad`, undefined, tx),
        /invalid scoped configuration/,
      );
      const invalidGrantRows = await tx.select().from(schema.courseAccessEntitlementsTable).where(and(
        eq(schema.courseAccessEntitlementsTable.userId, user.id),
        eq(schema.courseAccessEntitlementsTable.courseId, otherCourse.id),
      ));
      assert.equal(invalidGrantRows.length, 0, "invalid mapped plan writes no partial entitlement");
      throw rollback;
    });
  } catch (err) {
    if (err !== rollback) throw err;
  }
});