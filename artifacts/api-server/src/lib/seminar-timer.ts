import crypto from "node:crypto";
import type { Request, Response } from "express";

const COOKIE_NAME = "seminar_timer";

// 全站統一的優惠截止時間（台北時間 2026/8/16 23:59:59）。
// 8/17 起課程調漲為 NT$9,800。前端 CountdownTimer 倒數到同一個期限。
export const SEMINAR_DEADLINE_MS = new Date("2026-08-16T23:59:59+08:00").getTime();
export const SEMINAR_TIMER_DURATION_MS = (24 + 15) * 60 * 60 * 1000;
export const SEMINAR_BASE_PRICE = 6888;
export const SEMINAR_EXPIRED_PRICE = 9800;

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

// 到期改為全站固定日曆期限（不再看個人 cookie）：8/16 23:59:59 台北時間之後
// 一律視為到期，價格調漲為 SEMINAR_EXPIRED_PRICE。簽章 cookie 保留不影響判斷。
export function isSeminarExpired(_req: Request): boolean {
  return Date.now() > SEMINAR_DEADLINE_MS;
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
  const remainingMs = Math.max(0, SEMINAR_DEADLINE_MS - Date.now());
  return {
    startMs: start,
    durationMs: SEMINAR_TIMER_DURATION_MS,
    remainingMs,
    expired: isSeminarExpired(req),
    basePrice: seminarBasePrice(req),
  };
}
