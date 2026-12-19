import { db } from "@workspace/db";
import { ordersTable, usersTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { notifyCoursePurchase } from "./slack";

/** Only called for a newly committed payment, never a historical scan or replay. */
export async function notifyPaidCourseOrder(orderId: number) {
  if (process.env.NODE_ENV !== "production") return;
  try {
    const [row] = await db.select({ order: ordersTable, user: usersTable })
      .from(ordersTable).innerJoin(usersTable, eq(ordersTable.userId, usersTable.id))
      .where(eq(ordersTable.id, orderId));
    if (!row || row.order.status !== "paid") return;
    await notifyCoursePurchase({
      customerName: row.user.name, customerEmail: row.user.email,
      amount: row.order.amountMinor ?? Math.round(row.order.amount * 100),
      currency: row.order.currency || "TWD", plan: row.order.planCode || "course",
      planTitle: row.order.productName, orderNumber: row.order.orderNumber,
      gateway: row.order.paymentGateway || "unknown",
    });
  } catch {
    // Payment has committed. A Slack outage must not undo payment or leak PII.
    console.error("Slack paid course order notification failed", { orderId });
  }
}
