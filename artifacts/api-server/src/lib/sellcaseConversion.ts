// Cross-site SellCase → AI創業家 paid-conversion postback, sent to SellCase's
// existing merchant-events receiver (SellCase side unchanged; we follow its contract):
//
//   POST {base}/api/external/merchant-events/:webinarId
//   X-External-Timestamp: <unix seconds>
//   X-External-Signature: hex(HMAC-SHA256(secret, `${timestamp}.${rawBody}`))   (no "sha256=" prefix)
//   { eventId, orderId, status: "paid", amountMinor, currency, scRef?, webinarId?, occurredAt?, isTest? }
//
// 1. Checkout stores a SellCase correlation token (`scRef`, first-party, non-PII)
//    in the existing jsonb `checkoutData.sellcase.ref`. No schema change.
// 2. After the payment transaction COMMITS and the row is confirmed+paid
//    (never pending / failed / needs_review), the signed event is POSTed.
// 3. eventId is derived from the order reference, so every retry of the same
//    event (in-process backoff, gateway webhook redelivery, restart) carries the
//    same id. It is a different id space from the browser Pixel Purchase (pu_*).
//
// Fail closed: without base URL + SELLCASE_EXTERNAL_SECRET + SELLCASE_WEBINAR_ID
// nothing is sent and no DB lookup happens. The production SellCase host is
// refused (DEV only; going live is a deliberate code change). Secrets and the
// token are never logged. The payload is built from an explicit field list, so
// buyer name/email/phone cannot leak.
//
// This file has no DB import so it runs under `node --test`; the DB-bound
// loader lives in sellcaseConversionDb.ts.

import crypto from "node:crypto";
import { looksPersonal } from "./funnelAttribution";

export const SELLCASE_REF_KEYS = ["scRef", "sc_ref"] as const;
export const SELLCASE_PRODUCTION_HOST = "icta-webinar.com";
export const MERCHANT_EVENTS_PATH = "/api/external/merchant-events/";
export const SIGNATURE_HEADER = "X-External-Signature";
export const TIMESTAMP_HEADER = "X-External-Timestamp";
/** Env names (values live only in Replit Secrets; never logged). */
export const ENV_SECRET = "SELLCASE_EXTERNAL_SECRET";
export const ENV_BASE = "SELLCASE_BASE_URL";
/** Optional explicit DEV base; wins over SELLCASE_BASE_URL (which points at production for OAuth/MCP). */
export const ENV_DEV_BASE = "SELLCASE_MERCHANT_EVENTS_BASE_URL";
export const ENV_WEBINAR = "SELLCASE_WEBINAR_ID";

/** Correlation token: opaque, URL-safe, bounded, never email/phone-shaped. */
export function sanitizeSellcaseRef(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const v = value.trim();
  if (!/^[A-Za-z0-9_-]{8,128}$/.test(v) || looksPersonal(v) || /^\d+$/.test(v)) return undefined;
  return v;
}

/** Shape stored at checkoutData.sellcase; undefined (= noop) when no valid token. */
export function sellcaseCheckoutData(value: unknown): { ref: string } | undefined {
  const ref = sanitizeSellcaseRef(value);
  return ref ? { ref } : undefined;
}

/** Stable per paid order. Retries reuse it; other events never collide (own prefix + namespace). */
export function conversionEventId(orderReference: string): string {
  return `scp_${crypto.createHash("sha256").update(`sellcase:merchant-event:paid|${orderReference}`).digest("hex").slice(0, 32)}`;
}

export interface ConversionConfig { url: string; secret: string; webinarId: string; isTest: boolean }
type Env = Record<string, string | undefined>;

/**
 * null = do not send. Needs base + secret + webinarId. Refuses non-HTTPS (except
 * localhost mocks), credentials in the URL, and the SellCase production host.
 */
export function resolveConversionConfig(env: Env = process.env): ConversionConfig | null {
  const raw = (env[ENV_DEV_BASE]?.trim() || env[ENV_BASE]?.trim());
  const secret = env[ENV_SECRET] ?? "";
  const webinarId = env[ENV_WEBINAR]?.trim() ?? "";
  if (!raw || secret.length < 16 || !/^[A-Za-z0-9_-]{1,100}$/.test(webinarId)) return null;
  let base: URL;
  try { base = new URL(raw); } catch { return null; }
  const host = base.hostname.toLowerCase();
  const local = host === "localhost" || host === "127.0.0.1";
  if (base.username || base.password || (base.protocol !== "https:" && !(local && base.protocol === "http:"))) return null;
  if (host === SELLCASE_PRODUCTION_HOST || host.endsWith(`.${SELLCASE_PRODUCTION_HOST}`)) return null; // DEV only
  const url = `${base.origin}${MERCHANT_EVENTS_PATH}${encodeURIComponent(webinarId)}`;
  return { url, secret, webinarId, isTest: true }; // production is refused above, so every event is a test event
}

export interface PaidRow {
  reference: string; amountTwd: number; currency: string; status: string; paymentStatus: string;
  needsReview?: boolean | null; paidAt?: Date | string | null; checkoutData: Record<string, unknown>;
}
/** merchant-events body. Field order is fixed so the signed raw body is identical on every retry. */
export interface PaidConversion {
  eventId: string; orderId: string; status: "paid"; amountMinor: number; currency: string;
  scRef: string; webinarId?: string; occurredAt?: string; isTest?: boolean;
}

