import { isBunnyConfigured, buildObjectPath, uploadToBunny } from "./bunnyStorage";
import { assertPublicUrl } from "./seoCheck";

const SCREENSHOT_TIMEOUT_MS = 25000;

function thumIoUrl(target: string): string {
  return `https://image.thum.io/get/width/1200/crop/900/noanimate/${target}`;
}

/**
 * Captures a screenshot of a public website and stores it permanently on Bunny CDN.
 * Returns the public image URL, or null on any failure (caller should treat as optional).
 * Falls back to returning the thum.io URL directly when Bunny is not configured.
 */
export async function captureAndStoreScreenshot(rawUrl: string): Promise<string | null> {
  const valid = await assertPublicUrl(rawUrl);
  if (!valid.ok) return null;

  const source = thumIoUrl(valid.url.toString());

  if (!isBunnyConfigured()) {
    return source;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SCREENSHOT_TIMEOUT_MS);
  try {
    const res = await fetch(source, {
      signal: controller.signal,
      headers: { "User-Agent": "NocodingAI-Screenshot/1.0" },
    });
    if (!res.ok) return source;
    const contentType = res.headers.get("content-type") || "image/png";
    if (!contentType.startsWith("image/")) return source;
    const arrayBuf = await res.arrayBuffer();
    const buf = Buffer.from(arrayBuf);
    if (buf.length === 0) return source;
    const ext = contentType.includes("jpeg") ? "jpg" : contentType.includes("webp") ? "webp" : "png";
    const objectPath = buildObjectPath(`showcase-${valid.url.hostname}.${ext}`);
    const publicUrl = await uploadToBunny(objectPath, buf, contentType);
    return publicUrl;
  } catch (err) {
    console.error("Screenshot capture error:", err);
    return source;
  } finally {
    clearTimeout(timer);
  }
}
