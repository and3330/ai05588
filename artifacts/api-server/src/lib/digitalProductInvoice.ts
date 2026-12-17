import { and, eq } from "drizzle-orm";
import { db } from "@workspace/db";
import { purchasesTable } from "@workspace/db/schema";
import { DIGITAL_FINANCE_PLAN_CODE, financeSaleName, type DigitalLang } from "./digitalProductPolicy";
import { invoiceKindForGateway } from "./hkInvoiceRules";

/**
 * The receipt for one paid digital product sale, sent after the payment has committed:
 * a Taiwan invoice when ECPay or NewebPay collected it, the HK invoice when Stripe or
 * Airwallex did. Both work on the sale's line in the shared ledger and are once-only there.
 * Never throws: a failure is logged and staff can still issue or send by hand.
 */
export async function invoiceDigitalSale(sale: { orderNo: string; productName: string; lang: DigitalLang; gateway: string }): Promise<void> {
  try {
    const [line] = await db.select({ id: purchasesTable.id }).from(purchasesTable).where(and(
      eq(purchasesTable.planCode, DIGITAL_FINANCE_PLAN_CODE),
      eq(purchasesTable.productName, financeSaleName(sale)),
      eq(purchasesTable.status, "completed"),
    )).limit(1);
    if (!line) return;
    const kind = invoiceKindForGateway(sale.gateway);
    if (kind === "taiwan") await (await import("./entrepreneurFulfillment")).autoIssueInvoice(sale.gateway, { purchaseId: line.id });
    if (kind === "hk") await (await import("./hkInvoice")).autoSendHkInvoice(sale.gateway, { purchaseId: line.id });
  } catch (err) {
    console.error(`Digital sale invoice failed (${sale.orderNo}):`, err);
  }
}
