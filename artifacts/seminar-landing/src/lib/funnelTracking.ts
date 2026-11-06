// Founder (主理人) funnel tracking gateway — P0.
//
// Every funnel event (RegisterClick / CompleteRegistration / InitiateCheckout /
// AddPaymentInfo / Purchase …) goes through `trackFunnel`. The gateway decides,
// once per page load, where events may go:
//
//   prod  — production build only: Meta Pixel via the page's existing fbq
//           (same calls as before, plus eventID for browser/server dedup).
//   test  — DEV build or VITE_TRACKING_MODE=test: never the production Pixel,
//           GA4 or GTM. If VITE_TEST_PIXEL_ID is set (and differs from the
//           production Pixel) events go ONLY to that pixel via fbq trackSingle;
//           otherwise console.info('[tracking:test]', …) only.
//   noop  — VITE_TRACKING_MODE=noop (or DEV without test pixel): console only.
//
// GA4 is intentionally never called from this module in test/noop: gtag() writes
// to the dataLayer shared with the production GTM container, so it cannot be
// isolated client-side. This file has no imports so it runs under `node --test`.
//
// Privacy: payloads carry first-party pseudonymous keys only (journey_id,
// registration_id, order_id, first-touch utm_*). Never names, emails, phones,
// tokens or query strings.

export const PRODUCTION_IDS = Object.freeze({ ga4: "G-GHFET5ZYF3", pixel: "800026856512330", gtm: "GTM-5NBLHJMK" });

export type TrackingMode = "prod" | "test" | "noop";
export interface TrackingEnv {
  DEV?: boolean; PROD?: boolean; MODE?: string;
  VITE_TRACKING_MODE?: string; VITE_TEST_PIXEL_ID?: string;
}
export interface TrackingConfig { mode: TrackingMode; testPixelId: string | null }

/** Fail closed: anything but a production build with no override is test/noop. */
export function resolveTrackingConfig(env: TrackingEnv | undefined): TrackingConfig {
  const e = env ?? {};
  const requested = (e.VITE_TRACKING_MODE ?? "").trim().toLowerCase();
  const isProdBuild = e.PROD === true && e.DEV !== true && e.MODE !== "test";
  const rawTest = (e.VITE_TEST_PIXEL_ID ?? "").trim();
  const testPixelId = /^\d{6,20}$/.test(rawTest) && rawTest !== PRODUCTION_IDS.pixel ? rawTest : null;
  if (requested === "noop") return { mode: "noop", testPixelId: null };
  if (requested === "test" || !isProdBuild) return testPixelId ? { mode: "test", testPixelId } : { mode: "noop", testPixelId: null };
  return { mode: "prod", testPixelId: null };
}

// ---------- event ids ----------

const EVENT_PREFIX: Record<string, string> = {
  RegisterClick: "rc", CompleteRegistration: "cr", InitiateCheckout: "ic",
  AddPaymentInfo: "api", Purchase: "pu", ViewContent: "vc",
};
const STANDARD_META_EVENTS = new Set(["ViewContent", "InitiateCheckout", "AddPaymentInfo", "CompleteRegistration", "Purchase"]);

function fnv1a(input: string, seed: number): string {
  let h = seed >>> 0;
  for (let i = 0; i < input.length; i++) { h ^= input.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, "0");
}
function prefixFor(event: string) {
  return EVENT_PREFIX[event] ?? `x${fnv1a(event, 0x811c9dc5).slice(0, 4)}`;
}
function randomId(): string {
  const c = (globalThis as { crypto?: Crypto }).crypto;
  if (c?.randomUUID) return c.randomUUID().replace(/-/g, "");
  return `${Date.now().toString(16)}${Math.random().toString(16).slice(2)}${Math.random().toString(16).slice(2)}`.slice(0, 32);
}

/**
 * Stable per event instance. Same (event, instanceKey) → same id (browser copy,
 * server copy, retries). Different event types never share an id because the
 * event name is both hashed and used as a prefix. Without a key a fresh random
 * id is returned: callers that retry must keep and pass it back.
 */
