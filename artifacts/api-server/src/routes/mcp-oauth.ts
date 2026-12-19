import { Router, type Request } from "express";
import { pool } from "@workspace/db";
import { authorizationPageCsp } from "../lib/integrations/oauth-consent-policy";
import { actor, audit, challenge, equal, escapeHtml, hash, httpsUrl, IntegrationError, limit, origin, random, route } from "../lib/integrations/security";

declare module "express-session" {
  interface SessionData {
    mcpConsent?: { userId: number; clientId: string; redirectUri: string; challenge: string; state: string; scope: string; nonce: string; expires: number };
  }
}
const router = Router();
const scopes = ["courses:read", "cohorts:read", "cohorts:draft", "orders:read", "forum:read", "forum:draft", "finance:read", "finance:write", "lessons:read", "lessons:write"];
export const roleScopes = (role: string) => role === "admin" ? scopes : ["orders:read"];
const resource = () => `${origin()}/mcp`;

function metadata() {
  const base = origin();
  return { issuer: base, authorization_endpoint: `${base}/oauth/authorize`, token_endpoint: `${base}/oauth/token`,
    registration_endpoint: `${base}/oauth/register`, revocation_endpoint: `${base}/oauth/revoke`,
    response_types_supported: ["code"], grant_types_supported: ["authorization_code", "refresh_token"],
    token_endpoint_auth_methods_supported: ["none", "client_secret_post"], code_challenge_methods_supported: ["S256"],
    scopes_supported: scopes };
}
router.get("/.well-known/oauth-authorization-server", route(async (_req, res) => { res.json(metadata()); }));
for (const path of ["/.well-known/oauth-protected-resource", "/.well-known/oauth-protected-resource/mcp"]) {
  router.get(path, route(async (_req, res) => { res.json({ resource: resource(), authorization_servers: [origin()], scopes_supported: scopes, bearer_methods_supported: ["header"] }); }));
}

