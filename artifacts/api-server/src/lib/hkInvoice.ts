import { and, eq, isNull } from "drizzle-orm";
import { db } from "@workspace/db";
import { ordersTable, orderLinesTable, purchasesTable, usersTable } from "@workspace/db/schema";
import { sendHkInvoiceEmail } from "./email";
import { HK_INVOICE_GATEWAYS, hkInvoiceCurrency, hkInvoiceItems, type HkInvoiceCurrency, type HkInvoiceItem } from "./hkInvoiceRules";

type Outcome = "sent" | "skipped" | "failed";

async function mail(input: {
  userId: number | null; orderNumber: string; productName: string; amount: number; currency: HkInvoiceCurrency;
  items: HkInvoiceItem[]; createdAt: Date; gateway: string; paymentChannel?: string | null;
}): Promise<boolean> {
  if (!input.userId) return false;
  const [user] = await db.select({ name: usersTable.name, email: usersTable.email }).from(usersTable)
    .where(eq(usersTable.id, input.userId)).limit(1);
  if (!user?.email) return false;
  return sendHkInvoiceEmail({
    to: user.email, userName: user.name, orderNumber: input.orderNumber, productName: input.productName,
    amount: input.amount, currency: input.currency, items: input.items, createdAt: input.createdAt.toISOString(),
    paymentChannel: input.paymentChannel, paymentGateway: input.gateway,
  });
}

/** Course order (orders table) paid by Stripe or Airwallex. */
async function sendForOrder(gateway: string, orderId: number): Promise<Outcome> {
  const [order] = await db.select().from(ordersTable).where(eq(ordersTable.id, orderId)).limit(1);
  if (!order || order.status !== "paid" || order.invoiceSentAt) return "skipped";
  const amountMinor = order.amountMinor ?? Math.round(order.amount * 100);
  if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) return "skipped";
  const lines = await db.select().from(orderLinesTable).where(eq(orderLinesTable.orderId, orderId));
  const now = new Date();
  // One invoice per order: only the call that sets the time goes on to mail.
  const [claimed] = await db.update(ordersTable).set({ invoiceSentAt: now })
    .where(and(eq(ordersTable.id, orderId), isNull(ordersTable.invoiceSentAt))).returning({ id: ordersTable.id });
  if (!claimed) return "skipped";
  const sent = await mail({
    userId: order.userId, orderNumber: order.orderNumber, productName: order.productName,
    amount: amountMinor / 100, currency: hkInvoiceCurrency(order.currency), createdAt: now, gateway,
    items: hkInvoiceItems({ title: order.productName, amountMinor,
      lines: lines.map(line => ({ title: line.titleSnapshot, unitAmountMinor: line.unitAmount, quantity: line.quantity })) }),
  }).catch(() => false);
  if (sent) return "sent";
  await db.update(ordersTable).set({ invoiceSentAt: null }).where(eq(ordersTable.id, orderId));
  return "failed";
}

/** Single purchase (purchases table): landing purchase, upgrade, add-on course or digital product. */
async function sendForPurchase(gateway: string, purchaseId: number): Promise<Outcome> {
  const [purchase] = await db.select().from(purchasesTable).where(eq(purchasesTable.id, purchaseId)).limit(1);
  if (!purchase || purchase.status !== "completed" || purchase.invoiceSentAt) return "skipped";
  if (!Number.isSafeInteger(purchase.amount) || purchase.amount <= 0) return "skipped";
  const now = new Date();
  const [claimed] = await db.update(purchasesTable).set({ invoiceSentAt: now })
    .where(and(eq(purchasesTable.id, purchaseId), isNull(purchasesTable.invoiceSentAt))).returning({ id: purchasesTable.id });
  if (!claimed) return "skipped";
  const orderNumber = (purchase as { orderNumber?: string }).orderNumber || `PUR-${String(purchase.id).padStart(6, "0")}`;
  const sent = await mail({
    userId: purchase.userId, orderNumber, productName: purchase.productName,
    amount: purchase.amount / 100, currency: hkInvoiceCurrency(purchase.currency), createdAt: now, gateway,
    paymentChannel: purchase.paymentChannel,
    items: hkInvoiceItems({ title: purchase.productName, amountMinor: purchase.amount }),
  }).catch(() => false);
  if (sent) return "sent";
  await db.update(purchasesTable).set({ invoiceSentAt: null }).where(eq(purchasesTable.id, purchaseId));
  return "failed";
}

/**
 * After a Stripe or Airwallex payment has committed: mail the HK invoice once. A failure only
 * logs; the order keeps its "HK Invoice" button in the back office so staff can send it by hand.
 * Never throws.
 */
export async function autoSendHkInvoice(gateway: string, target: { orderId?: number; purchaseId?: number }): Promise<Outcome> {
  if (!HK_INVOICE_GATEWAYS.has(gateway)) return "skipped";
  try {
    const outcome = target.orderId ? await sendForOrder(gateway, target.orderId)
      : target.purchaseId ? await sendForPurchase(gateway, target.purchaseId) : "skipped";
    if (outcome === "failed") console.warn(`Auto HK invoice not sent (${gateway}, ${JSON.stringify(target)})`);
    return outcome;
  } catch (err) {
    console.error(`Auto HK invoice error (${gateway}, ${JSON.stringify(target)}):`, err);
    return "failed";
  }
}

/** The purchases-table line behind a Stripe Checkout session or an Airwallex payment intent, if there is one. */
export async function autoSendHkInvoiceForPayment(input: { stripeSessionId?: string; airwallexIntentId?: string }): Promise<Outcome> {
  try {
    const id = input.stripeSessionId ?? input.airwallexIntentId;
    if (!id) return "skipped";
    const [purchase] = await db.select({ id: purchasesTable.id }).from(purchasesTable)
      .where(input.stripeSessionId ? eq(purchasesTable.stripeCheckoutSessionId, id) : eq(purchasesTable.airwallexPaymentIntentId, id)).limit(1);
    if (!purchase) return "skipped";
    return await autoSendHkInvoice(input.stripeSessionId ? "stripe" : "airwallex", { purchaseId: purchase.id });
  } catch (err) {
    console.error("Auto HK invoice lookup failed:", err);
    return "failed";
  }
}
