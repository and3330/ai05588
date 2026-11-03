import type { Request, Response } from "express";
import { randomUUID } from "crypto";
import { sniffImageType } from "./showcase-image-upload-handler";
import { isBunnyConfigured, uploadToBunny } from "../lib/bunnyStorage";
export async function uploadArticleImage(body: Buffer) {
  if (!isBunnyConfigured()) throw new Error("Bunny 圖片儲存尚未設定，仍可貼上 HTTPS 圖片網址");
  if (!Buffer.isBuffer(body) || !body.length || body.length > 5 * 1024 * 1024) throw new Error("圖片須為 1 byte 至 5MB");
  const type = sniffImageType(body);
  if (!type) throw new Error("只接受 JPG、PNG、WebP、GIF 圖片，不接受 SVG");
  const ext = { "image/jpeg":"jpg","image/png":"png","image/gif":"gif","image/webp":"webp" }[type];
  const now = new Date();
  try {
    return await uploadToBunny(`articles/${now.getUTCFullYear()}/${String(now.getUTCMonth()+1).padStart(2,"0")}/${randomUUID()}.${ext}`, body, type);
  } catch { throw new Error("Bunny 圖片上傳失敗，請稍後重試，或貼上 HTTPS 圖片網址"); }
}
export async function handleArticleImageUpload(req: Request, res: Response) {
  try {
    if (!["image/jpeg","image/png","image/webp","image/gif"].includes((req.headers["content-type"] || "").split(";")[0])) throw new Error("只接受 JPG、PNG、WebP、GIF");
    res.json({url: await uploadArticleImage(req.body)});
  } catch (e) { res.status(400).json({message: (e as Error).message}); }
}
