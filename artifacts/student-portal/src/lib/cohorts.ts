// Physical cohort (實體課梯次) types, API helpers and Asia/Taipei time utilities.
// Time helpers are pure and browser-timezone independent (Taiwan has no DST: fixed +08:00).

export type CohortStatus = "draft" | "open" | "closed" | "cancelled";

export interface CohortSession {
  startsAt: string;
  endsAt: string;
}

export interface Cohort {
  deliveryMode?: "physical" | "live";
  id: number;
  courseId: number;
  courseSlug: string;
  courseTitle: string;
  name: string;
  location: string;
  newStudentPriceTwd: number;
  alumniPriceTwd: number;
  capacity: number;
  signupDeadline: string;
  status: CohortStatus;
  sessions: CohortSession[];
  notes?: string | null;
  confirmedCount: number;
  heldCount: number;
  registrationCount?: number;
  remainingSeats: number;
  version: number;
}

export interface CohortInput {
  deliveryMode?: "physical" | "live";
  courseId: number;
  name: string;
  location: string;
  newStudentPriceTwd: number;
  alumniPriceTwd: number;
  capacity: number;
  signupDeadline: string;
  status: CohortStatus;
  sessions: CohortSession[];
  notes?: string;
  version?: number;
}

export interface AdminRegistration {
  holdCancellation?: {actorId:number;reason:string;at:string} | null;
  transfers?: { fromName: string; toName: string; reason: string; at: string; actorId: number }[];
  id: string;
  bundleId?: string | null;
  userId: number;
  name: string | null;
  email: string | null;
  phone: string | null;
  status: string;
  paymentStatus: string;
  createdAt: string;
  snapshot: unknown;
  amountTwd: number;
  needsReview?: boolean;
  reviewReason?: string | null;
  expiresAt?: string | null;
}

export interface MyRegistration {
  deliveryMode?: "physical" | "live";
  id: string;
  bundleId?: string | null;
  cohortId: number;
  courseSlug: string;
  courseTitle: string;
  cohortName: string;
  location: string;
  sessions: CohortSession[];
  status: string;
  paymentStatus: string;
  amountTwd: number;
  expiresAt: string | null;
  createdAt: string;
  needsReview: boolean;
  notes?: string | null;
}

export const COHORT_STATUS_LABEL: Record<CohortStatus, string> = {
  draft: "草稿",
  open: "報名中",
  closed: "已截止",
  cancelled: "已取消",
};

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: "include",
    ...init,
    headers: init?.body ? { "Content-Type": "application/json", ...(init?.headers || {}) } : init?.headers,
  });
  const text = await res.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = null; }
  if (!res.ok) {
    const msg = data?.error || data?.message || (res.status === 409
      ? "資料已被其他人更新，請重新整理後再試。"
      : res.status === 403 ? "沒有權限執行此操作。" : `請求失敗（${res.status}）`);
    throw new ApiError(String(msg), res.status);
  }
  return data as T;
}

// ---------- Asia/Taipei time ----------
const TPE_OFFSET_MS = 8 * 60 * 60 * 1000;

/** "2025-03-01T19:00" (Taipei wall clock) -> UTC ISO string. Returns null if invalid. */
export function taipeiLocalToIso(local: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local || "")) return null;
  const d = new Date(`${local}:00+08:00`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** UTC ISO -> "YYYY-MM-DDTHH:mm" Taipei wall clock for datetime-local inputs. */
export function isoToTaipeiLocal(iso: string | null | undefined): string {
  if (!iso) return "";
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "";
  return new Date(t + TPE_OFFSET_MS).toISOString().slice(0, 16);
}

const dateFmt = new Intl.DateTimeFormat("zh-TW", {
  timeZone: "Asia/Taipei", year: "numeric", month: "2-digit", day: "2-digit", weekday: "short",
});
const timeFmt = new Intl.DateTimeFormat("zh-TW", {
  timeZone: "Asia/Taipei", hour: "2-digit", minute: "2-digit", hour12: false,
});

export function formatTaipeiDate(iso: string): string {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? "—" : dateFmt.format(t);
}
export function formatTaipeiTime(iso: string): string {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? "—" : timeFmt.format(t);
}
export function formatTaipeiDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  return `${formatTaipeiDate(iso)} ${formatTaipeiTime(iso)}`;
}
export function formatSession(s: CohortSession): string {
  return `${formatTaipeiDate(s.startsAt)} ${formatTaipeiTime(s.startsAt)}–${formatTaipeiTime(s.endsAt)}`;
}
export function formatTwd(n: number): string {
  return `NT$ ${Number(n || 0).toLocaleString("zh-TW")}`;
}

export interface DraftSession { startsAt: string; endsAt: string } // Taipei local strings

export interface CohortFormValues {
  deliveryMode?: "physical" | "live";
  courseId: string;
  name: string;
  location: string;
  newStudentPriceTwd: string;
  alumniPriceTwd: string;
  capacity: string;
  signupDeadline: string; // local
  status: CohortStatus;
  sessions: DraftSession[];
  notes: string;
}

/**
 * Validate form, mirroring backend parseCohortInput: even drafts need name, location,
 * positive price/capacity and a deadline; only sessions may be empty for drafts.
 * Open requires sessions and a future deadline. Deadline must be strictly before first start.
 */