export function validRedirect(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2000 || /[\s\\]/.test(value)) return false;
  try {
    const u = new URL(value);
    if (value.includes("#") || u.username || u.password) return false;
    if (u.protocol === "https:") return true;
    if (u.protocol === "http:") return ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
    // Native application callbacks are allowed, not executable/browser/file URLs.
    return !["javascript:", "data:", "vbscript:", "file:", "blob:", "about:", "ftp:", "ftps:"].includes(u.protocol);
  } catch { return false; }
}
async function authenticateClient(body: Record<string, unknown>) {
  if (typeof body.client_id !== "string") return false;
  const { rows: [client] } = await pool.query("SELECT token_endpoint_auth_method,client_secret_hash FROM mcp_clients WHERE id=$1", [body.client_id]);
  if (!client) return false;
  if (client.token_endpoint_auth_method === "none") return body.client_secret === undefined;
  return client.token_endpoint_auth_method === "client_secret_post" &&
    typeof body.client_secret === "string" && typeof client.client_secret_hash === "string" &&
    equal(hash(body.client_secret), client.client_secret_hash);
}
router.post("/oauth/register", route(async (req, res) => {
  origin();
  await limit(`register:${req.ip}`, 10, 3600);
  await limit("register:global", 500, 86400);
  const b = req.body;
  if (!b || !Array.isArray(b.redirect_uris) || !b.redirect_uris.length || b.redirect_uris.length > 5 ||
      !b.redirect_uris.every(validRedirect) || (b.token_endpoint_auth_method !== undefined && !["none", "client_secret_post"].includes(b.token_endpoint_auth_method)) ||
      (b.grant_types && (!Array.isArray(b.grant_types) || b.grant_types.some((x: string) => !["authorization_code", "refresh_token"].includes(x)))) ||
      (b.response_types && JSON.stringify(b.response_types) !== '["code"]')) {
    res.status(400).json({ error: "invalid_client_metadata" }); return;
  }
  const name = typeof b.client_name === "string" ? b.client_name.trim().slice(0, 100) : "MCP application";
  const id = random();
  const method = b.token_endpoint_auth_method ?? "none";
  const secret = method === "client_secret_post" ? random() : null;
  await pool.query("INSERT INTO mcp_clients(id,name,redirect_uris,token_endpoint_auth_method,client_secret_hash) VALUES($1,$2,$3,$4,$5)",
    [id, name, JSON.stringify(b.redirect_uris), method, secret ? hash(secret) : null]);
  await audit(null, id, "client.register", "success");
  res.set("Cache-Control", "no-store").status(201).json({ client_id: id, client_name: name, redirect_uris: b.redirect_uris,
    ...(secret ? { client_secret: secret, client_secret_expires_at: 0 } : {}),
    token_endpoint_auth_method: method, grant_types: ["authorization_code", "refresh_token"], response_types: ["code"] });
}));
router.get("/oauth/authorize", route(async (req, res) => {
  res.set({ "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", "X-Frame-Options": "DENY",
    "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'" });
  origin();
  await limit(`authorize:${req.ip}`, 60);
  const q = req.query;
  const { rows: [client] } = await pool.query("SELECT * FROM mcp_clients WHERE id=$1", [String(q.client_id || "")]);
  if (!client || typeof q.redirect_uri !== "string" || !client.redirect_uris.includes(q.redirect_uri)) {
    throw new IntegrationError(400, "無效的應用或回呼網址");
  }
  if (q.response_type !== "code" || q.code_challenge_method !== "S256" ||
      typeof q.code_challenge !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(q.code_challenge) ||
      typeof q.state !== "string" || !q.state.length || q.state.length > 500 ||
      q.resource !== resource()) throw new IntegrationError(400, "需要授權碼、S256 PKCE、state 與正確的 resource");
  // Permit the verified callback redirect after the same-origin consent POST.
  res.set("Content-Security-Policy", authorizationPageCsp(q.redirect_uri));
  if (!req.session.userId) {
    res.redirect(`/student-portal/login?returnTo=${encodeURIComponent(req.originalUrl)}`); return;
  }
  const user = await actor(req.session.userId);
  const allowed = roleScopes(user.role);
  const requested = typeof q.scope === "string" ? q.scope.split(" ").filter(Boolean) : allowed;
  if (!requested.length || requested.some(s => !allowed.includes(s))) throw new IntegrationError(403, "要求的權限超過此帳號可授權範圍");
  const nonce = random();
  req.session.mcpConsent = { userId: user.id, clientId: client.id, redirectUri: q.redirect_uri, challenge: q.code_challenge,
    state: q.state, scope: [...new Set(requested)].join(" "), nonce: hash(nonce), expires: Date.now() + 600000 };
  await new Promise<void>((resolve, reject) => req.session.save(e => e ? reject(e) : resolve()));
  const labels: Record<string, string> = { "courses:read": "查閱課程", "cohorts:read": "查閱梯次與遮罩報名資料", "cohorts:draft": "建立／編輯草稿梯次（不可上架）", "orders:read": "查閱訂單與購買（不可修改金流）", "forum:read": "查閱留言", "forum:draft": "擬定回覆草稿（需管理員確認）", "finance:read": "查閱支出記錄、按課程損益與廣告 ROAS", "finance:write": "新增支出記錄（如每日廣告費；不能修改或刪除）", "lessons:read": "查閱課程單元", "lessons:write": "新增／修改課程單元（新單元一律未解鎖；不能解鎖、公開或刪除）" };
  res.type("html").send(`<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>授權應用｜AI大學</title>
    <style>body{font:16px system-ui;background:#f7f5fc;color:#211f30;margin:0;padding:24px}main{max-width:560px;margin:6vh auto;background:white;padding:32px;border-radius:20px}li{margin:14px 0}button{padding:14px 24px;margin:8px;border:1px solid #6740ba;border-radius:8px;cursor:pointer}button:focus-visible{outline:3px solid #4930aa}button[value=allow]{background:#6035b1;color:white}</style>
    <main><h1>授權應用程式</h1><h2>${escapeHtml(client.name)}</h2><p>這是第三方應用，請確認你信任此應用。授權不包含退款、刪除、金流修改或直接發文。</p>
    <p>回呼網址：${escapeHtml(q.redirect_uri)}</p><ul>${requested.map(s => `<li>${escapeHtml(labels[s])}</li>`).join("")}</ul>
    <p>Email、電話預設遮罩。可隨時到「已授權的應用」撤銷。</p>
    <form method="post" action="/oauth/authorize"><input type="hidden" name="nonce" value="${nonce}"><button name="decision" value="deny">取消</button><button name="decision" value="allow">確認授權</button></form></main></html>`);
}));
router.post("/oauth/authorize", route(async (req, res) => {
  const user = await actor(req.session.userId);
  const p = req.session.mcpConsent;
  // Session-bound, one-use synchronizer token; Origin/Referer can be stripped by native clients.
  if (!p || p.userId !== user.id || p.expires < Date.now() || typeof req.body?.nonce !== "string" || !equal(p.nonce, hash(req.body.nonce))) throw new IntegrationError(403, "授權已過期，請重新開始");
  delete req.session.mcpConsent;
  await new Promise<void>((resolve, reject) => req.session.save(e => e ? reject(e) : resolve()));
  const redirect = new URL(p.redirectUri); redirect.searchParams.set("state", p.state);
  if (req.body.decision !== "allow") {
    redirect.searchParams.set("error", "access_denied"); res.redirect(redirect.href); return;
  }
  if (p.scope.split(" ").some(s => !roleScopes(user.role).includes(s))) throw new IntegrationError(403, "帳號權限已變更");
  const id = random(), code = random(), conn = await pool.connect();
  try {
    await conn.query("BEGIN");
    await conn.query("INSERT INTO mcp_grants(id,client_id,user_id,scope) VALUES($1,$2,$3,$4)", [id, p.clientId, user.id, p.scope]);
    await conn.query("INSERT INTO mcp_codes(hash,grant_id,redirect_uri,challenge,resource,expires_at) VALUES($1,$2,$3,$4,$5,now()+interval '10 minutes')",
      [hash(code), id, p.redirectUri, p.challenge, resource()]);
    await conn.query("INSERT INTO integration_audit(user_id,client_id,action,outcome) VALUES($1,$2,'oauth.authorize','success')", [user.id, p.clientId]);
    await conn.query("COMMIT");
  } catch (e) { await conn.query("ROLLBACK"); throw e; } finally { conn.release(); }
  redirect.searchParams.set("code", code);
  res.set("Cache-Control", "no-store").redirect(redirect.href);
}));