export function makeEventId(event: string, instanceKey?: string | null): string {
  const prefix = prefixFor(event);
  if (!instanceKey) return `${prefix}_${randomId()}`;
  const material = `${event}|${instanceKey}`;
  return `${prefix}_${fnv1a(material, 0x811c9dc5)}${fnv1a(material, 0x01234567)}`;
}

/**
 * Purchase may only be emitted for a server-confirmed paid order. held/pending
 * (e.g. NewebPay ATM awaiting transfer), needs_review, failed, expired or a
 * non-positive amount never qualify.
 */
export function isTrackablePurchase(r: { status?: string; paymentStatus?: string; needsReview?: boolean; amountTwd?: number | null } | null | undefined): boolean {
  return !!r && !r.needsReview && r.status === "confirmed" && r.paymentStatus === "paid"
    && typeof r.amountTwd === "number" && Number.isFinite(r.amountTwd) && r.amountTwd > 0;
}

// ---------- first-party journey / attribution ----------

export interface KeyValueStore { getItem(k: string): string | null; setItem(k: string, v: string): void }
const JOURNEY_KEY = "aiu_funnel_journey";
const KEYS_KEY = "aiu_funnel_keys";
const FIRST_TOUCH_KEY = "aiu_funnel_first_touch";
const JOURNEY_TTL_MS = 30 * 86400_000;
const FIRST_TOUCH_TTL_MS = 90 * 86400_000;
const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"] as const;

export interface FirstTouch {
  utm_source?: string; utm_medium?: string; utm_campaign?: string; utm_term?: string; utm_content?: string;
  fbclid?: string; landing_path?: string; captured_at: number;
}

function readJson<T>(store: KeyValueStore | null, key: string): T | null {
  if (!store) return null;
  try { const raw = store.getItem(key); return raw ? JSON.parse(raw) as T : null; } catch { return null; }
}
function writeJson(store: KeyValueStore | null, key: string, value: unknown) {
  if (!store) return;
  try { store.setItem(key, JSON.stringify(value)); } catch { /* storage optional */ }
}

/** Reject values that look like an email or phone number; keep a safe charset. */
export function safeAttributionValue(value: unknown, max = 150): string | undefined {
  if (typeof value !== "string") return undefined;
  const v = value.trim().slice(0, max);
  // Ad-platform numeric IDs (e.g. Meta campaign ids) stay; phone-shaped values do not.
  if (!v || v.includes("@") || /%40/i.test(v)) return undefined;
  if (/(?:^|\D)(?:\+?886[\s-]?0?9\d{2}|09\d{2})[\s-]?\d{3}[\s-]?\d{3}(?:\D|$)/.test(v) || /^\+[\d\s-]{8,18}$/.test(v)) return undefined;
  if (!/^[\p{L}\p{N} ._\-|/:+~()]+$/u.test(v)) return undefined;
  return v;
}

export function parseFirstTouch(search: string, pathname: string, now: number): FirstTouch | null {
  let params: URLSearchParams;
  try { params = new URLSearchParams(search); } catch { return null; }
  const touch: FirstTouch = { captured_at: now };
  let any = false;
  for (const k of UTM_KEYS) { const v = safeAttributionValue(params.get(k)); if (v) { touch[k] = v; any = true; } }
  const fbclid = params.get("fbclid");
  if (fbclid && /^[A-Za-z0-9_-]{1,255}$/.test(fbclid)) { touch.fbclid = fbclid; any = true; }
  if (!any) return null;
  // Path only — the query string is never stored.
  touch.landing_path = /^\/[\w\-./]{0,200}$/.test(pathname) ? pathname : "/";
  return touch;
}

export interface FunnelKeys { journey_id: string; registration_id?: string; order_id?: string }

