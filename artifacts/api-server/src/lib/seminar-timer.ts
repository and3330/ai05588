import crypto from "node:crypto";
import type { Request, Response } from "express";

const COOKIE_NAME = "seminar_timer";

// 24h + 15h urgency window — mirrors the seminar-landing checkout display timer.
export const SEMINAR_TIMER_DURATION_MS = (24 + 15) * 60 * 60 * 1000;
export const SEMINAR_BASE_PRICE = 6888;
export const SEMINAR_EXPIRED_PRICE = 6988;

function secret(): string {
  return process.env.SESSION_SECRET || "dev-only-fallback-secret";
}

function sign(startMs: number): string {
  const mac = crypto.createHmac("sha256", secret()).update(String(startMs)).digest("base64url");
  return `${startMs}.${mac}`;
}

function verify(value: string | undefined): number | null {
  if (!value) return null;
  const dot = value.lastIndexOf(".");
  if (dot <= 0) return null;
  const startStr = value.slice(0, dot);
  const mac = value.slice(dot + 1);
  const startMs = Number(startStr);
  if (!Number.isFinite(startMs) || startMs <= 0) return null;
  const expected = crypto.createHmac("sha256", secret()).update(startStr).digest("base64url");
  const a = Buffer.from(mac);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return null;
  if (!crypto.timingSafeEqual(a, b)) return null;
  return startMs;
}

function readCookie(req: Request): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (k === COOKIE_NAME) return decodeURIComponent(part.slice(idx + 1).trim());
  }
  return undefined;
}

// Read the signed start timestamp from the request cookie; returns null if the
// cookie is absent or forged. Never trusts the request body.
export function getSeminarStart(req: Request): number | null {
  return verify(readCookie(req));
}

// Whether the seminar urgency window has elapsed for this visitor, decided
// purely from the signed server cookie. A missing/forged cookie counts as NOT
// expired, so a tampering client can never push the price below the 6888 base —
// at worst it looks like a brand-new visitor (who legitimately pays 6888).
export function isSeminarExpired(req: Request): boolean {
  const start = getSeminarStart(req);
  if (start === null) return false;
  return Date.now() - start >= SEMINAR_TIMER_DURATION_MS;
}

export function seminarBasePrice(req: Request): number {
  return isSeminarExpired(req) ? SEMINAR_EXPIRED_PRICE : SEMINAR_BASE_PRICE;
}

// Ensure the visitor has a signed start cookie, setting one (now) on first
// visit, and return the authoritative timer state for the client to render.
export function ensureSeminarTimer(req: Request, res: Response) {
  let start = getSeminarStart(req);
  if (start === null) {
    start = Date.now();
    res.cookie(COOKIE_NAME, sign(start), {
      httpOnly: true,
      secure: true,
      sameSite: "none",
      maxAge: 30 * 24 * 60 * 60 * 1000,
      path: "/",
    });
  }
  const remainingMs = Math.max(0, SEMINAR_TIMER_DURATION_MS - (Date.now() - start));
  return {
    startMs: start,
    durationMs: SEMINAR_TIMER_DURATION_MS,
    remainingMs,
    expired: remainingMs <= 0,
    basePrice: remainingMs <= 0 ? SEMINAR_EXPIRED_PRICE : SEMINAR_BASE_PRICE,
  };
}
