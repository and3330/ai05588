import type { NextFunction, Request, Response } from "express";
import { getBaseUrl } from "./base-url";
import { isProtocolPath } from "./integrations/protocolCors";

/**
 * Cross-site request guard for logged-in sessions.
 *
 * The session cookie is SameSite=None (the app runs inside iframes) and the
 * server accepts form-encoded bodies, so another website could submit a form
 * to a logged-in admin's browser and the cookie would ride along. Every
 * state-changing request that carries a session must therefore come from
 * this site itself.
 */

/** Paths a payment provider posts the shopper's browser back to; they verify their own signature. */
const PROVIDER_RETURN_PATHS = new Set([
  "/api/newebpay/return",
  "/api/newebpay/customer",
  "/api/newebpay/notify",
  "/api/ecpay/installment-return",
  "/api/ecpay/installment-notify",
]);

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function originOf(value: string | undefined): string | null {
  if (!value) return null;
  try { return new URL(value).origin; } catch { return null; }
}

export type CsrfCheckInput = {
  method: string;
  path: string;
  hasSession: boolean;
  origin?: string;
  referer?: string;
  /** Host the browser addressed (after the trusted proxy). */
  host?: string;
  allowedOrigins: Array<string | null | undefined>;
};

/** True when the request must be refused. */
export function isCrossSiteWrite(input: CsrfCheckInput): boolean {
  if (SAFE_METHODS.has(input.method.toUpperCase())) return false;
  if (!input.hasSession) return false;
  if (PROVIDER_RETURN_PATHS.has(input.path.replace(/\/+$/, "")) || isProtocolPath(input.path)) return false;
  const source = originOf(input.origin) ?? originOf(input.referer);
  if (!source) return true;
  const allowed = new Set(input.allowedOrigins.map((value) => originOf(value ?? undefined)).filter(Boolean));
  if (allowed.has(source)) return false;
  // Same host the browser is talking to (covers preview domains and www/apex setups).
  return !input.host || new URL(source).host.toLowerCase() !== input.host.toLowerCase();
}

export function csrfGuard(req: Request, res: Response, next: NextFunction) {
  const refused = isCrossSiteWrite({
    method: req.method,
    path: req.path,
    hasSession: Boolean(req.session?.userId),
    origin: req.get("origin"),
    referer: req.get("referer"),
    host: req.get("x-forwarded-host")?.split(",")[0]?.trim() || req.get("host"),
    allowedOrigins: [getBaseUrl(), process.env.CORS_ORIGIN],
  });
  if (refused) {
    console.warn(`CSRF guard refused ${req.method} ${req.path} from ${req.get("origin") || req.get("referer") || "unknown origin"}`);
    res.status(403).json({ message: "拒絕跨站請求，請重新整理頁面後再試" });
    return;
  }
  next();
}
