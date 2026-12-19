// Ad attribution sent by the browser with a SellCase handoff exchange.
// Client-supplied analytics metadata only: it never affects verification, access or the
// response. Anything that does not match the expected shape is dropped (stored as NULL).

export const HANDOFF_ATTRIBUTION_COLUMNS = [
  "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "fbc", "fbp",
] as const;
export type HandoffAttributionColumn = (typeof HANDOFF_ATTRIBUTION_COLUMNS)[number];
export type HandoffAttribution = Record<HandoffAttributionColumn, string | null>;

const MAX = 255;
const UTM_KEYS = new Set<HandoffAttributionColumn>(["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"]);

/** Values shaped like an email or a phone number are personal data, not campaign names. */
function looksPersonal(v: string) {
  return v.includes("@") || /%40/i.test(v)
    || /(?:^|\D)(?:\+?886[\s-]?0?9\d{2}|09\d{2})[\s-]?\d{3}[\s-]?\d{3}(?:\D|$)/.test(v)
    || /^\+[\d\s-]{8,18}$/.test(v);
}

function clean(column: HandoffAttributionColumn, raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const v = raw.trim();
  if (!v || v.length > MAX * 4) return null;
  if (UTM_KEYS.has(column)) {
    // Campaign names may be Chinese or contain spaces (Meta dynamic parameters); no markup,
    // quotes, backslashes or control characters.
    // Cut by characters (Postgres varchar(255) counts characters, not UTF-16 units).
    const cut = Array.from(v).slice(0, MAX).join("").trim();
    if (!cut || /[\u0000-\u001f\u007f<>"'`\\]/.test(cut) || looksPersonal(cut)) return null;
    return cut;
  }
  if (v.length > MAX) return null;
  if (column === "fbclid") return /^[A-Za-z0-9_-]+$/.test(v) ? v : null;
  if (column === "fbc") return /^fb\.\d\.\d{10,13}\.[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)?$/.test(v) ? v : null;
  return /^fb\.\d\.\d{10,13}\.\d{1,25}$/.test(v) ? v : null; // fbp
}

/** Returns every column (NULL when absent or invalid), or null when nothing usable was sent. */
export function sanitizeHandoffAttribution(input: unknown): HandoffAttribution | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const src = input as Record<string, unknown>;
  const out = {} as HandoffAttribution;
  let any = false;
  for (const column of HANDOFF_ATTRIBUTION_COLUMNS) {
    const value = Object.hasOwn(src, column) ? clean(column, src[column]) : null;
    out[column] = value;
    if (value) any = true;
  }
  return any ? out : null;
}