router.post("/oauth/token", route(async (req, res) => {
  res.set("Cache-Control", "no-store");
  await limit(`token:${req.ip}`, 30);
  const b = req.body || {};
  if (!["authorization_code", "refresh_token"].includes(b.grant_type)) { res.status(400).json({ error: "unsupported_grant_type" }); return; }
  if (b.resource !== resource() || typeof b.client_id !== "string") { res.status(400).json({ error: "invalid_target" }); return; }
  if (!await authenticateClient(b)) { res.status(401).json({ error: "invalid_client" }); return; }
  const conn = await pool.connect();
  let result: Record<string, unknown> | null = null;
  try {
    await conn.query("BEGIN");
    let grantId: string | undefined;
    if (b.grant_type === "authorization_code") {
      if (typeof b.code !== "string" || typeof b.code_verifier !== "string" || !/^[A-Za-z0-9._~-]{43,128}$/.test(b.code_verifier)) throw new IntegrationError(400, "invalid_grant");
      const { rows: [c] } = await conn.query("SELECT * FROM mcp_codes WHERE hash=$1 AND expires_at>now() FOR UPDATE", [hash(b.code)]);
      if (!c || c.redirect_uri !== b.redirect_uri || c.resource !== b.resource || !equal(challenge(b.code_verifier), c.challenge)) throw new IntegrationError(400, "invalid_grant");
      grantId = c.grant_id;
      await conn.query("DELETE FROM mcp_codes WHERE hash=$1", [hash(b.code)]);
    } else {
      if (typeof b.refresh_token !== "string") throw new IntegrationError(400, "invalid_grant");
      const { rows: [t] } = await conn.query("SELECT t.*,g.client_id FROM mcp_tokens t JOIN mcp_grants g ON g.id=t.grant_id WHERE t.hash=$1 AND t.kind='refresh' FOR UPDATE OF t", [hash(b.refresh_token)]);
      if (!t || t.client_id !== b.client_id || new Date(t.expires_at).getTime() <= Date.now()) throw new IntegrationError(400, "invalid_grant");
      if (t.used_at) {
        await conn.query("UPDATE mcp_grants SET revoked_at=now() WHERE id=$1", [t.grant_id]);
        await conn.query("COMMIT");
        res.status(400).json({ error: "invalid_grant" }); return;
      }
      grantId = t.grant_id;
      await conn.query("UPDATE mcp_tokens SET used_at=now() WHERE hash=$1", [hash(b.refresh_token)]);
    }
    const { rows: [g] } = await conn.query("SELECT * FROM mcp_grants WHERE id=$1 AND client_id=$2 AND revoked_at IS NULL FOR UPDATE", [grantId, b.client_id]);
    if (!g) throw new IntegrationError(400, "invalid_grant");
    const user = await actor(g.user_id);
    if (g.scope.split(" ").some((s: string) => !roleScopes(user.role).includes(s))) throw new IntegrationError(400, "invalid_grant");
    const access = random(), refresh = random();
    await conn.query("INSERT INTO mcp_tokens(hash,grant_id,kind,expires_at) VALUES($1,$2,'access',now()+interval '15 minutes'),($3,$2,'refresh',now()+interval '30 days')", [hash(access), g.id, hash(refresh)]);
    await conn.query("INSERT INTO integration_audit(user_id,client_id,action,outcome) VALUES($1,$2,'oauth.token','success')", [g.user_id, g.client_id]);
    result = { access_token: access, refresh_token: refresh, token_type: "Bearer", expires_in: 900, scope: g.scope };
    await conn.query("COMMIT");
  } catch (e) {
    await conn.query("ROLLBACK");
    if (e instanceof IntegrationError) { res.status(400).json({ error: "invalid_grant" }); return; }
    throw e;
  } finally { conn.release(); }
  res.json(result);
}));
router.post("/oauth/revoke", route(async (req, res) => {
  await limit(`revoke:${req.ip}`, 30);
  if (!await authenticateClient(req.body || {})) { res.status(401).json({ error: "invalid_client" }); return; }
  if (typeof req.body.token === "string" && typeof req.body.client_id === "string") {
    await pool.query(`UPDATE mcp_grants SET revoked_at=now() WHERE client_id=$1 AND id IN(SELECT grant_id FROM mcp_tokens WHERE hash=$2)`, [req.body.client_id, hash(req.body.token)]);
  }
  res.status(200).end();
}));

