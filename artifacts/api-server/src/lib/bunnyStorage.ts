import { randomUUID } from "crypto";

const STORAGE_ZONE = process.env.BUNNY_STORAGE_ZONE || "";
const STORAGE_PASSWORD = process.env.BUNNY_STORAGE_PASSWORD || "";
const STORAGE_REGION = (process.env.BUNNY_STORAGE_REGION || "").toLowerCase().trim();
const PULL_ZONE_HOSTNAME = (process.env.BUNNY_PULL_ZONE_HOSTNAME || "").replace(/^https?:\/\//, "").replace(/\/+$/, "");

export function isBunnyConfigured(): boolean {
  return Boolean(STORAGE_ZONE && STORAGE_PASSWORD && PULL_ZONE_HOSTNAME);
}

function getStorageHost(): string {
  let region = STORAGE_REGION.replace(/^https?:\/\//, "").replace(/\/+$/, "").trim();
  const idx = region.indexOf("storage.bunnycdn.com");
  if (idx !== -1) {
    region = region.slice(0, idx).replace(/\.+$/, "");
  }
  if (!region || region === "default" || region === "de") {
    return "storage.bunnycdn.com";
  }
  return `${region}.storage.bunnycdn.com`;
}

function sanitizeFilename(name: string): string {
  const cleaned = name.replace(/[^\w.\-]+/g, "_").replace(/_+/g, "_");
  return cleaned.length > 80 ? cleaned.slice(-80) : cleaned;
}

export function buildObjectPath(originalName: string): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const id = randomUUID();
  const safeName = sanitizeFilename(originalName || "file");
  return `resources/${yyyy}/${mm}/${id}-${safeName}`;
}

export function getPublicUrl(objectPath: string): string {
  return `https://${PULL_ZONE_HOSTNAME}/${objectPath.replace(/^\/+/, "")}`;
}

export function isBunnyPublicUrl(url: string): boolean {
  if (!PULL_ZONE_HOSTNAME) return false;
  try {
    const u = new URL(url);
    return u.protocol === "https:" && u.hostname === PULL_ZONE_HOSTNAME;
  } catch {
    return false;
  }
}

export async function uploadToBunny(
  objectPath: string,
  body: Buffer,
  contentType: string,
): Promise<string> {
  if (!isBunnyConfigured()) {
    throw new Error("Bunny Storage is not configured");
  }
  const host = getStorageHost();
  const url = `https://${host}/${STORAGE_ZONE}/${objectPath.replace(/^\/+/, "")}`;
  const res = await fetch(url, {
    method: "PUT",
    headers: {
      AccessKey: STORAGE_PASSWORD,
      "Content-Type": contentType || "application/octet-stream",
      Accept: "application/json",
    },
    body,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Bunny upload failed (${res.status}): ${text}`);
  }
  return getPublicUrl(objectPath);
}

export async function deleteFromBunny(objectPathOrUrl: string): Promise<void> {
  if (!isBunnyConfigured()) return;
  let objectPath = objectPathOrUrl;
  if (objectPathOrUrl.startsWith("http")) {
    if (!objectPathOrUrl.includes(PULL_ZONE_HOSTNAME)) return;
    objectPath = objectPathOrUrl.split(PULL_ZONE_HOSTNAME + "/")[1] || "";
  }
  if (!objectPath) return;
  const host = getStorageHost();
  const url = `https://${host}/${STORAGE_ZONE}/${objectPath.replace(/^\/+/, "")}`;
  await fetch(url, {
    method: "DELETE",
    headers: { AccessKey: STORAGE_PASSWORD },
  }).catch(() => undefined);
}
