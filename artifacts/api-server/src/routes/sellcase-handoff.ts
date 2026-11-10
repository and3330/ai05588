import { Router } from "express";
import { pool } from "@workspace/db";
import { hash, encrypt, decrypt, encryptionReady, IntegrationError, route, limit } from "../lib/integrations/security";
import { exchangeHandoff, DESTINATION, ENTREPRENEUR_WEBINAR_ID, handoffFunnel } from "../lib/sellcaseHandoff";

declare module "express-session" {
  interface SessionData {
    sellcaseHandoffReady?: boolean; sellcaseHandoffDigest?: string;
    entrepreneurHandoffDigest?: string;
  }
}
const router = Router();
// Only a finite funnel selector is accepted; webinar IDs, titles and destination are server-owned.
router.use("/sellcase/handoff", (_req, res, next) => {
  res.set({ "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" }); next();
});
router.post("/sellcase/handoff/session", route(async (req, res) => {
  checkOrigin(req.get("origin"));
  await limit(`handoff:init:${hash(req.ip || "unknown")}`, 30, 60);
  req.session.sellcaseHandoffReady = true;
  const funnel = handoffFunnel(req.query.funnel);
  if (funnel === "entrepreneur") delete req.session.entrepreneurHandoffDigest;
  else delete req.session.sellcaseHandoffDigest;
  await new Promise<void>((resolve, reject) => req.session.save(e => e ? reject(e) : resolve()));
  res.json({ ready: true });
}));
function checkOrigin(supplied: string | undefined) {
  const devOrigin = process.env.NODE_ENV !== "production" && process.env.REPLIT_DEV_DOMAIN
    ? `https://${process.env.REPLIT_DEV_DOMAIN}` : null;
  if (supplied !== DESTINATION && (!devOrigin || supplied !== devOrigin)) throw new IntegrationError(403, "拒絕跨站請求");
}
async function saved(owner: string, digest: string) {
  const { rows } = await pool.query(
    "SELECT digest,encrypted_result FROM sellcase_handoffs WHERE owner_hash=$1 AND digest=$2 AND state='success' AND expires_at>now() LIMIT 1", [owner, digest]);
  return rows[0] ? JSON.parse(decrypt(rows[0].encrypted_result, `handoff:${rows[0].digest}:${owner}`)) : null;
}
router.get("/sellcase/handoff/result", route(async (req, res) => {
  const funnel = handoffFunnel(req.query.funnel);
  const digest = funnel === "entrepreneur" ? req.session.entrepreneurHandoffDigest : req.session.sellcaseHandoffDigest;
  if (!req.session.sellcaseHandoffReady || !digest) { res.status(404).json({ message: "尚未確認報名資訊" }); return; }
  const result = await saved(hash(req.sessionID), digest);
  if (!result) { res.status(404).json({ message: "尚未確認報名資訊" }); return; }
  res.json(result);
}));
router.post("/sellcase/handoff/exchange", route(async (req, res) => {
  checkOrigin(req.get("origin"));
  const funnel = handoffFunnel(req.query.funnel);
  if (!req.session.sellcaseHandoffReady) throw new IntegrationError(409, "瀏覽器未保留交接 session，請聯絡客服");
  await limit(`handoff:exchange:${hash(req.sessionID)}`, 10, 60);
  const handoff = req.body?.handoff;
  if (typeof handoff !== "string" || handoff.length < 1 || handoff.length > 4096 || /[\s\u0000-\u001f]/.test(handoff))
    throw new IntegrationError(400, "交接憑證格式無效");
  if (!process.env.SELLCASE_EXTERNAL_SECRET || !encryptionReady()) throw new IntegrationError(503, "報名交接尚未設定完成，請聯絡客服");
  const webinar = funnel === "entrepreneur"
    ? { webinar_id: ENTREPRENEUR_WEBINAR_ID, webinar_title: "AI創業家｜用AI打造你的第一個賺錢系統" }
    : (await pool.query(`SELECT c.webinar_id,c.webinar_title FROM sellcase_connections c
    JOIN integration_settings s ON s.key='staff_webinar_user' AND s.value=c.user_id::text
    WHERE c.status='connected' LIMIT 1`)).rows[0];
  if (!webinar?.webinar_id) throw new IntegrationError(503, "尚未設定主理人直播間，請聯絡客服");
  const digest = hash(handoff), owner = hash(req.sessionID);
  if (funnel === "entrepreneur") req.session.entrepreneurHandoffDigest = digest;
  else req.session.sellcaseHandoffDigest = digest;
  await new Promise<void>((resolve, reject) => req.session.save(e => e ? reject(e) : resolve()));
  // Atomic claim is committed BEFORE the external call. Never automatically retry a consumed/ambiguous exchange.
  const claim = await pool.query(`INSERT INTO sellcase_handoffs(digest,owner_hash,state,expires_at)
    VALUES($1,$2,'pending',now()+interval '24 hours') ON CONFLICT DO NOTHING RETURNING digest`, [digest, owner]);
  if (!claim.rowCount) {
    const { rows: [r] } = await pool.query("SELECT owner_hash,state,encrypted_result,expires_at FROM sellcase_handoffs WHERE digest=$1", [digest]);
    if (r?.owner_hash === owner && r.state === "success" && new Date(r.expires_at).getTime() > Date.now()) {
      const result = JSON.parse(decrypt(r.encrypted_result, `handoff:${digest}:${owner}`));
      if (result.webinarId !== webinar.webinar_id) throw new IntegrationError(409, "報名資料與目前直播間不符");
      res.json(result); return;
    }
    throw new IntegrationError(409, "交接正在處理或已使用，請稍後重新整理；仍無結果請聯絡客服。");
  }
  try {
    const result = await exchangeHandoff(handoff, process.env.SELLCASE_EXTERNAL_SECRET, webinar.webinar_id, webinar.webinar_title || "AI 超級主理人免費體驗課");
    await pool.query("UPDATE sellcase_handoffs SET state='success',encrypted_result=$2 WHERE digest=$1",
      [digest, encrypt(JSON.stringify(result), `handoff:${digest}:${owner}`)]);
    res.json(result);
  } catch (error) {
    await pool.query("UPDATE sellcase_handoffs SET state='failed' WHERE digest=$1", [digest]);
    throw error;
  }
}));
export default router;
