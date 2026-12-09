import { pool } from "@workspace/db";
import { IntegrationError } from "./integrations/security";
import { DESTINATION, SELLCASE_ORIGIN } from "./sellcaseHandoff";

/** Sales pages that read this setting. A course outside this list keeps its own buttons. */
export const SEMINAR_PAGE_SLUGS: readonly string[] = ["ai-starter"];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG = /^[a-z0-9](?:[a-z0-9-]{0,98}[a-z0-9])?$/;

export type SeminarMode = "purchase" | "seminar";
export type SeminarSetting = { mode: SeminarMode; webinarId: string | null; title: string | null };

export function seminarSlug(raw: unknown): string {
  if (typeof raw !== "string" || !SLUG.test(raw)) throw new IntegrationError(400, "課程代碼無效");
  return raw;
}

/** Accepts a bare live-room ID, or any link on the SellCase site that carries one. */
export function parseLiveRoomRef(raw: unknown): string {
  if (typeof raw !== "string") throw new IntegrationError(400, "請貼上 SellCase 直播間連結");
  const value = raw.trim();
  if (!value || value.length > 2000) throw new IntegrationError(400, "請貼上 SellCase 直播間連結");
  if (UUID.test(value)) return value.toLowerCase();
  let url: URL;
  try { url = new URL(value); } catch { throw new IntegrationError(400, "這不是有效的 SellCase 直播間連結"); }
  if (url.origin !== SELLCASE_ORIGIN || url.username || url.password) {
    throw new IntegrationError(400, `連結必須是 ${SELLCASE_ORIGIN} 的直播間連結`);
  }
  const ids = url.pathname.split("/").filter(part => UUID.test(part));
  if (ids.length !== 1) throw new IntegrationError(400, "連結裡找不到直播間 ID，請從 SellCase 複製報名連結");
  return ids[0].toLowerCase();
}

export function parseSeminarInput(body: unknown): SeminarSetting {
  const input = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  if (input.mode !== "purchase" && input.mode !== "seminar") throw new IntegrationError(400, "報名方式無效");
  const rawTitle = typeof input.title === "string" ? input.title.trim() : "";
  if (rawTitle.length > 120) throw new IntegrationError(400, "說明會名稱最多 120 個字");
  const hasLink = typeof input.webinar === "string" && input.webinar.trim() !== "";
  if (input.mode === "seminar") {
    if (!rawTitle) throw new IntegrationError(400, "請填寫說明會名稱");
    return { mode: "seminar", webinarId: parseLiveRoomRef(input.webinar), title: rawTitle };
  }
  // Switching back to purchase keeps the live room on file, so it can be switched on again later.
  return { mode: "purchase", webinarId: hasLink ? parseLiveRoomRef(input.webinar) : null, title: rawTitle || null };
}

export async function getCourseSeminar(slug: string): Promise<SeminarSetting> {
  const { rows: [row] } = await pool.query(
    "SELECT mode,webinar_id,title FROM course_seminars WHERE course_slug=$1", [slug]);
  if (!row) return { mode: "purchase", webinarId: null, title: null };
  const webinarId = typeof row.webinar_id === "string" && UUID.test(row.webinar_id) ? row.webinar_id : null;
  // A seminar without a usable live room must never hide the buy buttons.
  return { mode: row.mode === "seminar" && webinarId ? "seminar" : "purchase", webinarId, title: row.title ?? null };
}

export const seminarEmbedUrl = (webinarId: string) => `${SELLCASE_ORIGIN}/embed/register/${webinarId}`;
export const seminarThanksUrl = (slug: string) => `${DESTINATION}/seminar-thanks/${slug}`;
