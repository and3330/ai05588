import assert from "node:assert/strict";
import test, { after } from "node:test";
import { randomUUID } from "node:crypto";
import express from "express";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db, pool } from "@workspace/db";
import * as s from "@workspace/db/schema";
import adminRouter from "../routes/admin";
import { getBaseUrl } from "./base-url";
import { orderArchiveView, setOrderArchived } from "./adminOrderArchives";

after(async () => pool.end());
test("archive view rejects invalid filters", () => {
  assert.equal(orderArchiveView(undefined), "active");
  for (const value of ["active", "archived", "all"]) assert.equal(orderArchiveView(value), value);
  for (const value of ["", "false", [], {}, 1]) assert.throws(() => orderArchiveView(value), /格式錯誤/);
});

test("orders archive/restore preserves restricted lines, payment, invoice and learner rights (dev only, cleaned)", async t => {
  assert.notEqual(process.env.NODE_ENV, "production");
  assert.notEqual(process.env.REPLIT_DEPLOYMENT, "1");
  assert.equal((await db.execute(sql`SELECT current_database() AS name`)).rows[0].name, "heliumdb");
  const token = randomUUID(), actors: number[] = [];
  let id: number | undefined, courseId: number | undefined, seeded = false;
  const app = express();
  app.use(express.json());
  // Test-process session fixture only; never registered in the application.
  app.use((req, _res, next) => { req.session = { userId: Number(req.header("x-fixture-user")) || undefined } as any; next(); });
  app.use("/api", adminRouter);
  app.use((error: any, _req: any, res: any, _next: any) => res.status(error.status || 500).json({ message: error.message }));
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>(resolve => server.once("listening", resolve));
  const port = (server.address() as { port: number }).port;
  async function call(actor: number | null, path: string, method = "GET", body?: unknown, origin = new URL(getBaseUrl()).origin) {
    const response = await fetch(`http://127.0.0.1:${port}/api${path}`, { method,
      headers: { Origin: origin, "Content-Type": "application/json", ...(actor ? { "x-fixture-user": String(actor) } : {}) },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
    return { status: response.status, total: Number(response.headers.get("X-Total-Count")), data: await response.json() as any };
  }
  try {
    await db.transaction(async tx => {
      const users = await tx.insert(s.usersTable).values(["admin", "sub_admin", "student"].map((role, n) => ({
        email: `${token}-${n}@order-archive.test.invalid`, name: token, passwordHash: "not-a-login", role: role as "admin" | "sub_admin" | "student",
      }))).returning();
      actors.push(...users.map(u => u.id));
      const free = (await tx.execute(sql`SELECT greatest(coalesce((SELECT max(id) FROM orders),0),coalesce((SELECT max(id) FROM purchases),0))+100 AS id`)).rows[0];
      id = Number(free.id);
      await tx.insert(s.ordersTable).values({ id, userId: actors[2], orderNumber: `ARCH-${token}`, productName: token,
        amount: 12800, status: "paid", paymentGateway: "stripe", orderKind: "course", currency: "TWD" });
      await tx.insert(s.purchasesTable).values({ id, userId: actors[2], productName: token, amount: 880000, currency: "TWD",
        status: "completed", paymentGateway: "stripe", ecpayInvoiceNo: "TEST-RETAIN", planCode: "archive-fixture" });
      const [plan] = await tx.select({ id: s.productPlansTable.id }).from(s.productPlansTable).limit(1);
      assert.ok(plan, "development fixture requires an existing plan (read only)");
      await tx.insert(s.orderLinesTable).values({ orderId: id, lineType: "course_plan", productPlanId: plan.id,
        titleSnapshot: "保留原購買內容", unitAmount: 1280000, currency: "TWD" });
      const [course] = await tx.insert(s.coursesTable).values({ slug: token, title: token }).returning(); courseId = course.id;
      await tx.insert(s.courseEnrollmentsTable).values({ userId: actors[2], courseId });
      await tx.insert(s.courseSeatEntitlementsTable).values({ id: token, source: "admin", planCode: "archive-fixture", userId: actors[2],
        courseId, courseSlug: token, courseTitle: token, deliveryMode: "any", reason: "保留學員券" });
    });
    seeded = true;
    const [admin, operator, student] = actors;
    const endpoint = `/admin/orders/${id}/archive`;
    const query = `/admin/orders?page=1&search=${token}`;
    const snapshot = async () => ({
      order: await db.select().from(s.ordersTable).where(eq(s.ordersTable.id, id!)),
      purchase: await db.select().from(s.purchasesTable).where(eq(s.purchasesTable.id, id!)),
      lines: await db.select().from(s.orderLinesTable).where(eq(s.orderLinesTable.orderId, id!)),
      seats: await db.select().from(s.courseSeatEntitlementsTable).where(eq(s.courseSeatEntitlementsTable.id, token)),
      enrollment: await db.select().from(s.courseEnrollmentsTable).where(eq(s.courseEnrollmentsTable.courseId, courseId!)),
    });
    const before = await snapshot();
    await t.test("duplicate cleanup cannot archive an order that has become paid", async () => {
      assert.equal(await db.transaction(tx => setOrderArchived(tx, "order", id!, true, admin, true)), null);
      assert.equal(await db.transaction(tx => setOrderArchived(tx, "purchase", id!, true, admin, true)), null);
      assert.equal((await call(admin, `${query}&archive=archived`)).total, 0);
    });
    await t.test("original hard-delete failure reproduces only on disposable fixture", async () => {
      await assert.rejects(db.transaction(tx => tx.delete(s.ordersTable).where(eq(s.ordersTable.id, id!))), error =>
        (error as any).cause?.code === "23503" || (error as any).code === "23503");
    });
    await t.test("permissions, CSRF and strict input validation", async () => {
      const data = { source: "order", archived: true };
      assert.equal((await call(null, endpoint, "PATCH", data)).status, 401);
      assert.equal((await call(student, endpoint, "PATCH", data)).status, 403);
      assert.equal((await call(operator, endpoint, "PATCH", data, "https://untrusted.invalid")).status, 403);
      for (const body of [{ source: "unknown", archived: true }, { source: "order", archived: "true" },
        { source: "order", archived: true, userId: student }]) {
        assert.equal((await call(operator, endpoint, "PATCH", body)).status, 400);
      }
      assert.equal((await call(operator, "/admin/orders/1x/archive", "PATCH", data)).status, 400);
      assert.equal((await call(operator, "/admin/orders/2147483647/archive", "PATCH", data)).status, 404);
    });
    await t.test("sub_admin archives without ID-space collisions; pagination/search excludes it before counting", async () => {
      assert.equal((await call(operator, query)).total, 2);
      const archived = await call(operator, endpoint, "PATCH", { source: "order", archived: true });
      assert.equal(archived.status, 200, JSON.stringify(archived.data));
      assert.equal(archived.data.archived, true);
      const repeat = await call(operator, endpoint, "PATCH", { source: "order", archived: true });
      assert.equal(repeat.data.archivedAt, archived.data.archivedAt, "idempotent archive preserves original timestamp");
      const active = await call(operator, query);
      assert.equal(active.total, 1); assert.equal(active.data[0].source, "purchase");
      const hidden = await call(operator, `${query}&archive=archived`);
      assert.equal(hidden.total, 1); assert.equal(hidden.data[0].source, "order"); assert.ok(hidden.data[0].archivedAt);
      assert.equal((await call(operator, `${query}&archive=all`)).total, 2);
      const unpaged = await call(operator, "/admin/orders");
      assert.equal(unpaged.data.some((r: any) => r.id === id && r.source === "order"), false);
      assert.deepEqual(await snapshot(), before);
    });
    await t.test("old DELETE archives a purchase, preserving its paid status and invoice number", async () => {
      assert.equal((await call(admin, `/admin/orders/${id}?source=purchase`, "DELETE")).status, 200);
      assert.equal((await call(admin, query)).total, 0);
      assert.equal((await call(admin, `${query}&archive=archived`)).total, 2);
      assert.equal((await call(admin, `/admin/orders/${id}?source=wrong`, "DELETE")).status, 400);
      assert.deepEqual(await snapshot(), before);
    });
    await t.test("restore is idempotent; data survives archive/restore and rows return to active list", async () => {
      for (const source of ["order", "purchase"]) {
        for (let i = 0; i < 2; i++) {
          const restored = await call(operator, endpoint, "PATCH", { source, archived: false });
          assert.equal(restored.status, 200); assert.equal(restored.data.archivedAt, null);
        }
      }
      assert.equal((await call(operator, query)).total, 2);
      assert.equal((await call(operator, `${query}&archive=archived`)).total, 0);
      assert.equal((await call(operator, `${query}&archive=invalid`)).status, 400);
      assert.deepEqual(await snapshot(), before);
    });
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    if (seeded && id !== undefined) await db.transaction(async tx => {
      await tx.delete(s.adminOrderArchivesTable).where(eq(s.adminOrderArchivesTable.recordId, id!));
      await tx.delete(s.courseSeatEntitlementsTable).where(eq(s.courseSeatEntitlementsTable.id, token));
      if (courseId) {
        await tx.delete(s.courseEnrollmentsTable).where(eq(s.courseEnrollmentsTable.courseId, courseId));
        await tx.delete(s.coursesTable).where(eq(s.coursesTable.id, courseId));
      }
      await tx.delete(s.orderLinesTable).where(eq(s.orderLinesTable.orderId, id!));
      await tx.delete(s.ordersTable).where(and(eq(s.ordersTable.id, id!), eq(s.ordersTable.orderNumber, `ARCH-${token}`)));
      await tx.delete(s.purchasesTable).where(and(eq(s.purchasesTable.id, id!), eq(s.purchasesTable.productName, token)));
    });
    if (actors.length) await db.delete(s.usersTable).where(inArray(s.usersTable.id, actors));
  }
});
