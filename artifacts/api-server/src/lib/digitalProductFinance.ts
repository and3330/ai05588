import { and, eq } from "drizzle-orm";
import type { db } from "@workspace/db";
import { purchasesTable } from "@workspace/db/schema";
import type { FinanceSale } from "./digitalProductCore";
import { DIGITAL_FINANCE_PLAN_CODE, financeSaleRow, type DigitalGatewayName } from "./digitalProductPolicy";

/**
 * The only place digital products touch the shared sales ledger (`purchases`), which is what
 * the order centre, the finance reports and the manual invoice button read.
 *
 * It inserts one finished line and, on a refund, flips that same line. It calls nothing
 * else: no course is opened, no invoice is issued, no welcome mail or chat notice is sent.
 * Those all live in the course payment handlers, which a digital product payment never
 * reaches. The referral commission of a sale is booked separately, by digitalProductReferral.ts.
 */
type Executor = Pick<typeof db, "insert" | "update">;

export async function recordDigitalFinanceSale(executor: Executor, sale: FinanceSale): Promise<void> {
  await executor.insert(purchasesTable).values(financeSaleRow(sale));
}

/** Marks the ledger line of a refunded order. Lines of anything but a digital product are never matched. */
export async function refundDigitalFinanceSale(executor: Executor, input: { gateway: DigitalGatewayName; gatewayPaymentId: string; at: Date }): Promise<void> {
  await executor.update(purchasesTable).set({ status: "refunded", updatedAt: input.at }).where(and(
    eq(purchasesTable.planCode, DIGITAL_FINANCE_PLAN_CODE),
    eq(purchasesTable.paymentGateway, input.gateway),
    eq(purchasesTable.gatewayTradeNo, input.gatewayPaymentId),
    eq(purchasesTable.status, "completed"),
  ));
}