export function validateCohortForm(v: CohortFormValues, now = Date.now()): string[] {
  const errors: string[] = [];
  if (!v.courseId) errors.push("請選擇課程");
  if (!v.name.trim()) errors.push("請輸入梯次名稱");
  if (!v.location.trim()) errors.push(v.deliveryMode === "live" ? "請填寫直播平台" : "請填寫上課地點（可先填暫定地點）");
  for (const [label, value] of [["新生", v.newStudentPriceTwd], ["舊生", v.alumniPriceTwd]]) {
    const price = Number(value);
    if (!/^\d+$/.test(value) || !Number.isSafeInteger(price) || price <= 0) errors.push(`${label}費用需為大於 0 的 TWD 整數`);
  }
  const cap = Number(v.capacity);
  if (v.capacity === "" || !Number.isInteger(cap) || cap < 1) errors.push("名額需為 1 以上的整數");

  const sessions = v.sessions.filter((s) => s.startsAt || s.endsAt);
  if (v.status === "open" && sessions.length === 0) errors.push("開放報名前至少需要一個上課場次");
  const parsed: { a: number; b: number }[] = [];
  sessions.forEach((s, i) => {
    const a = taipeiLocalToIso(s.startsAt);
    const b = taipeiLocalToIso(s.endsAt);
    if (!a || !b) { errors.push(`第 ${i + 1} 場的開始與結束時間需完整填寫`); return; }
    if (Date.parse(b) <= Date.parse(a)) { errors.push(`第 ${i + 1} 場的結束時間需晚於開始時間`); return; }
    parsed.push({ a: Date.parse(a), b: Date.parse(b) });
  });
  parsed.sort((x, y) => x.a - y.a);
  if (parsed.some((p, i) => i > 0 && p.a < parsed[i - 1].b)) errors.push("場次時間不可重疊");
  const deadline = taipeiLocalToIso(v.signupDeadline);
  if (!deadline) errors.push("請設定報名截止時間");
  if (deadline && parsed.length && Date.parse(deadline) >= parsed[0].a) errors.push("報名截止時間需早於第一場開始時間");
  if (deadline && v.status === "open" && Date.parse(deadline) <= now) errors.push("開放報名時截止時間需在未來");
  return errors;
}

export function formToInput(v: CohortFormValues, version?: number): CohortInput {
  const sessions = v.sessions
    .map((s) => ({ startsAt: taipeiLocalToIso(s.startsAt), endsAt: taipeiLocalToIso(s.endsAt) }))
    .filter((s): s is CohortSession => !!s.startsAt && !!s.endsAt)
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  return {
    courseId: Number(v.courseId),
    deliveryMode: v.deliveryMode ?? "physical",
    name: v.name.trim(),
    location: v.location.trim(),
    newStudentPriceTwd: Number(v.newStudentPriceTwd),
    alumniPriceTwd: Number(v.alumniPriceTwd),
    capacity: Number(v.capacity || 0),
    signupDeadline: taipeiLocalToIso(v.signupDeadline) || "",
    status: v.status,
    sessions,
    notes: v.notes.trim() || undefined,
    ...(version !== undefined ? { version } : {}),
  };
}

export function cohortToForm(c: Cohort): CohortFormValues {
  return {
    courseId: String(c.courseId),
    deliveryMode: c.deliveryMode ?? "physical",
    name: c.name,
    location: c.location || "",
    newStudentPriceTwd: String(c.newStudentPriceTwd ?? ""),
    alumniPriceTwd: String(c.alumniPriceTwd ?? ""),
    capacity: String(c.capacity ?? ""),
    signupDeadline: isoToTaipeiLocal(c.signupDeadline),
    status: c.status,
    sessions: (c.sessions || []).map((s) => ({ startsAt: isoToTaipeiLocal(s.startsAt), endsAt: isoToTaipeiLocal(s.endsAt) })),
    notes: c.notes || "",
  };
}

export function emptyCohortForm(): CohortFormValues {
  return { courseId: "", name: "", location: "", newStudentPriceTwd: "10000", alumniPriceTwd: "8000", capacity: "", signupDeadline: "", status: "draft", sessions: [{ startsAt: "", endsAt: "" }], notes: "" };
}

/** New teaching-operations draft: inherit approved pricing, never old dates or identity. */
export function newPhysicalCohortForm(template: Cohort): CohortFormValues {
  if ((template.deliveryMode ?? "physical") !== "physical") throw new Error("請選擇實體課的價格設定");
  const empty = emptyCohortForm();
  return { ...cohortToForm(template), name: "", status: "draft",
    signupDeadline: empty.signupDeadline, sessions: empty.sessions };
}

/** Student-facing registration state classification. */
export type BookingState = "confirmed" | "pending" | "expired" | "review" | "cancelled";
export function classifyBooking(r: MyRegistration, now = Date.now()): BookingState {
  const st = (r.status || "").toLowerCase();
  if (st === "cancelled" || st === "refunded") return "cancelled";
  if (r.needsReview || st === "needs_review") return "review";
  if (st === "confirmed" || st === "paid") return "confirmed";
  if (st === "expired") return "expired";
  if (r.expiresAt && Date.parse(r.expiresAt) < now) return "expired";
  return "pending";
}

/** Portal is mounted under a base path; the physical checkout lives on the root seminar app. */
export function physicalClassHref(courseSlug: string, cohortId: number): string {
  return `/physical-class?courseSlug=${encodeURIComponent(courseSlug)}&cohortId=${cohortId}`;
}

/** Bundle children are seat reservations, never independently payable. Resume the parent when present. */
export function physicalClassStatusHref(registrationId: string, bundleId?: string | null): string {
  if (bundleId) return `/physical-class/status?bundleId=${encodeURIComponent(bundleId)}`;
  return `/physical-class/status?registrationId=${encodeURIComponent(registrationId)}`;
}
