import { db } from "@workspace/db";
import { purchasesTable, ordersTable, courseBundlesTable, cohortRegistrationsTable } from "@workspace/db/schema";
import { aiSourceFromOrderNote } from "./aiReferralSource";

type Order = typeof ordersTable.$inferSelect;
type Purchase = typeof purchasesTable.$inferSelect;

/** Storage table is not a business classification. Legacy bundles have no orderKind. */
export function isCourseOrder(order: Pick<Order, "id" | "orderKind">, linkedCourseOrders: ReadonlySet<number>) {
  return order.orderKind === "course" || order.orderKind === "course_with_addons" || linkedCourseOrders.has(order.id);
}

export function orderAsFinanceSale(order: Order, planCode = order.planCode): Purchase {
  return {
    id: order.id, userId: order.userId, productName: order.productName,
    amount: order.amountMinor ?? Math.round(order.amount * 100),
    currency: order.currency || "TWD", status: order.status === "paid" ? "completed" : order.status,
    createdAt: order.createdAt, updatedAt: order.updatedAt, planCode,
    paymentGateway: order.paymentGateway, paymentChannel: order.paymentGateway,
    stripeCheckoutSessionId: null, stripePaymentIntentId: null, airwallexPaymentIntentId: null,
    channelFeeRate: null, channelFeeAmount: null, invoiceRequired: false, taxAmount: null,
    netAmount: null, invoiceSentAt: order.invoiceSentAt, ecpayInvoiceNo: null,
    ecpayInvoiceDate: null, ecpayInvoiceRandomNumber: null, ecpayInvoicedAt: null,
    customerIdentifier: null, tier: null, region: null, source: aiSourceFromOrderNote(order.note), gatewayTradeNo: null,
  };
}

/** Read-only ledger: course orders enter course sales once, never credit top-ups.
 * Bundles use their own project rather than assigning their entire price to one course.
 */
export async function loadFinanceSales() {
  const [purchases, orders, bundles, registrations] = await Promise.all([
    db.select().from(purchasesTable), db.select().from(ordersTable),
    db.select({ orderId: courseBundlesTable.orderId }).from(courseBundlesTable),
    db.select({ orderId: cohortRegistrationsTable.orderId, planCode: cohortRegistrationsTable.planCode })
      .from(cohortRegistrationsTable),
  ]);
  const bundleIds = new Set(bundles.map(b => b.orderId));
  const courseIds = new Set([...bundleIds, ...registrations.flatMap(r => r.orderId ? [r.orderId] : [])]);
  const courseOrders = orders.filter(o => isCourseOrder(o, courseIds));
  const sales = [...purchases.map(p => ({ ...p, financeId: `purchase-${p.id}` })),
    ...courseOrders.map(o => ({
      ...orderAsFinanceSale(o, bundleIds.has(o.id) ? "course-bundle" : o.planCode || registrations.find(r => r.orderId === o.id)?.planCode),
      financeId: `order-${o.id}`,
    }))];
  return { sales, creditOrders: orders.filter(o => !isCourseOrder(o, courseIds) && (!o.orderKind || o.orderKind === "credit")) };
}
