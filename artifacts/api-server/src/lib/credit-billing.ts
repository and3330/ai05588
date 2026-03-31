import { db } from "@workspace/db";
import { usersTable, creditTransactionsTable } from "@workspace/db/schema";
import { eq, sql } from "drizzle-orm";

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

const COST_PER_1K_INPUT_TOKENS = 0.8;
const COST_PER_1K_OUTPUT_TOKENS = 2;
const MARKUP_MULTIPLIER = 3;
const MIN_CHARGE = 1;
const RESERVE_AMOUNT = 5;

export function calculateCredits(usage: TokenUsage): number {
  const inputCost = (usage.promptTokens / 1000) * COST_PER_1K_INPUT_TOKENS;
  const outputCost = (usage.completionTokens / 1000) * COST_PER_1K_OUTPUT_TOKENS;
  const totalCost = (inputCost + outputCost) * MARKUP_MULTIPLIER;
  return Math.max(MIN_CHARGE, Math.ceil(totalCost));
}

export async function reserveCredits(userId: number): Promise<boolean> {
  try {
    const result = await db
      .update(usersTable)
      .set({
        credits: sql`${usersTable.credits} - ${RESERVE_AMOUNT}`,
      })
      .where(
        sql`${usersTable.id} = ${userId} AND ${usersTable.credits} >= ${RESERVE_AMOUNT}`,
      )
      .returning({ id: usersTable.id });

    return result.length > 0;
  } catch (err) {
    console.error("Credit reservation error:", err);
    return false;
  }
}

export async function settleCredits(
  userId: number,
  actualCredits: number,
  description: string,
): Promise<void> {
  const diff = RESERVE_AMOUNT - actualCredits;

  try {
    await db.transaction(async (tx) => {
      if (diff !== 0) {
        await tx
          .update(usersTable)
          .set({
            credits: sql`${usersTable.credits} + ${diff}`,
          })
          .where(eq(usersTable.id, userId));
      }

      await tx.insert(creditTransactionsTable).values({
        userId,
        amount: -actualCredits,
        type: "deduction",
        description,
      });
    });
  } catch (err) {
    console.error("Credit settlement error:", err);
  }
}

export async function refundReservation(userId: number): Promise<void> {
  try {
    await db
      .update(usersTable)
      .set({
        credits: sql`${usersTable.credits} + ${RESERVE_AMOUNT}`,
      })
      .where(eq(usersTable.id, userId));
  } catch (err) {
    console.error("Credit refund error:", err);
  }
}
