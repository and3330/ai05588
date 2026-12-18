import { Router } from "express";
import { pool } from "@workspace/db";
import { hash, encrypt, decrypt, encryptionReady, IntegrationError, route, limit } from "../lib/integrations/security";
import { exchangeHandoff, DESTINATION, ENTREPRENEUR_WEBINAR_ID, handoffFunnel, type HandoffFunnel } from "../lib/sellcaseHandoff";
import { getCourseSeminar } from "../lib/courseSeminar";
import { HANDOFF_ATTRIBUTION_COLUMNS, sanitizeHandoffAttribution } from "../lib/handoffAttribution";

declare module "express-session" {
  interface SessionData {
    sellcaseHandoffReady?: boolean; sellcaseHandoffDigest?: string;
    entrepreneurHandoffDigest?: string;
    courseHandoffDigests?: Record<string, string>;
  }
}
type HandoffSession = import("express-session").Session & Partial<import("express-session").SessionData>;
/** Each funnel keeps its own verified result, so one live room can never answer for another. */
function getDigest(session: HandoffSession, funnel: HandoffFunnel) {
  if (funnel === "entrepreneur") return session.entrepreneurHandoffDigest;
  if (funnel === "staff") return session.sellcaseHandoffDigest;
  const saved = session.courseHandoffDigests;
  return saved && Object.hasOwn(saved, funnel) ? saved[funnel] : undefined;
}
function setDigest(session: HandoffSession, funnel: HandoffFunnel, digest: string | undefined) {
  if (funnel === "entrepreneur") { if (digest) session.entrepreneurHandoffDigest = digest; else delete session.entrepreneurHandoffDigest; return; }
  if (funnel === "staff") { if (digest) session.sellcaseHandoffDigest = digest; else delete session.sellcaseHandoffDigest; return; }
  const saved: Record<string, string> = { ...(session.courseHandoffDigests || {}) };
  if (digest) saved[funnel] = digest; else delete saved[funnel];
  // A browser only ever needs a handful; cap it so a session cannot grow without bound.
  const keys = Object.keys(saved);
  for (const key of keys.slice(0, Math.max(0, keys.length - 10))) delete saved[key];
  session.courseHandoffDigests = saved;
}
async function funnelWebinar(funnel: HandoffFunnel): Promise<{ webinar_id?: string; webinar_title?: string | null; fallback: string; missing: string }> {
  if (funnel === "entrepreneur") return { webinar_id: ENTREPRENEUR_WEBINAR_ID, webinar_title: "AI創業家｜用AI打造你的第一個賺錢系統", fallback: "", missing: "" };
  if (funnel === "staff") {
    const row = (await pool.query(`SELECT c.webinar_id,c.webinar_title FROM sellcase_connections c
    JOIN integration_settings s ON s.key='staff_webinar_user' AND s.value=c.user_id::text
    WHERE c.status='connected' LIMIT 1`)).rows[0];
    return { ...row, fallback: "AI 超級員工｜免費 75 分鐘線上說明會", missing: "尚未設定 AI 超級員工直播間，請聯絡客服" };
  }
  const setting = await getCourseSeminar(funnel.slice("course:".length));
  return { webinar_id: setting.mode === "seminar" ? setting.webinarId ?? undefined : undefined, webinar_title: setting.title,
    fallback: "免費說明會", missing: "這門課目前沒有開放說明會報名，請聯絡客服" };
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
  setDigest(req.session, funnel, undefined);
  await new Promise<void>((resolve, reject) => req.session.save(e => e ? reject(e) : resolve()));
  res.json({ ready: true });
}));
function checkOrigin(supplied: string | undefined) {
  const devOrigin = process.env.NODE_ENV !== "production" && process.env.REPLIT_DEV_DOMAIN
    ? `https://${process.env.REPLIT_DEV_DOMAIN}` : null;
  if (supplied !== DESTINATION && (!devOrigin || supplied !== devOrigin)) throw new IntegrationError(403, "拒絕跨站請求");
}
/**
 * Ad attribution for a verified registration. Best effort: a missing column (migration
 * 0051 not applied yet) or bad input never changes the exchange result.
 */
async function saveAttribution(digest: string, input: unknown) {
  const attribution = sanitizeHandoffAttribution(input);
  if (!attribution) return;
  try {
    await pool.query(
      `UPDATE sellcase_handoffs SET ${HANDOFF_ATTRIBUTION_COLUMNS.map((c, i) => `${c}=$${i + 2}`).join(",")} WHERE digest=$1`,
      [digest, ...HANDOFF_ATTRIBUTION_COLUMNS.map(c => attribution[c])]);
  } catch (error) {
    console.error("SellCase handoff attribution not saved:", (error as { code?: string })?.code || "error");
  }
}
async function saved(owner: string, digest: string) {
  const { rows } = await pool.query(
    "SELECT digest,encrypted_result FROM sellcase_handoffs WHERE owner_hash=$1 AND digest=$2 AND state='success' AND expires_at>now() LIMIT 1", [owner, digest]);
  return rows[0] ? JSON.parse(decrypt(rows[0].encrypted_result, `handoff:${rows[0].digest}:${owner}`)) : null;
}
router.get("/sellcase/handoff/result", route(async (req, res) => {
  const funnel = handoffFunnel(req.query.funnel);
  const digest = getDigest(req.session, funnel);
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
  const webinar = await funnelWebinar(funnel);
  if (!webinar.webinar_id) throw new IntegrationError(503, webinar.missing);
  const digest = hash(handoff), owner = hash(req.sessionID);
  setDigest(req.session, funnel, digest);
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
    const result = await exchangeHandoff(handoff, process.env.SELLCASE_EXTERNAL_SECRET, webinar.webinar_id, webinar.webinar_title || webinar.fallback);
    await pool.query("UPDATE sellcase_handoffs SET state='success',encrypted_result=$2 WHERE digest=$1",
      [digest, encrypt(JSON.stringify(result), `handoff:${digest}:${owner}`)]);
    await saveAttribution(digest, req.body?.attribution);
    res.json(result);
  } catch (error) {
    await pool.query("UPDATE sellcase_handoffs SET state='failed' WHERE digest=$1", [digest]);
    throw error;
  }
}));
export default router;
