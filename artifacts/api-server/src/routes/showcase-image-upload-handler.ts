import type { Request, Response } from "express";
import { isBunnyConfigured, buildObjectPath, uploadToBunny } from "../lib/bunnyStorage";

const MAX_BYTES = 10 * 1024 * 1024;

const EXT_BY_TYPE: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

/** Verify the buffer's leading bytes match a real image format, not just a spoofed header. */
export function sniffImageType(buf: Buffer): "image/jpeg" | "image/png" | "image/gif" | "image/webp" | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  )
    return "image/png";
  if (buf.length >= 6) {
    const sig = buf.toString("ascii", 0, 6);
    if (sig === "GIF87a" || sig === "GIF89a") return "image/gif";
  }
  if (buf.length >= 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP")
    return "image/webp";
  return null;
}

/**
 * Lets any logged-in user upload a showcase thumbnail image to Bunny CDN.
 * This is the reliable, manual alternative to the auto-screenshot service,
 * guaranteeing a thumbnail can always be set.
 */
export async function handleShowcaseImageUpload(req: Request, res: Response): Promise<void> {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ error: "未登入" });
    return;
  }
  if (!isBunnyConfigured()) {
    res.status(500).json({ error: "圖片儲存尚未設定，請聯繫管理員" });
    return;
  }

  const contentType = (req.headers["content-type"] || "").toLowerCase().split(";")[0].trim();
  if (!EXT_BY_TYPE[contentType]) {
    res.status(400).json({ error: "只能上傳 JPG、PNG、WebP 或 GIF 圖片" });
    return;
  }

  const body = req.body as Buffer;
  if (!body || !Buffer.isBuffer(body) || body.length === 0) {
    res.status(400).json({ error: "檔案內容為空" });
    return;
  }
  if (body.length > MAX_BYTES) {
    res.status(400).json({ error: "圖片大小不可超過 10MB" });
    return;
  }

  // Trust the actual file bytes over the (spoofable) Content-Type header.
  const sniffed = sniffImageType(body);
  if (!sniffed) {
    res.status(400).json({ error: "檔案不是有效的圖片" });
    return;
  }

  try {
    const objectPath = buildObjectPath(`showcase-upload.${EXT_BY_TYPE[sniffed]}`);
    const publicUrl = await uploadToBunny(objectPath, body, sniffed);
    res.json({ url: publicUrl });
  } catch (err) {
    console.error("Showcase image upload error:", err);
    res.status(500).json({ error: "上傳失敗，請稍後再試" });
  }
}
