import crypto from "crypto";
import { getBaseUrl } from "./base-url";

/** Google and LINE sign-in: the provider side. Accounts are handled in routes/social-auth.ts. */

export type Provider = "google" | "line";
export const PROVIDERS: Provider[] = ["google", "line"];
export const isProvider = (value: unknown): value is Provider => value === "google" || value === "line";

export type SocialProfile = {
  provider: Provider;
  subject: string;
  name: string;
  /** Only set when the provider itself is sure this person owns the address today. */
  trustedEmail: string | null;
};

// LINE Login is a different channel from the official account's messaging channel
// (LINE_CHANNEL_SECRET), so it has its own names.
export function credentials(provider: Provider): { id: string; secret: string } | null {
  const id = (provider === "google" ? process.env.GOOGLE_LOGIN_CLIENT_ID : process.env.LINE_LOGIN_CHANNEL_ID)?.trim();
  const secret = (provider === "google" ? process.env.GOOGLE_LOGIN_CLIENT_SECRET : process.env.LINE_LOGIN_CHANNEL_SECRET)?.trim();
  return id && secret ? { id, secret } : null;
}

export const callbackUrl = (provider: Provider) => `${getBaseUrl()}/api/auth/${provider}/callback`;

export const DASHBOARD = "/student-portal/dashboard";
const RETURN_PATHS = new Set(["/physical-classes/checkout", "/physical-classes/register", "/oauth/authorize"]);

/** Same rule as the password login page: only these pages may receive someone after signing in. */
export function safeReturnTo(value: unknown): string {
  if (typeof value !== "string" || !value) return DASHBOARD;
  try {
    const base = "https://site.invalid";
    const target = new URL(value, base);
    return target.origin === base && RETURN_PATHS.has(target.pathname) ? target.pathname + target.search : DASHBOARD;
  } catch {
    return DASHBOARD;
  }
}

// ── The trip to the provider and back ────────────────────────────────────────
// Kept in a signed cookie, so that showing the login page does not store a session.

export type Trip = { provider: Provider; state: string; nonce: string; returnTo: string; expiresAt: number };
export const TRIP_MS = 60 * 60_000;

const secret = () => process.env.SESSION_SECRET || "dev-only-fallback-secret";
const sign = (body: string) => crypto.createHmac("sha256", secret()).update(`social-login:${body}`).digest("base64url");
const same = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

/** A retried trip is marked in its state, so a browser that keeps no cookies is not sent around forever. */
export const isRetryState = (state: unknown) => typeof state === "string" && state.startsWith("r.");

export function newTrip(provider: Provider, returnTo: string, retry = false): Trip {
  return {
    provider,
    state: (retry ? "r." : "") + crypto.randomBytes(24).toString("base64url"),
    nonce: crypto.randomBytes(24).toString("base64url"),
    returnTo,
    expiresAt: Date.now() + TRIP_MS,
  };
}

export function sealTrip(trip: Trip): string {
  const body = Buffer.from(JSON.stringify(trip)).toString("base64url");
  return `${body}.${sign(body)}`;
}

export function openTrip(sealed: string | undefined, provider: Provider, state: unknown): Trip | null {
  const [body, mac] = (sealed ?? "").split(".");
  if (!body || !mac || !same(mac, sign(body))) return null;
  try {
    const trip = JSON.parse(Buffer.from(body, "base64url").toString()) as Trip;
    if (trip.provider !== provider || trip.expiresAt < Date.now()) return null;
    return typeof state === "string" && same(state, trip.state) ? trip : null;
  } catch {
    return null;
  }
}

export function authorizeUrl(trip: Trip): string {
  const app = credentials(trip.provider);
  if (!app) throw new Error(`${trip.provider} login is not configured`);
  const google = trip.provider === "google";
  const url = new URL(google ? "https://accounts.google.com/o/oauth2/v2/auth" : "https://access.line.me/oauth2/v2.1/authorize");
  const params: Record<string, string> = {
    response_type: "code",
    client_id: app.id,
    redirect_uri: callbackUrl(trip.provider),
    scope: google ? "openid email profile" : "openid profile",
    state: trip.state,
    nonce: trip.nonce,
  };
  if (google) params.prompt = "select_account";
  // LINE's automatic login can come back in another browser; the second try stays in this one.
  else if (isRetryState(trip.state)) params.disable_auto_login = "true";
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  return url.toString();
}

async function postForm(url: string, form: Record<string, string>): Promise<Record<string, unknown>> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(form).toString(),
    signal: AbortSignal.timeout(10_000),
  });
  // Neither the code nor the reply may reach the log: both can sign someone in.
  if (!res.ok) throw new Error(`${new URL(url).host} answered ${res.status}`);
  return (await res.json()) as Record<string, unknown>;
}

type Claims = Record<string, unknown>;

/** Checks an ID token's contents. Its origin is already certain: it came straight from the provider over HTTPS. */
export function profileFromClaims(provider: Provider, claims: Claims, expected: { audience: string; nonce: string }): SocialProfile {
  const issuers = provider === "google" ? ["https://accounts.google.com", "accounts.google.com"] : ["https://access.line.me"];
  if (!issuers.includes(String(claims.iss))) throw new Error("ID token: wrong issuer");
  if (claims.aud !== expected.audience) throw new Error("ID token: wrong audience");
  if (typeof claims.exp !== "number" || claims.exp * 1000 <= Date.now()) throw new Error("ID token: expired");
  if (claims.nonce !== expected.nonce) throw new Error("ID token: wrong nonce");
  if (typeof claims.sub !== "string" || !claims.sub) throw new Error("ID token: no subject");

  let trustedEmail: string | null = null;
  if (provider === "google" && claims.email_verified === true && typeof claims.email === "string") {
    const email = claims.email.trim().toLowerCase();
    // Google runs Gmail and Workspace mailboxes. Any other address was only checked once,
    // possibly years ago, so its owner still has to enter a code from the mailbox.
    if (email.endsWith("@gmail.com") || (typeof claims.hd === "string" && claims.hd)) trustedEmail = email;
  }
  return { provider, subject: claims.sub, name: typeof claims.name === "string" ? claims.name.trim().slice(0, 80) : "", trustedEmail };
}

export async function fetchProfile(trip: Trip, code: string): Promise<SocialProfile> {
  const app = credentials(trip.provider);
  if (!app) throw new Error(`${trip.provider} login is not configured`);
  const google = trip.provider === "google";
  const token = await postForm(google ? "https://oauth2.googleapis.com/token" : "https://api.line.me/oauth2/v2.1/token", {
    grant_type: "authorization_code",
    code,
    redirect_uri: callbackUrl(trip.provider),
    client_id: app.id,
    client_secret: app.secret,
  });
  if (typeof token.id_token !== "string") throw new Error(`${trip.provider}: no ID token`);
  const claims = google
    ? (JSON.parse(Buffer.from(token.id_token.split(".")[1] ?? "", "base64url").toString()) as Claims)
    : await postForm("https://api.line.me/oauth2/v2.1/verify", { id_token: token.id_token, client_id: app.id, nonce: trip.nonce });
  return profileFromClaims(trip.provider, claims, { audience: app.id, nonce: trip.nonce });
}

// ── Email codes ──────────────────────────────────────────────────────────────

export const CODE_MS = 10 * 60_000;
export const CODE_ATTEMPTS = 5;
export const newCode = () => String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
export const hashCode = (email: string, code: string) => crypto.createHmac("sha256", secret()).update(`email-code:${email}:${code}`).digest("hex");
