import test, { after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import express from "express";
import { eq, inArray, sql } from "drizzle-orm";
import { db, pool } from "@workspace/db";
import * as s from "@workspace/db/schema";
import coursesRouter from "../routes/courses";
import cohortsRouter from "../routes/cohorts";
import vouchersRouter from "../routes/staffPackages";
import staffContentRouter from "../routes/staffContent";
import productsRouter from "../routes/products";
import adminRouter from "../routes/admin";
import { getBaseUrl } from "./base-url";
import { assertUnchangedCohortPricing, canManageCourseOperations } from "./courseOperationsAccess";

after(async () => { await pool.end(); });

test("only admin and sub_admin can operate courses", () => {
  for (const role of ["admin", "sub_admin"]) assert.equal(canManageCourseOperations(role), true);
  for (const role of ["student", "", null, undefined, "Admin"]) assert.equal(canManageCourseOperations(role), false);
});

test("sub_admin cannot change any price alias, course or delivery mode", () => {
  const current = { courseId: 42, deliveryMode: "physical", newStudentPriceTwd: 12800, alumniPriceTwd: 8800 };
  assert.doesNotThrow(() => assertUnchangedCohortPricing({ ...current, name: "新名稱", capacity: 30 }, current));
  assert.doesNotThrow(() => assertUnchangedCohortPricing({ status: "closed" }, current));
  for (const body of [{ priceTwd: 1 }, { newStudentPriceTwd: 1 }, { alumniPriceTwd: 1 }, { courseId: 43 },
    { deliveryMode: "live" }, { newStudentPriceTwd: 12800, priceTwd: 1 }, { priceTwd: "12800" }, { alumniPriceTwd: null }]) {
    assert.throws(() => assertUnchangedCohortPricing(body, current), /子管理員不可變更/);
  }
});

test("HTTP role boundaries: teaching operations allowed, catalog/units/prices denied (dev fixtures cleaned)", async t => {
  assert.notEqual(process.env.NODE_ENV, "production");
  assert.notEqual(process.env.REPLIT_DEPLOYMENT, "1");
  assert.equal((await db.execute(sql`SELECT current_database() AS name`)).rows[0].name, "heliumdb");
  const key = randomUUID();
  const actorIds: number[] = [];
  let courseId: number | undefined;
  const app = express();
  app.use(express.json());
  // Test-only authentication fixture, never mounted by the application.
  app.use((req, _res, next) => { req.session = { userId: Number(req.header("x-fixture-actor")) || undefined } as any; next(); });
  app.use("/api", coursesRouter, cohortsRouter, vouchersRouter, staffContentRouter, productsRouter, adminRouter);
  app.use((error: any, _req: any, res: any, _next: any) => res.status(error.status || error.statusCode || 500).json({ message: error.message }));
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>(resolve => server.once("listening", resolve));
  const address = server.address() as { port: number };
  const origin = new URL(getBaseUrl()).origin;
  try {
    const actors = await db.insert(s.usersTable).values(["admin", "sub_admin", "student"].map((role, i) => ({
      email: `${key}-${i}@course-operator.test.invalid`, name: "Course operator fixture", passwordHash: "not-a-login",
      role: role as "admin" | "sub_admin" | "student",
    }))).returning();
    actorIds.push(...actors.map(a => a.id));
    const [admin, sub, student] = actors;
    const [course] = await db.insert(s.coursesTable).values({ title: "Operator fixture", slug: key, isActive: true }).returning();
    courseId = course.id;
    const body = {
      courseId: course.id, name: "教務測試梯次", deliveryMode: "physical", location: "測試教室",
      capacity: 3, newStudentPriceTwd: 12800, alumniPriceTwd: 8800, status: "draft",
      signupDeadline: "2098-01-01T00:00:00Z",
      sessions: [{ startsAt: "2098-02-01T01:00:00Z", endsAt: "2098-02-01T08:00:00Z" }],
    };
    async function call(actor: number | null, path: string, method = "GET", payload?: unknown): Promise<{ status: number; data: any }> {
      const res = await fetch(`http://127.0.0.1:${address.port}/api${path}`, {
        method, headers: { Origin: origin, "Content-Type": "application/json", ...(actor ? { "x-fixture-actor": String(actor) } : {}) },
        ...(payload !== undefined ? { body: JSON.stringify(payload) } : {}),
      });
      return { status: res.status, data: await res.json().catch(() => null) };
    }
    await t.test("student and unauthenticated callers are rejected", async () => {
      for (const path of ["/admin/courses", "/admin/cohorts", `/admin/course-vouchers?courseId=${course.id}`]) {
        assert.equal((await call(null, path)).status, 401);
        assert.equal((await call(student.id, path)).status, 403);
      }
      assert.equal((await call(student.id, "/admin/cohorts", "POST", body)).status, 403);
      assert.equal((await call(student.id, "/admin/course-vouchers", "POST", {})).status, 403);
    });
    let source: any;
    let copy: any;
    await t.test("admin can establish pricing; sub_admin can read courses, rosters and vouchers", async () => {
      const created = await call(admin.id, "/admin/cohorts", "POST", body);
      assert.equal(created.status, 201, JSON.stringify(created.data));
      source = created.data.cohort;
      for (const path of ["/admin/courses", "/admin/cohorts", `/admin/courses/${course.id}/students`,
        `/admin/courses/${course.id}/access-levels`, `/admin/course-vouchers?courseId=${course.id}`,
        `/admin/cohorts/${source.id}/registrations`, `/admin/users?search=${key}`]) {
        assert.equal((await call(sub.id, path)).status, 200, path);
      }
    });
    await t.test("sub_admin creates a new physical draft then opens it, without defining prices or copying learners", async () => {
      const created = await call(sub.id, "/admin/cohorts", "POST", { ...body,
        templateCohortId: source.id, name: "子管理員新建實體梯次", location: "新的教室", capacity: 12,
        signupDeadline: "2098-03-01T00:00:00Z",
        sessions: [{ startsAt: "2098-04-01T01:00:00Z", endsAt: "2098-04-01T08:00:00Z" }],
      });
      assert.equal(created.status, 201, JSON.stringify(created.data));
      const cohort = created.data.cohort;
      assert.notEqual(cohort.id, source.id);
      assert.equal(cohort.name, "子管理員新建實體梯次");
      assert.equal(cohort.deliveryMode, "physical");
      assert.equal(cohort.newStudentPriceTwd, 12800);
      assert.equal(cohort.alumniPriceTwd, 8800);
      assert.equal(cohort.registrationCount, 0);
      assert.equal(cohort.status, "draft");
      const opened = await call(sub.id, `/admin/cohorts/${cohort.id}`, "PATCH", { version: cohort.version, status: "open" });
      assert.equal(opened.status, 200, JSON.stringify(opened.data));
      assert.equal(opened.data.cohort.status, "open");
      const [original] = await db.select().from(s.physicalCohortsTable).where(eq(s.physicalCohortsTable.id, source.id));
      assert.equal(original.name, body.name);
      assert.equal(original.status, "draft");
    });
    await t.test("sub_admin copies a draft at original pricing, including when prices are omitted", async () => {
      const { newStudentPriceTwd: _n, alumniPriceTwd: _a, ...withoutPrices } = body;
      const created = await call(sub.id, "/admin/cohorts", "POST", { ...withoutPrices, templateCohortId: source.id });
      assert.equal(created.status, 201, JSON.stringify(created.data));
      copy = created.data.cohort;
      assert.equal(copy.newStudentPriceTwd, 12800);
      assert.equal(copy.alumniPriceTwd, 8800);
      assert.equal(copy.status, "draft");
      for (const extra of [{ priceTwd: 1 }, { alumniPriceTwd: 1 }, { newStudentPriceTwd: 1 }, { status: "open" }, { deliveryMode: "live" }]) {
        assert.equal((await call(sub.id, "/admin/cohorts", "POST", { ...body, templateCohortId: source.id, ...extra })).status, 403);
      }
      assert.equal((await call(sub.id, "/admin/cohorts", "POST", body)).status, 400, "new price cannot be supplied without a template");
    });
    await t.test("sub_admin edits schedule/capacity, manages lifecycle, but cannot mutate any prices", async () => {
      for (const change of [{ newStudentPriceTwd: 1 }, { alumniPriceTwd: 1 }, { priceTwd: 1 }, { deliveryMode: "live" }]) {
        assert.equal((await call(sub.id, `/admin/cohorts/${copy.id}`, "PATCH", { version: copy.version, ...change })).status, 403);
      }
      const updated = await call(sub.id, `/admin/cohorts/${copy.id}`, "PATCH", { version: copy.version, capacity: 7, name: "教務已更新" });
      assert.equal(updated.status, 200, JSON.stringify(updated.data));
      assert.equal(updated.data.cohort.newStudentPriceTwd, 12800);
      copy = updated.data.cohort;
      for (const status of ["open", "closed", "cancelled"]) {
        const changed = await call(sub.id, `/admin/cohorts/${copy.id}`, "PATCH", { version: copy.version, status });
        assert.equal(changed.status, 200, JSON.stringify(changed.data));
        copy = changed.data.cohort;
      }
    });
    await t.test("sub_admin issues and revokes learner vouchers; booking route accepts operator role", async () => {
      const issued = await call(sub.id, "/admin/course-vouchers", "POST", {
        courseId: course.id, userEmail: student.email, deliveryMode: "any", reason: "學員委託", requestKey: randomUUID(),
      });
      assert.equal(issued.status, 201, JSON.stringify(issued.data));
      const voucherId = issued.data.voucher.id;
      assert.equal((await call(sub.id, `/admin/course-vouchers/${voucherId}/redeem`, "POST", { cohortId: -1, reason: "test" })).status, 400);
      const opened = await call(sub.id, `/admin/cohorts/${source.id}`, "PATCH", { version: source.version, status: "open" });
      assert.equal(opened.status, 200);
      const booked = await call(sub.id, `/admin/course-vouchers/${voucherId}/redeem`, "POST", { cohortId: source.id, reason: "學員委託代選" });
      assert.equal(booked.status, 200, JSON.stringify(booked.data));
      const created = await call(sub.id, "/admin/cohorts", "POST", { ...body, templateCohortId: source.id,
        sessions: [{ startsAt: "2098-04-01T01:00:00Z", endsAt: "2098-04-01T08:00:00Z" }] });
      assert.equal(created.status, 201);
      const target = created.data.cohort;
      assert.equal((await call(sub.id, `/admin/cohorts/${target.id}`, "PATCH", { version: target.version, status: "open" })).status, 200);
      const moved = await call(sub.id, `/admin/cohorts/${source.id}/registrations/${booked.data.registrationId}/transfer`, "POST",
        { targetCohortId: target.id, transferCount: 0, reason: "學員申請換班" });
      assert.equal(moved.status, 200, JSON.stringify(moved.data));
      assert.equal(moved.data.cohortId, target.id);
      const spare = await call(sub.id, "/admin/course-vouchers", "POST", {
        courseId: course.id, userEmail: student.email, deliveryMode: "any", reason: "誤發測試", requestKey: randomUUID(),
      });
      assert.equal(spare.status, 201);
      assert.equal((await call(sub.id, `/admin/course-vouchers/${spare.data.voucher.id}/revoke`, "POST", { reason: "發錯收回" })).status, 200);
    });
    await t.test("sub_admin grants and revokes learner rights but cannot alter administrator rights", async () => {
      const endpoint = `/admin/users/${student.id}/courses/${course.slug}`;
      assert.equal((await call(sub.id, endpoint, "POST")).status, 200);
      assert.equal((await call(sub.id, endpoint, "DELETE")).status, 200);
      for (const actor of [admin, sub]) {
        assert.equal((await call(sub.id, `/admin/users/${actor.id}/courses/${course.slug}`, "POST")).status, 403);
      }
    });
    await t.test("sub_admin cannot change course definitions, units, catalog or pricing settings", async () => {
      for (const [path, method] of [
        ["/admin/courses", "POST"], [`/admin/courses/${course.id}`, "PUT"], [`/admin/courses/${course.id}`, "DELETE"],
        [`/admin/courses/${course.id}/access-levels`, "POST"], [`/admin/courses/${course.id}/access-levels/1`, "PUT"],
        [`/admin/courses/${course.id}/access-levels/1/archive`, "POST"], ["/admin/products", "POST"],
        ["/admin/products/1", "PUT"], ["/admin/products/1/plans", "POST"], ["/admin/plans/1", "PUT"],
        ["/admin/staff-packages", "PUT"], ["/admin/staff-content", "PUT"],
        ["/admin/lessons", "POST"], ["/admin/lessons/1", "PUT"], ["/admin/lessons/1", "DELETE"],
      ]) {
        assert.equal((await call(sub.id, path, method, {})).status, 403, `${method} ${path}`);
      }
    });
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    if (courseId) {
      await db.transaction(async tx => {
        for (const table of [s.courseAccessEntitlementsTable, s.courseEnrollmentsTable, s.courseEnrollmentEventsTable,
          s.timedCourseAccessTable, s.userEventsTable, s.userNotesTable]) {
          await tx.delete(table).where(inArray(table.userId, actorIds));
        }
        await tx.delete(s.courseSeatEntitlementsTable).where(eq(s.courseSeatEntitlementsTable.courseId, courseId!));
        await tx.delete(s.cohortRegistrationsTable).where(inArray(s.cohortRegistrationsTable.cohortId,
          tx.select({ id: s.physicalCohortsTable.id }).from(s.physicalCohortsTable).where(eq(s.physicalCohortsTable.courseId, courseId!))));
        await tx.delete(s.physicalCohortsTable).where(eq(s.physicalCohortsTable.courseId, courseId!));
        await tx.delete(s.coursesTable).where(eq(s.coursesTable.id, courseId!));
      });
    }
    if (actorIds.length) await db.delete(s.usersTable).where(inArray(s.usersTable.id, actorIds));
    assert.equal((await db.select().from(s.coursesTable).where(eq(s.coursesTable.slug, key))).length, 0);
  }
});
