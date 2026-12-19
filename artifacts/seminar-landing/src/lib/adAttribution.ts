// Ad attribution for SellCase registrations (utm_*, fbclid, fbc, fbp).
//
// Stored first-party only, never customer data:
// - first touch: localStorage `aiu_ad_first_touch`, kept 90 days, not overwritten while valid;
// - this visit:  sessionStorage `aiu_ad_visit_touch`, the latest ad parameters seen in this tab.
// Priority when registering: current URL > this visit > first touch (≤ 90 days). The chosen
// values override utm_* already present in the admin-configured registration URL.
// fbc = `_fbc` cookie, else built from the chosen fbclid as fb.1.<ms>.<fbclid>; fbp = `_fbp` cookie.
// This file has no imports so it runs under `node --test`.

export const AD_TOUCH_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid"] as const;
export const AD_ATTRIBUTION_KEYS = [...AD_TOUCH_KEYS, "fbc", "fbp"] as const;
export type AdTouchKey = (typeof AD_TOUCH_KEYS)[number];
export type AdAttributionKey = (typeof AD_ATTRIBUTION_KEYS)[number];
export type AdTouch = Partial<Record<AdTouchKey, string>> & { captured_at: number };
export type AdAttribution = Partial<Record<AdAttributionKey, string>>;

export interface KeyValueStore { getItem(key: string): string | null; setItem(key: string, value: string): void }
export interface AdAttributionDeps {
  search: string;
  cookie: string;
  local: KeyValueStore | null;
  session: KeyValueStore | null;
  now: number;
}

export const FIRST_TOUCH_KEY = "aiu_ad_first_touch";
export const VISIT_TOUCH_KEY = "aiu_ad_visit_touch";
export const FIRST_TOUCH_TTL_MS = 90 * 86_400_000;
const MAX = 255;

function cleanUtm(value: string | null): string | undefined {
  if (!value) return undefined;
  const v = Array.from(value.trim()).slice(0, MAX).join("").trim();
  return v && !/[\u0000-\u001f\u007f<>"'`\\]/.test(v) ? v : undefined;
}
const cleanFbclid = (value: string | null | undefined) =>
  value && value.length <= MAX && /^[A-Za-z0-9_-]+$/.test(value) ? value : undefined;

/** Ad parameters from a query string, or null when it has none. */
export function parseAdTouch(search: string, now: number): AdTouch | null {
  let params: URLSearchParams;
  try { params = new URLSearchParams(search); } catch { return null; }
  const touch: AdTouch = { captured_at: now };
  let any = false;
  for (const key of AD_TOUCH_KEYS) {
    const value = key === "fbclid" ? cleanFbclid(params.get(key)) : cleanUtm(params.get(key));
    if (value) { touch[key] = value; any = true; }
  }
  return any ? touch : null;
}

function read(store: KeyValueStore | null, key: string): AdTouch | null {
  try {
    const raw = store?.getItem(key);
    const parsed = raw ? JSON.parse(raw) as AdTouch : null;
    return parsed && typeof parsed === "object" && Number.isFinite(parsed.captured_at) ? parsed : null;
  } catch { return null; }
}
function write(store: KeyValueStore | null, key: string, touch: AdTouch) {
  try { store?.setItem(key, JSON.stringify(touch)); } catch { /* storage optional */ }
}

/** Call on page load: remembers this visit's ad parameters and, if none is kept yet, the first touch. */
export function captureAdTouch(deps: AdAttributionDeps = browserDeps()) {
  const touch = parseAdTouch(deps.search, deps.now);
  if (!touch) return;
  write(deps.session, VISIT_TOUCH_KEY, touch);
  const first = read(deps.local, FIRST_TOUCH_KEY);
  if (!first || deps.now - first.captured_at >= FIRST_TOUCH_TTL_MS) write(deps.local, FIRST_TOUCH_KEY, touch);
}

export function readCookie(cookie: string, name: string): string | undefined {
  for (const part of cookie.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) {
      try { return decodeURIComponent(rest.join("=")); } catch { return undefined; }
    }
  }
  return undefined;
}

/** The attribution to send with a registration (empty object when there is none). */
export function currentAdAttribution(deps: AdAttributionDeps = browserDeps()): AdAttribution {
  const first = read(deps.local, FIRST_TOUCH_KEY);
  const touch = parseAdTouch(deps.search, deps.now) ?? read(deps.session, VISIT_TOUCH_KEY)
    ?? (first && deps.now - first.captured_at < FIRST_TOUCH_TTL_MS ? first : null);
  const out: AdAttribution = {};
  if (touch) {
    for (const key of AD_TOUCH_KEYS) {
      const value = key === "fbclid" ? cleanFbclid(touch[key]) : cleanUtm(touch[key] ?? null);
      if (value) out[key] = value;
    }
  }
  const fbc = readCookie(deps.cookie, "_fbc");
  if (fbc && fbc.length <= MAX && /^fb\.\d\.\d{10,13}\.[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)?$/.test(fbc)) out.fbc = fbc;
  else if (out.fbclid && touch) {
    const built = `fb.1.${Math.round(touch.captured_at)}.${out.fbclid}`;
    if (built.length <= MAX) out.fbc = built;
  }
  const fbp = readCookie(deps.cookie, "_fbp");
  if (fbp && /^fb\.\d\.\d{10,13}\.\d{1,25}$/.test(fbp)) out.fbp = fbp;
  return out;
}

/** Sets every attribution value on the URL; values present override the URL's own utm_*. */
export function withAdAttribution(url: URL, attribution: AdAttribution): URL {
  for (const key of AD_ATTRIBUTION_KEYS) {
    const value = attribution[key];
    if (value) url.searchParams.set(key, value);
  }
  return url;
}

function browserDeps(): AdAttributionDeps {
  const store = (kind: "localStorage" | "sessionStorage") => { try { return window[kind]; } catch { return null; } };
  let cookie = "";
  try { cookie = document.cookie; } catch { /* cookies blocked */ }
  return { search: window.location.search, cookie, local: store("localStorage"), session: store("sessionStorage"), now: Date.now() };
}
