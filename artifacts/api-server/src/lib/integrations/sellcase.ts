import { pool } from "@workspace/db";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { decrypt, encrypt, encryptionReady, httpsUrl, IntegrationError, origin } from "./security";
import { assertPublicUrl } from "../seoCheck";
import { directStage, parseToken, selectWebinar, SellCaseError, toolJson, type StageRunner } from "./sellcase-contract";

const required = ["MCP_PUBLIC_URL", "SELLCASE_BASE_URL", "SELLCASE_AUTHORIZATION_URL", "SELLCASE_TOKEN_URL", "SELLCASE_MCP_URL", "SELLCASE_CLIENT_ID"];
export function missingSettings() {
  return [...required.filter(k => !process.env[k]), ...(!encryptionReady() ? ["SELLCASE_TOKEN_ENCRYPTION_KEY"] : [])];
}
export function config() {
  if (missingSettings().length) throw new IntegrationError(503, "SellCase 尚未設定完成");
  const base = httpsUrl(process.env.SELLCASE_BASE_URL!).origin;
  const endpoint = (key: string) => {
    const u = httpsUrl(process.env[key]!);
    if (u.origin !== base) throw new IntegrationError(503, "SellCase 端點必須屬於設定的來源");
    return u.href;
  };
  return { auth: endpoint("SELLCASE_AUTHORIZATION_URL"), token: endpoint("SELLCASE_TOKEN_URL"),
    mcp: endpoint("SELLCASE_MCP_URL"), clientId: process.env.SELLCASE_CLIENT_ID!,
    callback: `${origin()}/api/admin/sellcase/callback` };
}
export async function tokenRequest(values: Record<string, string>, stage: StageRunner = directStage) {
  const c = config();
  const safe = await assertPublicUrl(c.token);
  if (!safe.ok) throw new IntegrationError(502, "SellCase 網址無法安全連接");
  const body = new URLSearchParams({ resource: c.mcp, ...values, client_id: c.clientId });
  if (process.env.SELLCASE_CLIENT_SECRET) body.set("client_secret", process.env.SELLCASE_CLIENT_SECRET);
  const r = await stage("token_exchange", async () => {
    const response = await fetch(c.token, { method: "POST", body, redirect: "error", signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new SellCaseError(`token_http_${response.status}`);
    return response;
  });
  return stage("token_parse", async () => parseToken(await r.json()));
}
export async function registration(access: string, expectedWebinar?: string, stage: StageRunner = directStage) {
  const c = config();
  const safe = await assertPublicUrl(c.mcp);
  if (!safe.ok) throw new IntegrationError(502, "SellCase 網址無法安全連接");
  const client = new Client({ name: "ai-university", version: "1.0.0" });
  const transport = new StreamableHTTPClientTransport(new URL(c.mcp), {
    requestInit: { headers: { Authorization: `Bearer ${access}`, Accept: "application/json, text/event-stream" }, redirect: "error" },
  });
  try {
    await stage("mcp_initialize", () => client.connect(transport, { timeout: 10000 }));
    const webinars = await stage("list_webinars", async () => toolJson(await client.callTool({ name: "list_webinars", arguments: {} }, undefined, { timeout: 10000 })));
    const selected = await stage("select_webinar", async () => selectWebinar(webinars, expectedWebinar));
    const data = await stage("get_registration_link", async () => {
      const value = toolJson(await client.callTool({ name: "get_registration_link", arguments: { webinar_id: selected.id } }, undefined, { timeout: 10000 }));
      if (value.webinarId !== selected.id || typeof value.canRegister !== "boolean") throw new SellCaseError("invalid_registration_response");
      return value;
    });
    return await stage("registration_validate", async () => {
    let url: string | null = null;
    if (data.canRegister) {
      const u = httpsUrl(data.url);
      const allowed = [httpsUrl(process.env.SELLCASE_BASE_URL!).origin, ...(process.env.SELLCASE_REGISTRATION_ORIGINS || "").split(",").filter(Boolean)];
      if (!allowed.includes(u.origin)) throw new IntegrationError(502, "報名連結來源未允許");
      url = u.href;
    }
    return { sellcaseUserId: null, webinarId: selected.id, webinarTitle: selected.title,
      canRegister: data.canRegister as boolean, registrationUrl: url,
      reason: data.canRegister ? null : typeof data.reason === "string" ? data.reason.slice(0, 500) : "此直播間目前未開放報名" };
    });
  } finally { await client.close().catch(() => {}); }
}
export function publicConnection(r: any) {
  return r ? { id: r.id, webinarId: r.webinar_id, webinarTitle: r.webinar_title, registrationUrl: r.registration_url,
    canRegister: r.can_register, status: r.status, updatedAt: r.updated_at } : null;
}
export async function refreshConnection(userId: number, force = false) {
  const conn = await pool.connect();
  try {
    await conn.query("BEGIN");
    const { rows: [r] } = await conn.query("SELECT * FROM sellcase_connections WHERE user_id=$1 FOR UPDATE", [userId]);
    if (!r) { await conn.query("COMMIT"); return null; }
    if (!force && Date.now() - new Date(r.updated_at).getTime() < 60000) { await conn.query("COMMIT"); return r; }
    try {
      let access = decrypt(r.access_token, `${userId}:access`);
      if (force || new Date(r.token_expires_at).getTime() < Date.now() + 60000) {
        const t = await tokenRequest({ grant_type: "refresh_token", refresh_token: decrypt(r.refresh_token, `${userId}:refresh`) });
        access = t.access_token;
        // Commit rotated tokens even when the subsequent registration query fails.
        await conn.query("UPDATE sellcase_connections SET access_token=$2,refresh_token=$3,token_expires_at=$4 WHERE user_id=$1",
          [userId, encrypt(access, `${userId}:access`), t.refresh_token ? encrypt(t.refresh_token, `${userId}:refresh`) : r.refresh_token, new Date(Date.now() + t.expires_in * 1000)]);
      }
      const info = await registration(access, r.webinar_id);
      if (info.webinarId !== r.webinar_id) throw new Error("selection_changed");
      await conn.query(`UPDATE sellcase_connections SET registration_url=$2,can_register=$3,webinar_title=$4,status='connected',reason=$5,updated_at=now() WHERE user_id=$1`,
        [userId, info.registrationUrl, info.canRegister, info.webinarTitle, info.reason]);
    } catch {
      await conn.query("UPDATE sellcase_connections SET can_register=false,registration_url=NULL,status='error',reason='暫時無法確認報名狀態，請稍後再試',updated_at=now() WHERE user_id=$1", [userId]);
    }
    const { rows: [saved] } = await conn.query("SELECT * FROM sellcase_connections WHERE user_id=$1", [userId]);
    await conn.query("COMMIT"); return saved;
  } catch (e) { await conn.query("ROLLBACK"); throw e; } finally { conn.release(); }
}
