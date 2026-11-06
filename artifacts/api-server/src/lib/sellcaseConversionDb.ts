// DB-bound wiring for the SellCase paid-conversion postback (see sellcaseConversion.ts).
// Called only AFTER the payment transaction has committed; never blocks or fails
// payment fulfillment. Reads the finalized row fresh, so the paid/confirmed
// decision always comes from the database, not from the gateway payload.
import { db } from "@workspace/db";
import { and, eq, sql } from "drizzle-orm";
import { courseBundlesTable as bundles, cohortRegistrationsTable as registrations } from "@workspace/db/schema";
import type { CohortGateway } from "./cohortCommerce";
import { createPaidConversionDispatcher, resolveConversionConfig } from "./sellcaseConversion";

let dispatcher: ReturnType<typeof createPaidConversionDispatcher> | null = null;
let warned = false;

function getDispatcher() {
  if (dispatcher) return dispatcher;
  const config = resolveConversionConfig();
  if (!config && !warned) {
    warned = true;
    console.info("[sellcase-conversion] not configured (SELLCASE_EXTERNAL_SECRET / SELLCASE_BASE_URL or SELLCASE_MERCHANT_EVENTS_BASE_URL / SELLCASE_WEBINAR_ID, DEV host only); merchant-events postbacks disabled");
  }
  dispatcher = createPaidConversionDispatcher({
    config, fetch: globalThis.fetch,
    log: (msg, meta) => console.warn(`[sellcase-conversion] ${msg}`, meta ?? {}),
    async loadRow(gateway, reference) {
      const g = gateway as CohortGateway;
      const [b] = await db.select().from(bundles).where(and(eq(bundles.gateway, g), eq(bundles.reference, reference)));
      if (b) return { kind: "bundle", id: b.id, reference: b.reference, amountTwd: b.amountTwd, currency: b.currency,
        status: b.status, paymentStatus: b.paymentStatus, needsReview: b.needsReview, paidAt: b.paidAt, checkoutData: b.checkoutData };
      const [r] = await db.select().from(registrations).where(and(eq(registrations.gateway, g), eq(registrations.reference, reference)));
      // Seats inside a bundle are reported once through the parent bundle.
      if (!r || r.checkoutData.bundleId) return null;
      return { kind: "cohort", id: r.id, reference: r.reference, amountTwd: r.amountTwd, currency: "TWD",
        status: r.status, paymentStatus: r.paymentStatus, needsReview: r.needsReview, paidAt: r.paidAt, checkoutData: r.checkoutData };
    },
    async markSent(kind, id, eventId) {
      // Atomic jsonb merge: touches only the informational marker key.
      const marker = JSON.stringify({ sellcasePostback: { eventId, sentAt: new Date().toISOString() } });
      if (kind === "bundle") await db.update(bundles).set({ checkoutData: sql`${bundles.checkoutData} || ${marker}::jsonb` }).where(eq(bundles.id, id));
      else await db.update(registrations).set({ checkoutData: sql`${registrations.checkoutData} || ${marker}::jsonb` }).where(eq(registrations.id, id));
    },
  });
  return dispatcher;
}

/** Fire-and-forget; analytics/postback must never interrupt payment handling. */
export function queueSellcasePaidConversion(gateway: string, reference: string) {
  const d = getDispatcher();
  void d(gateway, reference).catch(e => console.warn("[sellcase-conversion] dispatch error", e instanceof Error ? e.name : "unknown"));
}