export function createFunnelState(store: KeyValueStore | null, now: () => number = Date.now) {
  function journeyId(): string {
    const j = readJson<{ id: string; exp: number }>(store, JOURNEY_KEY);
    const t = now();
    if (j && typeof j.id === "string" && /^j_[0-9a-f]{16,40}$/.test(j.id) && j.exp > t) {
      writeJson(store, JOURNEY_KEY, { id: j.id, exp: t + JOURNEY_TTL_MS }); // sliding short TTL
      return j.id;
    }
    const id = `j_${randomId()}`;
    writeJson(store, JOURNEY_KEY, { id, exp: t + JOURNEY_TTL_MS });
    writeJson(store, KEYS_KEY, {}); // a new journey never inherits old registration/order keys
    return id;
  }
  function captureFirstTouch(search: string, pathname: string) {
    const existing = readJson<FirstTouch>(store, FIRST_TOUCH_KEY);
    if (existing && now() - existing.captured_at < FIRST_TOUCH_TTL_MS) return existing;
    const touch = parseFirstTouch(search, pathname, now());
    if (touch) writeJson(store, FIRST_TOUCH_KEY, touch);
    return touch ?? null;
  }
  function firstTouch(): FirstTouch | null {
    const t = readJson<FirstTouch>(store, FIRST_TOUCH_KEY);
    return t && now() - t.captured_at < FIRST_TOUCH_TTL_MS ? t : null;
  }
  function keys(): FunnelKeys {
    const id = journeyId();
    const k = readJson<Partial<FunnelKeys>>(store, KEYS_KEY) ?? {};
    return { journey_id: id, ...(k.registration_id ? { registration_id: k.registration_id } : {}), ...(k.order_id ? { order_id: k.order_id } : {}) };
  }
  function remember(kind: "registration_id" | "order_id", value: string | number | null | undefined) {
    if (value == null) return;
    const v = String(value);
    if (!/^[\w:.-]{1,100}$/.test(v)) return;
    journeyId();
    const k = readJson<Partial<FunnelKeys>>(store, KEYS_KEY) ?? {};
    writeJson(store, KEYS_KEY, { ...k, [kind]: v });
  }
  /** Compact first-party attribution snapshot for checkout/registration bodies. */
  function attribution() {
    const t = firstTouch();
    const out: Record<string, string> = { journey_id: journeyId() };
    if (t) for (const k of [...UTM_KEYS, "fbclid", "landing_path"] as const) { const v = t[k]; if (typeof v === "string") out[k] = v; }
    return out;
  }
  /** Latest SellCase correlation token from the URL (last touch, short TTL). Missing → no-op. */
  function captureSellcaseRef(search: string) {
    const ref = parseSellcaseRef(search);
    if (ref) writeJson(store, SELLCASE_REF_KEY, { ref, exp: now() + SELLCASE_REF_TTL_MS });
    return ref ?? null;
  }
  function sellcaseRef(): string | undefined {
    const s = readJson<{ ref?: unknown; exp?: number }>(store, SELLCASE_REF_KEY);
    return s && typeof s.exp === "number" && s.exp > now() ? safeSellcaseRef(s.ref) : undefined;
  }
  return { journeyId, captureFirstTouch, firstTouch, keys, remember, attribution, captureSellcaseRef, sellcaseRef };
}

// ---------- SellCase cross-site correlation token ----------

const SELLCASE_REF_KEY = "aiu_sellcase_ref";
const SELLCASE_REF_TTL_MS = 7 * 86400_000;
export const SELLCASE_REF_PARAMS = ["scRef", "sc_ref"] as const;

/** Opaque URL-safe token only; email/phone-shaped or all-digit values are rejected. */
export function safeSellcaseRef(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const v = value.trim();
  if (!/^[A-Za-z0-9_-]{8,128}$/.test(v) || /^\d+$/.test(v) || !safeAttributionValue(v)) return undefined;
  return v;
}
export function parseSellcaseRef(search: string): string | undefined {
  let params: URLSearchParams;
  try { params = new URLSearchParams(search); } catch { return undefined; }
  for (const k of SELLCASE_REF_PARAMS) { const v = safeSellcaseRef(params.get(k)); if (v) return v; }
  return undefined;
}

// ---------- dispatcher ----------

