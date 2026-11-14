import { db } from "@workspace/db";
import { usersTable, creditTransactionsTable, generationHistoryTable, type GenerationHistory } from "@workspace/db/schema";
import { and, eq, sql } from "drizzle-orm";
import { getImageJob, ownerRefFor, refundForJob, type PartnerJob } from "./cmaiPartner";

const TASK_PREFIX = "cmai:";
/** 創意工坊 says images take 1–3 minutes; past this a job is treated as lost and refunded. */
const GIVE_UP_AFTER_MS = 15 * 60_000;

export type ImageJobView = {
  generationId: number;
  status: "processing" | "completed" | "failed";
  images: string[];
  errorMessage: string | null;
};

export function cmaiTaskId(jobId: string): string {
  return TASK_PREFIX + jobId;
}

export function isCmaiGeneration(gen: Pick<GenerationHistory, "arkTaskId">): boolean {
  return Boolean(gen.arkTaskId?.startsWith(TASK_PREFIX));
}

function view(gen: GenerationHistory): ImageJobView {
  return {
    generationId: gen.id,
    status: gen.status === "completed" ? "completed" : gen.status === "failed" ? "failed" : "processing",
    images: gen.resultUrls ?? [],
    errorMessage: gen.errorMessage,
  };
}

/**
 * Close a generation and give back whatever was not delivered, exactly once.
 *
 * The status change is the lock: only the caller that moves the row out of "processing"
 * pays the refund, so the page polling, the background watcher and the history page can
 * all call this for the same job without refunding twice.
 */
async function close(gen: GenerationHistory, job: Pick<PartnerJob, "status" | "results" | "error">): Promise<GenerationHistory> {
  const params = (gen.params ?? {}) as { imageCount?: number; pricePerImage?: number };
  const requested = params.imageCount ?? 1;
  const price = params.pricePerImage ?? gen.creditsUsed / requested;
  const refund = Math.min(gen.creditsUsed, refundForJob(job, requested, price));
  const ok = job.status === "succeeded" && job.results.length > 0;

  return db.transaction(async (tx) => {
    const [closed] = await tx
      .update(generationHistoryTable)
      .set({
        status: ok ? "completed" : "failed",
        resultUrls: ok ? job.results.map(r => r.url) : null,
        errorMessage: ok ? null : (job.error || "圖片生成失敗"),
        creditsUsed: gen.creditsUsed - refund,
        updatedAt: new Date(),
      })
      .where(and(eq(generationHistoryTable.id, gen.id), eq(generationHistoryTable.status, "processing")))
      .returning();
    if (!closed) {
      const [current] = await tx.select().from(generationHistoryTable).where(eq(generationHistoryTable.id, gen.id)).limit(1);
      return current ?? gen;
    }
    if (refund > 0) {
      await tx.update(usersTable).set({ credits: sql`${usersTable.credits} + ${refund}` }).where(eq(usersTable.id, gen.userId));
      await tx.insert(creditTransactionsTable).values({
        userId: gen.userId,
        amount: refund,
        type: "refund",
        description: ok ? `AI 圖片生成部分失敗退款 (${gen.toolType})` : `AI 圖片生成失敗退款 (${gen.toolType})`,
      });
    }
    return closed;
  });
}

/** Refund in full, for a job that could not even be handed to 創意工坊. */
export async function failImageGeneration(gen: GenerationHistory, reason: string): Promise<void> {
  await close(gen, { status: "failed", results: [], error: reason });
}

/** Ask 創意工坊 how the job is doing and settle it if it has ended. */
export async function settleImageGeneration(gen: GenerationHistory): Promise<ImageJobView> {
  if (gen.status !== "processing" || !isCmaiGeneration(gen)) return view(gen);
  const jobId = gen.arkTaskId!.slice(TASK_PREFIX.length);
  let job: PartnerJob;
  try {
    job = await getImageJob(jobId, ownerRefFor(gen.userId));
  } catch (err) {
    // A lookup that fails says nothing about the job; keep waiting unless it has been too long.
    if (Date.now() - gen.createdAt.getTime() < GIVE_UP_AFTER_MS) return view(gen);
    console.error("cmai image job lookup kept failing, refunding:", gen.id, err);
    return view(await close(gen, { status: "failed", results: [], error: "圖片生成逾時，積分已退回" }));
  }
  if (job.status === "succeeded" || job.status === "failed") return view(await close(gen, job));
  if (Date.now() - gen.createdAt.getTime() >= GIVE_UP_AFTER_MS) {
    return view(await close(gen, { status: "failed", results: [], error: "圖片生成逾時，積分已退回" }));
  }
  return view(gen);
}

/**
 * Follow a job to its end from the server, so a refund does not depend on the student
 * keeping the page open. If the server restarts mid-way, the page poll and the history
 * page settle it instead.
 */
export function watchImageGeneration(generationId: number): void {
  const started = Date.now();
  const tick = async () => {
    try {
      const [gen] = await db.select().from(generationHistoryTable).where(eq(generationHistoryTable.id, generationId)).limit(1);
      if (!gen || gen.status !== "processing") return;
      const result = await settleImageGeneration(gen);
      if (result.status !== "processing") return;
    } catch (err) {
      console.error("cmai image watcher error:", generationId, err);
    }
    if (Date.now() - started < GIVE_UP_AFTER_MS + 60_000) setTimeout(tick, 5_000).unref();
  };
  setTimeout(tick, 5_000).unref();
}
