// First-party funnel attribution carried from the landing page into checkout.
// Stored only inside the existing jsonb `checkoutData.attribution` (and thus the
// order note snapshot). No schema change, no external recipient. Values that
// look like an email or phone number are dropped; unknown keys are ignored.
// Purely informational: it never affects price, access, gateway or status.

export const ATTRIBUTION_KEYS = ["journey_id", "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "fbclid", "landing_path"] as const;
export type FunnelAttribution = Partial<Record<(typeof ATTRIBUTION_KEYS)[number], string>>;

export function looksPersonal(v: string) {
  return v.includes("@") || /%40/i.test(v)
    || /(?:^|\D)(?:\+?886[\s-]?0?9\d{2}|09\d{2})[\s-]?\d{3}[\s-]?\d{3}(?:\D|$)/.test(v)
    || /^\+[\d\s-]{8,18}$/.test(v);
}

export function sanitizeAttribution(input: unknown): FunnelAttribution | undefined {
  if (!input || typeof input !== "object" || Array.isArray(input)) return undefined;
  const src = input as Record<string, unknown>;
  const out: FunnelAttribution = {};
  for (const key of ATTRIBUTION_KEYS) {
    const raw = src[key];
    if (typeof raw !== "string") continue;
    const v = raw.trim().slice(0, 150);
    if (!v || looksPersonal(v)) continue;
    if (key === "journey_id" && !/^j_[0-9a-f]{16,40}$/.test(v)) continue;
    if (key === "fbclid" && !/^[A-Za-z0-9_-]{1,150}$/.test(v)) continue;
    if (key === "landing_path" && !/^\/[\w\-./]{0,149}$/.test(v)) continue;
    if (!/^[\p{L}\p{N} ._\-|/:+~()]+$/u.test(v)) continue;
    out[key] = v;
  }
  return Object.keys(out).length ? out : undefined;
}