type Fbq = (...args: unknown[]) => void;
export interface TrackerDeps {
  config: TrackingConfig;
  state: ReturnType<typeof createFunnelState>;
  getFbq: () => Fbq | undefined;
  dedupe: KeyValueStore | null; // sessionStorage
  log: (...args: unknown[]) => void;
}
export interface TrackOptions { key?: string; eventId?: string }
export interface TrackResult { delivered: boolean; skipped?: "duplicate" | "no-transport"; eventId: string; channel: TrackingMode; payload: Record<string, unknown> }

export function createFunnelTracker(deps: TrackerDeps) {
  const sent = new Set<string>();
  let testPixelReady = false;
  return function track(event: string, params: Record<string, unknown> = {}, opts: TrackOptions = {}): TrackResult {
    const eventId = opts.eventId ?? makeEventId(event, opts.key);
    const storageKey = opts.key ? `staff-pixel:${event}:${opts.key}` : "";
    const ft = deps.state.firstTouch();
    const payload: Record<string, unknown> = {
      ...params, ...deps.state.keys(), event_id: eventId,
      ...(ft?.utm_source ? { ft_utm_source: ft.utm_source } : {}),
      ...(ft?.utm_medium ? { ft_utm_medium: ft.utm_medium } : {}),
      ...(ft?.utm_campaign ? { ft_utm_campaign: ft.utm_campaign } : {}),
    };
    const base = { eventId, channel: deps.config.mode, payload };
    if (storageKey) {
      if (sent.has(storageKey)) return { ...base, delivered: false, skipped: "duplicate" };
      try { if (deps.dedupe?.getItem(storageKey)) return { ...base, delivered: false, skipped: "duplicate" }; } catch { /* optional */ }
    }
    const markSent = () => {
      if (!storageKey) return;
      sent.add(storageKey);
      try { deps.dedupe?.setItem(storageKey, "1"); } catch { /* optional */ }
    };
    const kind = STANDARD_META_EVENTS.has(event) ? "track" : "trackCustom";
    try {
      if (deps.config.mode === "prod") {
        const fbq = deps.getFbq();
        if (typeof fbq !== "function") return { ...base, delivered: false, skipped: "no-transport" };
        fbq(kind, event, payload, { eventID: eventId });
        markSent();
        return { ...base, delivered: true };
      }
      if (deps.config.mode === "test" && deps.config.testPixelId && deps.config.testPixelId !== PRODUCTION_IDS.pixel) {
        const fbq = deps.getFbq();
        if (typeof fbq === "function") {
          if (!testPixelReady) { fbq("init", deps.config.testPixelId); testPixelReady = true; }
          // trackSingle never fans out to the production pixel initialised by index.html.
          fbq(kind === "track" ? "trackSingle" : "trackSingleCustom", deps.config.testPixelId, event, payload, { eventID: eventId });
        }
      }
      deps.log("[tracking:test]", event, payload);
      markSent();
      return { ...base, delivered: true };
    } catch {
      return { ...base, delivered: false }; // Analytics must never interrupt registration or payment.
    }
  };
}

// ---------- browser singleton ----------

function browserStore(kind: "localStorage" | "sessionStorage"): KeyValueStore | null {
  try { return typeof window !== "undefined" ? window[kind] : null; } catch { return null; }
}
const viteEnv = (import.meta as unknown as { env?: TrackingEnv }).env;
export const trackingConfig = resolveTrackingConfig(viteEnv);
export const funnelState = createFunnelState(browserStore("localStorage"));
export const trackFunnel = createFunnelTracker({
  config: trackingConfig,
  state: funnelState,
  getFbq: () => (typeof window !== "undefined" && typeof window.fbq === "function" ? window.fbq as Fbq : undefined),
  dedupe: browserStore("sessionStorage"),
  log: (...args) => { if (typeof console !== "undefined") console.info(...args); },
});

/** Call once at app start: creates journey_id and stores first-touch UTM (first-party only). */
export function initFunnelJourney() {
  if (typeof window === "undefined") return;
  funnelState.journeyId();
  funnelState.captureFirstTouch(window.location.search, window.location.pathname);
  funnelState.captureSellcaseRef(window.location.search);
}
