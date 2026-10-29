import type { RequestHandler } from "express";

export function isProtocolPath(path: string) {
  return path === "/mcp" || path === "/mcp/" ||
    path === "/oauth" || path.startsWith("/oauth/") ||
    path.startsWith("/.well-known/");
}

// Public discovery and Bearer-token transport; never enable cross-origin cookies.
// Authorization consent still requires the existing same-origin CSRF checks.
export const protocolCors: RequestHandler = (req, res, next) => {
  if (!isProtocolPath(req.path)) { next(); return; }
  res.set({
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type, Mcp-Session-Id, Mcp-Protocol-Version",
    "Access-Control-Expose-Headers": "Mcp-Session-Id, WWW-Authenticate",
  });
  if (req.method === "OPTIONS") { res.status(204).end(); return; }
  next();
};
