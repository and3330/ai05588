/**
 * Client for AI 創意工坊's partner API (the company's own image platform, cmai-marker.com).
 *
 * The student portal sends image jobs there instead of calling an image vendor itself, so
 * there is one place that talks to the vendor and one place where its cost is tracked.
 * Students keep paying with their AI 大學 credits; 創意工坊 charges the service account
 * the token is bound to. Its docs live in that project at docs/partner-api.md.
 *
 * Config (Replit Secrets): CMAI_PARTNER_URL (site origin), CMAI_PARTNER_TOKEN.
 * IMAGE_PROVIDER=cmai switches the image tools over; anything else keeps the old path.
 */

export type PartnerSize = { size: string; width: number; height: number };

export type PartnerJob = {
  status: "queued" | "processing" | "succeeded" | "failed";
  results: { url: string }[];
  error: string | null;
  code: string | null;
};

export class PartnerError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

const DEFAULT_SIZE = "2048x2048";

function config() {
  const base = (process.env.CMAI_PARTNER_URL ?? "").replace(/\/+$/, "");
  const token = process.env.CMAI_PARTNER_TOKEN ?? "";
  return { base, token };
}

export function cmaiConfigured(): boolean {
  const { base, token } = config();
  // Plain http is accepted only for a stand-in server on this machine during development.
  const local = process.env.NODE_ENV !== "production" && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(base);
  return (/^https:\/\//.test(base) || local) && token.length > 0;
}

/** True when the image tools should go through 創意工坊. */
export function useCmaiForImages(): boolean {
  return process.env.IMAGE_PROVIDER === "cmai" && cmaiConfigured();
}

export function imageWatermark(): boolean {
  return process.env.CMAI_IMAGE_WATERMARK === "true";
}

/** The partner API isolates jobs and uploads per owner_ref; one per student. */
export function ownerRefFor(userId: number): string {
  return `aiu-${userId}`;
}

async function call(path: string, init: RequestInit = {}): Promise<unknown> {
  const { base, token } = config();
  const res = await fetch(`${base}/api/v1/partner${path}`, {
    ...init,
    // The partner API refuses anything that looks like a browser request, so no Origin is sent.
    headers: { Authorization: `Bearer ${token}`, ...(init.headers ?? {}) },
    signal: AbortSignal.timeout(30_000),
  });
  const body = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
  if (!res.ok) throw new PartnerError(res.status, body.code ?? "unknown", body.error ?? `HTTP ${res.status}`);
  return body;
}

/** `data:image/png;base64,...` -> bytes and type; null for anything else. */
export function parseDataUrl(value: string): { mime: string; bytes: Buffer } | null {
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=\s]+)$/.exec(value);
  if (!match) return null;
  return { mime: match[1], bytes: Buffer.from(match[2], "base64") };
}

/**
 * The partner API only takes public https image URLs. Students upload from the browser as
 * data URLs, so those are handed to its upload endpoint first (which also strips EXIF).
 */
export async function toPartnerImageUrl(value: string, ownerRef: string): Promise<string> {
  if (/^https:\/\//.test(value)) return value;
  const parsed = parseDataUrl(value);
  if (!parsed) throw new PartnerError(400, "unsupported_file_type", "參考圖片格式不支援，請使用 JPG、PNG 或 WEBP。");
  const form = new FormData();
  form.append("owner_ref", ownerRef);
  form.append("file", new Blob([new Uint8Array(parsed.bytes)], { type: parsed.mime }), `ref.${parsed.mime.split("/")[1]}`);
  const body = (await call("/uploads", { method: "POST", body: form })) as { url: string };
  return body.url;
}

let sizesCache: { at: number; sizes: PartnerSize[] } | null = null;

async function partnerSizes(): Promise<PartnerSize[]> {
  if (sizesCache && Date.now() - sizesCache.at < 60 * 60_000) return sizesCache.sizes;
  const body = (await call("/pricing")) as { images?: { sizes?: PartnerSize[] } };
  const sizes = body.images?.sizes ?? [];
  sizesCache = { at: Date.now(), sizes };
  return sizes;
}

/**
 * The portal's size list and the partner's are different lists. Pick the partner size with
 * the closest shape, and among those the closest pixel count.
 */
export function closestSize(requested: string, sizes: PartnerSize[]): string {
  const [w, h] = requested.split("x").map(Number);
  if (!w || !h || sizes.length === 0) return DEFAULT_SIZE;
  if (sizes.some(s => s.size === requested)) return requested;
  const ratio = Math.log(w / h);
  const area = w * h;
  let best = sizes[0];
  let bestScore = Infinity;
  for (const s of sizes) {
    const score = Math.abs(Math.log(s.width / s.height) - ratio) * 10 + Math.abs(Math.log((s.width * s.height) / area));
    if (score < bestScore) { best = s; bestScore = score; }
  }
  return best.size;
}

export async function createImageJob(input: {
  prompt: string;
  size: string;
  referenceImages: string[];
  count: number;
  ownerRef: string;
  /** Same key on a retry returns the same job, so nothing is generated or charged twice. */
  idempotencyKey: string;
}): Promise<string> {
  const size = closestSize(input.size, await partnerSizes().catch(() => []));
  const urls: string[] = [];
  for (const image of input.referenceImages) urls.push(await toPartnerImageUrl(image, input.ownerRef));
  const body = (await call("/images", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Idempotency-Key": input.idempotencyKey },
    body: JSON.stringify({
      prompt: input.prompt,
      size,
      count: input.count,
      watermark: imageWatermark(),
      owner_ref: input.ownerRef,
      external_ref: input.idempotencyKey,
      ...(urls.length > 0 ? { reference_image_urls: urls } : {}),
    }),
  })) as { job_id: string };
  return body.job_id;
}

export async function getImageJob(jobId: string, ownerRef: string): Promise<PartnerJob> {
  return (await call(`/jobs/${encodeURIComponent(jobId)}?owner_ref=${encodeURIComponent(ownerRef)}`)) as PartnerJob;
}

/**
 * What the student gets back when a job ends: nothing for a full set, the price of each
 * missing image for a partial one, everything when it failed. Never more than was paid.
 */
export function refundForJob(job: Pick<PartnerJob, "status" | "results">, requested: number, pricePerImage: number): number {
  if (job.status !== "succeeded" && job.status !== "failed") return 0;
  const delivered = job.status === "succeeded" ? Math.min(job.results.length, requested) : 0;
  return Math.max(0, requested - delivered) * pricePerImage;
}
