import { randomUUID } from "crypto";
import { uploadToBunny, isBunnyConfigured } from "./bunnyStorage";

const MAX_ARCHIVE_BYTES = 200 * 1024 * 1024;

export async function archiveResultUrl(
  srcUrl: string,
  kind: "image" | "video",
): Promise<string> {
  if (!isBunnyConfigured()) return srcUrl;
  try {
    let buffer: Buffer;
    let contentType: string;

    if (srcUrl.startsWith("data:")) {
      const m = srcUrl.match(/^data:([^;]+);base64,(.+)$/s);
      if (!m) return srcUrl;
      contentType = m[1];
      buffer = Buffer.from(m[2], "base64");
    } else {
      let parsed: URL;
      try {
        parsed = new URL(srcUrl);
      } catch {
        return srcUrl;
      }
      if (parsed.protocol !== "https:") {
        console.error("archiveResultUrl: non-https source URL, skipping archive");
        return srcUrl;
      }
      const res = await fetch(srcUrl, { signal: AbortSignal.timeout(120_000) });
      if (!res.ok) {
        console.error(`archiveResultUrl: fetch failed ${res.status} for ${kind}`);
        return srcUrl;
      }
      contentType =
        res.headers.get("content-type") ||
        (kind === "video" ? "video/mp4" : "image/png");
      const ab = await res.arrayBuffer();
      if (ab.byteLength > MAX_ARCHIVE_BYTES) {
        console.error(`archiveResultUrl: file too large (${ab.byteLength} bytes), keeping source URL`);
        return srcUrl;
      }
      buffer = Buffer.from(ab);
    }

    const ext =
      kind === "video"
        ? "mp4"
        : contentType.includes("jpeg")
          ? "jpg"
          : contentType.includes("webp")
            ? "webp"
            : "png";
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const objectPath = `generations/${yyyy}/${mm}/${randomUUID()}.${ext}`;
    return await uploadToBunny(objectPath, buffer, contentType);
  } catch (err) {
    console.error("archiveResultUrl failed, keeping source URL:", err);
    return srcUrl;
  }
}

export async function archiveResultUrls(
  urls: string[],
  kind: "image" | "video",
): Promise<string[]> {
  return Promise.all(urls.map((u) => archiveResultUrl(u, kind)));
}