/** Only a confirmed, paid, positive-amount order with a valid token qualifies. */
export function buildPaidConversion(row: PaidRow | null | undefined, opts: { webinarId?: string; isTest?: boolean } = {}): PaidConversion | null {
  if (!row || row.status !== "confirmed" || row.paymentStatus !== "paid" || row.needsReview) return null;
  if (!Number.isSafeInteger(row.amountTwd) || row.amountTwd <= 0) return null;
  const amountMinor = row.amountTwd * 100; // TWD 元 × 100, same unit as orders.amount_minor
  if (!Number.isSafeInteger(amountMinor)) return null;
  const sc = row.checkoutData?.sellcase as { ref?: unknown } | undefined;
  const ref = sanitizeSellcaseRef(sc?.ref);
  if (!ref || !/^[\w-]{1,100}$/.test(row.reference)) return null;
  const paid = row.paidAt ? new Date(row.paidAt) : null;
  const occurredAt = paid && Number.isFinite(paid.getTime()) ? paid.toISOString() : undefined;
  return {
    eventId: conversionEventId(row.reference), orderId: row.reference, status: "paid", amountMinor,
    currency: row.currency.toUpperCase(), scRef: ref,
    ...(opts.webinarId ? { webinarId: opts.webinarId } : {}),
    ...(occurredAt ? { occurredAt } : {}),
    ...(opts.isTest ? { isTest: true } : {}),
  };
}

/** X-External-Signature = hex(HMAC-SHA256(secret, `${timestamp}.${rawBody}`)), no prefix. */
export function signConversion(rawBody: string, secret: string, timestamp: number): string {
  return crypto.createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex");
}

export interface PostDeps {
  config: ConversionConfig; fetch: typeof fetch;
  sleep?: (ms: number) => Promise<void>; now?: () => number; maxAttempts?: number; backoffMs?: number[];
  log?: (msg: string, meta?: Record<string, unknown>) => void;
}
export type PostResult = { status: "sent" | "failed" | "rejected"; attempts: number; httpStatus?: number };

/** Retries network errors, 408, 429 and 5xx with backoff; same body/eventId each attempt. */
export async function postConversion(conv: PaidConversion, deps: PostDeps): Promise<PostResult> {
  const body = JSON.stringify(conv);
  const max = deps.maxAttempts ?? 4, backoff = deps.backoffMs ?? [1000, 5000, 20000];
  const sleep = deps.sleep ?? (ms => new Promise(r => setTimeout(r, ms)));
  const log = deps.log ?? (() => {});
  let lastStatus: number | undefined;
  for (let attempt = 1; attempt <= max; attempt++) {
    const ts = Math.floor((deps.now ?? Date.now)() / 1000);
    try {
      const res = await deps.fetch(deps.config.url, {
        method: "POST", redirect: "error", signal: AbortSignal.timeout(10000),
        headers: { "Content-Type": "application/json", [TIMESTAMP_HEADER]: String(ts),
          [SIGNATURE_HEADER]: signConversion(body, deps.config.secret, ts) },
        body,
      });
      lastStatus = res.status;
      if (res.ok) return { status: "sent", attempts: attempt, httpStatus: res.status };
      if (!(res.status >= 500 || res.status === 408 || res.status === 429)) {
        log("sellcase conversion rejected", { eventId: conv.eventId, orderId: conv.orderId, status: res.status });
        return { status: "rejected", attempts: attempt, httpStatus: res.status };
      }
    } catch { lastStatus = undefined; /* network / timeout: retryable */ }
    if (attempt < max) await sleep(backoff[Math.min(attempt - 1, backoff.length - 1)]);
  }
  log("sellcase conversion failed after retries", { eventId: conv.eventId, orderId: conv.orderId, status: lastStatus ?? "network" });
  return { status: "failed", attempts: max, ...(lastStatus ? { httpStatus: lastStatus } : {}) };
}

export interface DispatchDeps extends Omit<PostDeps, "config"> {
  config: ConversionConfig | null;
  /** Load the bundle or cohort registration that the payment finalized (after commit). */
  loadRow: (gateway: string, reference: string) => Promise<(PaidRow & { kind: "bundle" | "cohort"; id: string }) | null>;
  /** Durable "sent" marker written to checkoutData.sellcasePostback. */
  markSent: (kind: "bundle" | "cohort", id: string, eventId: string) => Promise<void>;
}
export type DispatchResult = PostResult | { status: "skipped"; reason: "not-configured" | "not-eligible" | "already-sent" | "in-flight" };

export function createPaidConversionDispatcher(deps: DispatchDeps) {
  const inFlight = new Set<string>();
  return async function dispatch(gateway: string, reference: string): Promise<DispatchResult> {
    if (!deps.config) return { status: "skipped", reason: "not-configured" };
    const config = deps.config;
    const key = `${gateway}:${reference}`;
    if (inFlight.has(key)) return { status: "skipped", reason: "in-flight" };
    inFlight.add(key);
    try {
      const row = await deps.loadRow(gateway, reference);
      const conv = buildPaidConversion(row, { webinarId: config.webinarId, isTest: config.isTest });
      if (!row || !conv) return { status: "skipped", reason: "not-eligible" };
      const marker = row.checkoutData.sellcasePostback as { eventId?: string; sentAt?: string } | undefined;
      if (marker?.sentAt && marker.eventId === conv.eventId) return { status: "skipped", reason: "already-sent" };
      const result = await postConversion(conv, { ...deps, config });
      if (result.status === "sent") await deps.markSent(row.kind, row.id, conv.eventId);
      return result;
    } finally { inFlight.delete(key); }
  };
}
