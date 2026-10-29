import { safeCategory, SellCaseError, type StageRunner } from "../lib/integrations/sellcase-contract";
import { Router } from "express";
import { pool } from "@workspace/db";
import { actor, audit, browserOrigin, challenge, decrypt, encrypt, hash, limit, origin, random, route, IntegrationError } from "../lib/integrations/security";
import { config, missingSettings, publicConnection, refreshConnection, registration, tokenRequest } from "../lib/integrations/sellcase";
const router = Router();
router.get("/admin/mcp/apps", route(async (req, res) => {
  const u = await actor(req.session.userId);
  const { rows } = await pool.query(`SELECT g.id,c.name AS "clientName",g.scope,g.created_at AS "createdAt",g.revoked_at AS "revokedAt"
    FROM mcp_grants g JOIN mcp_clients c ON c.id=g.client_id WHERE g.user_id=$1 ORDER BY g.created_at DESC LIMIT 200`, [u.id]);
  let url: string | null = null;
  try { url = `${origin()}/mcp`; } catch {}
  res.set("Cache-Control", "no-store").json({ apps: rows, mcpUrl: url, configured: !!url, role: u.role });
}));
router.post("/admin/mcp/apps/:id/revoke", route(async (req, res) => {
  browserOrigin(req); const u = await actor(req.session.userId);
  const r = await pool.query("UPDATE mcp_grants SET revoked_at=now() WHERE id=$1 AND user_id=$2 RETURNING client_id", [req.params.id, u.id]);
  if (!r.rowCount) throw new IntegrationError(404, "找不到授權");
  await audit(u.id, r.rows[0].client_id, "grant.revoke", "success");
  res.json({ ok: true });
}));
router.get("/admin/mcp/drafts", route(async (req, res) => {
  await actor(req.session.userId, true);
  res.json({ drafts: (await pool.query(`SELECT id,post_id AS "postId",content,status,created_at AS "createdAt" FROM mcp_forum_drafts ORDER BY created_at DESC LIMIT 100`)).rows });
}));
router.post("/admin/mcp/drafts/:id/confirm", route(async (req, res) => {
  browserOrigin(req); const u = await actor(req.session.userId, true); await limit(`confirm:${u.id}`, 20);
  const conn = await pool.connect();
  try {
    await conn.query("BEGIN");
    const { rows: [d] } = await conn.query("SELECT * FROM mcp_forum_drafts WHERE id=$1 FOR UPDATE", [req.params.id]);
    if (!d) throw new IntegrationError(404, "找不到草稿");
    let replyId = d.reply_id;
    if (d.status === "draft") {
      const post = await conn.query("SELECT id FROM forum_posts WHERE id=$1 FOR UPDATE", [d.post_id]);
      if (!post.rowCount) throw new IntegrationError(409, "原留言已不存在");
      const r = await conn.query("INSERT INTO forum_replies(post_id,user_id,content) VALUES($1,$2,$3) RETURNING id", [d.post_id, u.id, d.content]);
      replyId = r.rows[0].id;
      await conn.query("UPDATE forum_posts SET reply_count=reply_count+1,updated_at=now() WHERE id=$1", [d.post_id]);
      await conn.query("UPDATE mcp_forum_drafts SET status='published',reply_id=$2,confirmed_by=$3 WHERE id=$1", [d.id, replyId, u.id]);
      await conn.query("INSERT INTO integration_audit(user_id,client_id,action,outcome) VALUES($1,$2,'forum.confirm','success')", [u.id, d.client_id]);
    }
    await conn.query("COMMIT"); res.json({ ok: true, replyId });
  } catch (e) { await conn.query("ROLLBACK"); throw e; } finally { conn.release(); }
}));
router.get("/admin/mcp/audit", route(async (req, res) => {
  await actor(req.session.userId, true);
  res.json({ events: (await pool.query(`SELECT id,user_id AS "userId",client_id AS "clientId",action,outcome,created_at AS "createdAt" FROM integration_audit ORDER BY id DESC LIMIT 100`)).rows });
}));
async function status(userId: number, force = false) {
  const missing = missingSettings();
  const r = missing.length ? (await pool.query("SELECT * FROM sellcase_connections WHERE user_id=$1", [userId])).rows[0] : await refreshConnection(userId, force);
  return { configured: !missing.length, missingSettings: missing, connection: publicConnection(r), message: missing.length ? "SellCase 尚未設定完成" : r?.reason || null };
}
router.get("/admin/sellcase", route(async (req, res) => {
  const u = await actor(req.session.userId, true); res.set("Cache-Control", "no-store").json(await status(u.id));
}));
router.post("/admin/sellcase/connect", route(async (req, res) => {
  browserOrigin(req); const u = await actor(req.session.userId, true); await limit(`connect:${u.id}`, 10);
  const c = config(), state = random(), verifier = random();
  await pool.query("INSERT INTO integration_oauth_states(hash,user_id,verifier,expires_at) VALUES($1,$2,$3,now()+interval '10 minutes')", [hash(state), u.id, encrypt(verifier, `${u.id}:pkce`)]);
  const url = new URL(c.auth);
  Object.entries({ response_type: "code", client_id: c.clientId, redirect_uri: c.callback, state,
    code_challenge: challenge(verifier), code_challenge_method: "S256", scope: process.env.SELLCASE_SCOPE || "webinars:read sessions:read registrations:read", resource: c.mcp, prompt: "consent" }).forEach(([k, v]) => url.searchParams.set(k, v));
  res.json({ authorizationUrl: url.href });
}));
router.get("/admin/sellcase/callback", route(async (req, res) => {
  const events: { stage: string; outcome: string }[] = [];
  const trace = random();
  const stage: StageRunner = async (name, fn) => {
    const record = (outcome: string) => {
      events.push({ stage: name, outcome });
      console.info(JSON.stringify({ integration: "sellcase", trace, stage: name, outcome }));
    };
    record("start");
    try { const result = await fn(); record("success"); return result; }
    catch (error) { record(`failed:${safeCategory(error)}`); throw error; }
  };
  const flush = async (userId: number | null) => {
    for (const event of events) {
      await audit(userId, null, `sellcase.callback.${event.stage}`, event.outcome).catch(() => {
        console.error(JSON.stringify({ integration: "sellcase", trace, stage: "audit_store", outcome: "failed" }));
      });
    }
  };
  let u;
  try { u = await stage("session", () => actor(req.session.userId, true)); }
  catch (error) { await flush(null); throw error; }
  const conn = await pool.connect();
  let connected = false;
  try {
    await conn.query("BEGIN");
    await conn.query("SELECT pg_advisory_xact_lock(71421,$1)", [u.id]);
    const state = await stage("state", async () => {
      const { rows: [saved] } = await conn.query("DELETE FROM integration_oauth_states WHERE hash=$1 AND user_id=$2 AND expires_at>now() RETURNING *", [hash(String(req.query.state || "")), u.id]);
      if (!saved) throw new SellCaseError("invalid_or_expired_state");
      if (typeof req.query.code !== "string" || req.query.error) throw new SellCaseError("authorization_denied_or_missing_code");
      return saved;
    });
    const c = await stage("configuration", async () => config());
    const verifier = await stage("pkce_decrypt", async () => decrypt(state.verifier, `${u.id}:pkce`));
    const t = await tokenRequest({ grant_type: "authorization_code", code: String(req.query.code), redirect_uri: c.callback, code_verifier: verifier, resource: c.mcp }, stage);
    const refreshToken = await stage("refresh_token_validate", async () => {
      if (!t.refresh_token) throw new SellCaseError("refresh_token_missing");
      return t.refresh_token;
    });
    const info = await registration(t.access_token, undefined, stage);
    const encrypted = await stage("encrypt", async () => ({
      access: encrypt(t.access_token, `${u.id}:access`), refresh: encrypt(refreshToken, `${u.id}:refresh`),
    }));
    await stage("store", async () => {
    await conn.query(`INSERT INTO sellcase_connections(id,user_id,sellcase_user_id,access_token,refresh_token,token_expires_at,webinar_id,webinar_title,registration_url,can_register,status,reason)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'connected',$11)
      ON CONFLICT(user_id) DO UPDATE SET sellcase_user_id=EXCLUDED.sellcase_user_id,access_token=EXCLUDED.access_token,refresh_token=EXCLUDED.refresh_token,
      token_expires_at=EXCLUDED.token_expires_at,webinar_id=EXCLUDED.webinar_id,webinar_title=EXCLUDED.webinar_title,registration_url=EXCLUDED.registration_url,
      can_register=EXCLUDED.can_register,status='connected',reason=EXCLUDED.reason,updated_at=now()`,
      [random(), u.id, info.sellcaseUserId, encrypted.access, encrypted.refresh,
        new Date(Date.now() + t.expires_in * 1000), info.webinarId, info.webinarTitle, info.registrationUrl, info.canRegister, info.reason]);
    // Reselecting requires a new explicit public-CTA confirmation.
    await conn.query("DELETE FROM integration_settings WHERE key='staff_webinar_user' AND value=$1", [String(u.id)]);
    });
    await stage("commit", () => conn.query("COMMIT"));
    await audit(u.id, null, "sellcase.connect", "success");
    connected = true;
  } catch {
    await conn.query("ROLLBACK");
    await pool.query("DELETE FROM integration_oauth_states WHERE hash=$1 AND user_id=$2", [hash(String(req.query.state || "")), u.id]);
    await audit(u.id, null, "sellcase.connect", "failed");
  } finally { conn.release(); await flush(u.id); }
  res.redirect(`/student-portal/admin/integrations?sellcase=${connected ? "connected" : "error"}`);
}));
router.post("/admin/sellcase/refresh", route(async (req, res) => {
  browserOrigin(req); const u = await actor(req.session.userId, true); await limit(`refresh:${u.id}`, 10);
  res.json(await status(u.id, true));
}));
router.post("/admin/sellcase/disconnect", route(async (req, res) => {
  browserOrigin(req); const u = await actor(req.session.userId, true);
  const conn = await pool.connect();
  try {
    await conn.query("BEGIN");
    await conn.query("SELECT pg_advisory_xact_lock(71421,$1)", [u.id]);
    await conn.query("DELETE FROM sellcase_connections WHERE user_id=$1", [u.id]);
    await conn.query("DELETE FROM integration_settings WHERE key='staff_webinar_user' AND value=$1", [String(u.id)]);
    await conn.query("DELETE FROM integration_oauth_states WHERE user_id=$1", [u.id]);
    await conn.query("COMMIT");
  } catch (e) { await conn.query("ROLLBACK"); throw e; } finally { conn.release(); }
  await audit(u.id, null, "sellcase.disconnect", "success"); res.json({ ok: true });
}));
router.post("/admin/sellcase/publish", route(async (req, res) => {
  browserOrigin(req); const u = await actor(req.session.userId, true);
  const c = await refreshConnection(u.id, true);
  if (!c?.can_register) throw new IntegrationError(409, "此直播間目前不可報名");
  await pool.query("INSERT INTO integration_settings(key,value) VALUES('staff_webinar_user',$1) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value", [String(u.id)]);
  await audit(u.id, null, "sellcase.public_selection", "success"); res.json({ ok: true });
}));
router.get("/sellcase/registration", route(async (_req, res) => {
  res.set("Cache-Control", "no-store");
  let c = null;
  if (!missingSettings().length) {
    const { rows: [s] } = await pool.query("SELECT value FROM integration_settings WHERE key='staff_webinar_user'");
    if (s) { try { await actor(Number(s.value), true); c = await refreshConnection(Number(s.value)); } catch {} }
  }
  res.json({ canRegister: !!c?.can_register, registrationUrl: c?.can_register ? c.registration_url : null,
    webinarId: c?.can_register ? c.webinar_id : null,
    webinarTitle: c?.webinar_title || null, reason: c?.can_register ? null : c?.reason || "說明會報名尚未開放，敬請期待。" });
}));
export default router;
