import type { Request, Response } from "express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { isBunnyConfigured, buildObjectPath, uploadToBunny } from "../lib/bunnyStorage";

export async function handleBunnyUpload(req: Request, res: Response): Promise<void> {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ error: "未登入" });
    return;
  }
  const [user] = await db
    .select({ role: usersTable.role })
    .from(usersTable)
    .where(eq(usersTable.id, userId))
    .limit(1);
  if (!user || user.role !== "admin") {
    res.status(403).json({ error: "沒有管理員權限" });
    return;
  }
  if (!isBunnyConfigured()) {
    res.status(500).json({ error: "Bunny Storage 尚未設定，請聯繫系統管理員" });
    return;
  }

  const filename = (req.query.name as string) || "file";
  const contentType = req.headers["content-type"] || "application/octet-stream";
  const body = req.body as Buffer;
  if (!body || !Buffer.isBuffer(body) || body.length === 0) {
    res.status(400).json({ error: "檔案內容為空" });
    return;
  }

  try {
    const objectPath = buildObjectPath(filename);
    const publicUrl = await uploadToBunny(objectPath, body, contentType);
    res.json({
      url: publicUrl,
      objectPath,
      size: body.length,
      contentType,
    });
  } catch (err) {
    console.error("Bunny upload error:", err);
    res.status(500).json({ error: "上傳失敗，請稍後再試" });
  }
}
