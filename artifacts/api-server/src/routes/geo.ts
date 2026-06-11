import { Router, type IRouter, type Request } from "express";
import geoip from "geoip-lite";

const router: IRouter = Router();

function getClientIp(req: Request): string | null {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.length > 0) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return normalizeIp(first);
  }
  if (req.ip) return normalizeIp(req.ip);
  return null;
}

function normalizeIp(ip: string): string {
  // Express / Node represent IPv4-mapped IPv6 addresses as "::ffff:1.2.3.4".
  return ip.replace(/^::ffff:/, "");
}

// GET /api/geo -> { country: "SG" | "MY" | ... | null }
// Best-effort IP geolocation for currency selection on public landing pages.
router.get("/geo", (req, res) => {
  const ip = getClientIp(req);
  let country: string | null = null;
  if (ip) {
    const lookup = geoip.lookup(ip);
    country = lookup?.country ?? null;
  }
  res.json({ country });
});

export default router;
