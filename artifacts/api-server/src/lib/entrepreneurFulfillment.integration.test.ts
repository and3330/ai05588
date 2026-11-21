import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after } from "node:test";
import { and, eq } from "drizzle-orm";
import { db, pool } from "@workspace/db";
import * as s from "@workspace/db/schema";
import {
  ENTREPRENEUR_BONUS_CREDITS, fulfillEntrepreneurOrder, grantOrderBonusCredits, orderBonusDescription, welcomeEventKey,
} from "./entrepreneurFulfillment";

after(() => pool.end());
class Rollback extends Error {}

test("AI創業家 order: 500 credits and welcome letter once per order; other courses get nothing (rollback)", async () => {
  assert.notEqual(process.env.REPLIT_DEPLOYMENT, "1");
  assert.equal((await pool.query("select current_database() as name")).rows[0].name, "heliumdb", "Development database only");
  await assert.rejects(db.transaction(async tx => {
    const [user] = await tx.insert(s.usersTable).values({
      email: `fixture-${randomUUID()}@example.invalid`, name: "Fixture", passwordHash: "x", role: "student", credits: 0,
    }).returning();
    const makeOrder = async (courseSlug: string) => {
      const orderNumber = `T-${randomUUID().slice(0, 8)}`;
      const [order] = await tx.insert(s.ordersTable).values({
        userId: user.id, orderNumber, productName: "Fixture", amount: 1000_00, status: "paid", orderKind: "course", currency: "TWD",
      } as never).returning();
      await tx.insert(s.courseBundlesTable).values({
        id: randomUUID(), userId: user.id, orderId: order.id, gateway: "ecpay", reference: orderNumber, amountTwd: 1000,
        items: [{ planId: 1, planCode: "fixture-plan", planTitle: "方案", courseSlug, courseTitle: "課程", grant: { version: 1, mode: "legacy", planCode: "fixture-plan", courseSlugs: [courseSlug] }, addons: [] }],
        requestKey: orderNumber, name: "Fixture", email: user.email, status: "confirmed", paymentStatus: "paid",
        expiresAt: new Date(Date.now() + 3600_000),
      } as never);
      return order;
    };

    const order = await makeOrder("vibecoding");
    const first = await fulfillEntrepreneurOrder(tx, order.id);
    assert.deepEqual(first, { included: true, credited: true });
    const replay = await fulfillEntrepreneurOrder(tx, order.id);
    assert.deepEqual(replay, { included: true, credited: false }, "a replayed payment adds no second bonus");
    const [after1] = await tx.select({ credits: s.usersTable.credits }).from(s.usersTable).where(eq(s.usersTable.id, user.id));
    assert.equal(after1.credits, ENTREPRENEUR_BONUS_CREDITS);
    const ledger = await tx.select().from(s.creditTransactionsTable).where(and(
      eq(s.creditTransactionsTable.userId, user.id), eq(s.creditTransactionsTable.description, orderBonusDescription(order.orderNumber))));
    assert.equal(ledger.length, 1, "ledger line names the order and appears once");
    const mails = await tx.select().from(s.notificationEmailsTable).where(eq(s.notificationEmailsTable.eventKey, welcomeEventKey("order", order.id)));
    assert.equal(mails.length, 1, "welcome letter queued exactly once");
    assert.equal(mails[0].recipient, user.email);
    assert.equal(mails[0].status, "pending");

    // A second AI創業家 order by the same member earns its own bonus.
    const second = await makeOrder("vibecoding");
    assert.equal((await fulfillEntrepreneurOrder(tx, second.id)).credited, true);
    assert.equal(await grantOrderBonusCredits(tx, user.id, second.orderNumber), false);

    const other = await makeOrder("ai-video");
    assert.deepEqual(await fulfillEntrepreneurOrder(tx, other.id), { included: false });
    const [after2] = await tx.select({ credits: s.usersTable.credits }).from(s.usersTable).where(eq(s.usersTable.id, user.id));
    assert.equal(after2.credits, ENTREPRENEUR_BONUS_CREDITS * 2, "a non-entrepreneur order adds nothing");
    throw new Rollback();
  }), Rollback);
});
