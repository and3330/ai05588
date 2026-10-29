import { createHash, randomBytes, createCipheriv, createDecipheriv, timingSafeEqual } from "node:crypto";
import type { Request, Response, NextFunction } from "express";
import { pool } from "@workspace/db";
import { isBlockedTestAccount } from "../blockedTestAccounts";

export const hash = (value: string) => createHash("sha256").update(value).digest("hex");
export const random = () => randomBytes(32).toString("base64url");
export const challenge = (value: string) => createHash("sha256").update(value).digest("base64url");
export function equal(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
export class IntegrationError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
export const route = (fn: (req: Request, res: Response) => Promise<unknown>) =>
  async (req: Request, res: Response, next: NextFunction) => {
    try { await fn(req, res); } catch (e) {
      if (e instanceof IntegrationError) { res.status(e.status).json({ message: e.message }); return; }
      // Never log provider bodies, authorization codes, token responses or request URLs.
      console.error("Integration request failed", e instanceof Error ? e.name : "UnknownError");
      res.status(500).json({ message: "整合服務暫時無法使用，請稍後再試。" });
    }
  };
export async function actor(userId: number | undefined, fullAdmin = false) {
  if (!userId) throw new IntegrationError(401, "請先登入");
  const { rows: [user] } = await pool.query("SELECT id, role, email FROM users WHERE id=$1", [userId]);
  if (!user || !["admin", "sub_admin"].includes(user.role) || (fullAdmin && user.role !== "admin") ||
      isBlockedTestAccount(user.email)) throw new IntegrationError(403, "沒有管理員權限");
  return { id: user.id as number, role: user.role as "admin" | "sub_admin" };
}
export async function audit(userId: number | null, clientId: string | null, action: string, outcome: string) {
  await pool.query("INSERT INTO integration_audit(user_id,client_id,action,outcome) VALUES($1,$2,$3,$4)",
    [userId, clientId, action, outcome]);
}
export async function limit(key: string, maximum = 60, seconds = 60) {
  const bucket = Math.floor(Date.now() / (seconds * 1000));
  const { rows: [r] } = await pool.query(
    `INSERT INTO integration_rate_limits(key,count,expires_at) VALUES($1,1,now()+($2 * interval '1 second'))
     ON CONFLICT(key) DO UPDATE SET count=integration_rate_limits.count+1 RETURNING count`,
    [`${hash(key)}:${bucket}`, seconds * 2]);
  if (r.count > maximum) throw new IntegrationError(429, "請求過於頻繁，請稍後重試");
}
export function origin() {
  const value = process.env.MCP_PUBLIC_URL;
  if (!value) throw new IntegrationError(503, "尚未設定 MCP_PUBLIC_URL");
  const u = new URL(value);
  if (u.protocol !== "https:" || u.username || u.password || u.search || u.hash || u.pathname !== "/") {
    throw new IntegrationError(503, "MCP_PUBLIC_URL 必須為 HTTPS 網站來源網址");
  }
  return u.origin;
}
export function browserOrigin(req: Request) {
  const supplied = req.get("origin") || (req.get("referer") ? new URL(req.get("referer")!).origin : "");
  if (supplied !== origin()) throw new IntegrationError(403, "拒絕跨站請求");
}
export function encryptionReady() {
  const key = process.env.SELLCASE_TOKEN_ENCRYPTION_KEY;
  return !!key && /^[0-9a-f]{64}$/i.test(key);
}
function encryptionKey() {
  if (!encryptionReady()) throw new IntegrationError(503, "尚未設定 SELLCASE_TOKEN_ENCRYPTION_KEY");
  return Buffer.from(process.env.SELLCASE_TOKEN_ENCRYPTION_KEY!, "hex");
}
export function encrypt(value: string, context: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  cipher.setAAD(Buffer.from(context));
  const data = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), data.toString("base64url")].join(".");
}
export function decrypt(value: string, context: string) {
  const [version, iv, tag, data] = value.split(".");
  if (version !== "v1") throw new IntegrationError(503, "無法解密連線");
  const cipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(iv, "base64url"));
  cipher.setAAD(Buffer.from(context)); cipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([cipher.update(Buffer.from(data, "base64url")), cipher.final()]).toString("utf8");
}
export function httpsUrl(raw: string) {
  const u = new URL(raw);
  if (u.protocol !== "https:" || u.username || u.password) throw new IntegrationError(400, "網址必須使用 HTTPS");
  return u;
}
export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