export async function bearer(req: Request) {
  const presented = req.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  const adminKey = process.env.MCP_ADMIN_API_KEY;
  // Hash both sides to fixed-length buffers before constant-time comparison.
  // Configuration is read per request: old keys stop matching after runtime reload.
  if (presented && adminKey && adminKey.length >= 43 && equal(hash(presented), hash(adminKey))) {
    const configuredId = process.env.MCP_ADMIN_USER_ID;
    if (!configuredId || !/^[1-9]\d*$/.test(configuredId) || !Number.isSafeInteger(Number(configuredId))) {
      throw new IntegrationError(503, "尚未設定 MCP 管理員帳號");
    }
    const user = await actor(Number(configuredId), true);
    return { ...user, grantId: "admin-key", clientId: "admin-key", scopes: roleScopes("admin") };
  }
  const token = req.get("authorization")?.match(/^Bearer ([A-Za-z0-9_-]{43})$/i)?.[1];
  if (!token) throw new IntegrationError(401, "invalid_token");
  const { rows: [g] } = await pool.query(`SELECT g.* FROM mcp_tokens t JOIN mcp_grants g ON g.id=t.grant_id
    WHERE t.hash=$1 AND t.kind='access' AND t.expires_at>now() AND g.revoked_at IS NULL`, [hash(token)]);
  if (!g) throw new IntegrationError(401, "invalid_token");
  const user = await actor(g.user_id);
  if (g.scope.split(" ").some((s: string) => !roleScopes(user.role).includes(s))) throw new IntegrationError(403, "權限已變更");
  return { ...user, grantId: g.id as string, clientId: g.client_id as string, scopes: g.scope.split(" ") as string[] };
}
export default router;
