import { Router } from "express";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { bearer } from "./mcp-oauth";
import { createMcpServer } from "../lib/integrations/mcp-tools";
import { IntegrationError, limit, origin, route } from "../lib/integrations/security";

const router = Router();
router.all("/mcp", route(async (req, res) => {
  const base = origin();
  res.set("Cache-Control", "no-store");
  const requestOrigin = req.get("origin");
  const allowed = [base, ...(process.env.MCP_ALLOWED_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean)];
  if (requestOrigin && !allowed.includes(requestOrigin)) throw new IntegrationError(403, "拒絕跨站 MCP 請求");
  await limit(`mcp-ip:${req.ip}`, 120);
  let user;
  try { user = await bearer(req); }
  catch (e) {
    if (e instanceof IntegrationError && e.status === 401) {
      res.set("WWW-Authenticate", `Bearer error="invalid_token", resource_metadata="${base}/.well-known/oauth-protected-resource/mcp"`);
      res.status(401).json({ error: "invalid_token" });
      return;
    }
    throw e;
  }
  await limit(`mcp-grant:${user.grantId}`, 60);
  if (req.method !== "POST") { res.set("Allow", "POST").status(405).end(); return; }
  // Stateless Streamable HTTP: JSON responses, no cross-user session IDs/SSE queues.
  const server = createMcpServer(user);
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  res.on("close", () => { void transport.close(); void server.close(); });
  await server.connect(transport);
  await transport.handleRequest(req, res, req.body);
}));
export default router;
