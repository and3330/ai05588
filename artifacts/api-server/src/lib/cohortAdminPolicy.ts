export type CohortInput = {
  courseId: number;
  name: string;
  location: string;
  deliveryMode: "physical" | "live";
  priceTwd: number;
  newStudentPriceTwd: number;
  alumniPriceTwd: number;
  capacity: number;
  signupDeadline: Date;
  status: "draft" | "open" | "closed" | "cancelled";
  sessions: { startsAt: string; endsAt: string }[];
  notes: string | null;
};

export class CohortInputError extends Error {
  constructor(message: string, public statusCode = 400) { super(message); }
}

export const CANCELLED_COHORT_REVIEW_REASON = "班次已取消，款項需人工處理；尚未退款";

// JSONB may reorder object keys; compare actual instants, not JSON text.
function sameSessions(a: CohortInput["sessions"], b: CohortInput["sessions"]) {
  const normalized = (items: CohortInput["sessions"]) => items
    .map(s => [Date.parse(s.startsAt), Date.parse(s.endsAt)])
    .sort((x, y) => x[0] - y[0]);
  const left = normalized(a), right = normalized(b);
  return left.length === right.length && left.every((s, i) =>
    s.every((time, j) => Number.isFinite(time) && time === right[i][j]));
}

export function positiveInteger(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0 || value > 2147483647) {
    throw new CohortInputError(`${label} 必須是正整數`);
  }
  return value;
}

function text(value: unknown, label: string, max: number): string {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) {
    throw new CohortInputError(`${label} 不可空白且不得超過 ${max} 字`);
  }
  return value.trim();
}

function isoDate(value: unknown, label: string): Date {
  // Require an explicit offset. A browser/server timezone must never change a
  // booked Taipei schedule when the same request is parsed somewhere else.
  if (typeof value !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d{1,3})?)?(?:Z|[+-]\d\d:\d\d)$/.test(value)) {
    throw new CohortInputError(`${label} 必須包含時區的 ISO 日期`);
  }
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) throw new CohortInputError(`${label} 日期無效`);
  return date;
}

export function parseCohortInput(raw: unknown, now = new Date()): CohortInput {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new CohortInputError("資料格式錯誤");
  const data = raw as Record<string, unknown>;
  const status = data.status;
  const deliveryMode = data.deliveryMode === undefined ? "physical" : data.deliveryMode;
  if (deliveryMode !== "physical" && deliveryMode !== "live") throw new CohortInputError("授課方式無效");
  if (status !== "draft" && status !== "open" && status !== "closed" && status !== "cancelled") throw new CohortInputError("班次狀態無效");
  if (!Array.isArray(data.sessions) || data.sessions.length > 100) throw new CohortInputError("課程日期格式無效（最多 100 堂）");
  const sessions = data.sessions.map((item, index) => {
    if (!item || typeof item !== "object") throw new CohortInputError("課程日期格式無效");
    const start = isoDate(item.startsAt, `第 ${index + 1} 堂開始時間`);
    const end = isoDate(item.endsAt, `第 ${index + 1} 堂結束時間`);
    if (end <= start) throw new CohortInputError("課程結束時間必須晚於開始時間");
    return { startsAt: start.toISOString(), endsAt: end.toISOString() };
  }).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  if (sessions.some((session, index) => index > 0 && session.startsAt < sessions[index - 1].endsAt)) {
    throw new CohortInputError("課程時段不可重疊");
  }
  const signupDeadline = isoDate(data.signupDeadline, "報名截止時間");
  if (sessions.length && signupDeadline >= new Date(sessions[0].startsAt)) throw new CohortInputError("報名截止時間必須早於第一堂課");
  if (status === "open" && (!sessions.length || signupDeadline <= now)) throw new CohortInputError("開放報名須有確定日期，且尚未截止");
  let notes: string | null = null;
  if (data.notes !== null && data.notes !== undefined && data.notes !== "") notes = text(data.notes, "備註", 5000);
  const newStudentPriceTwd = positiveInteger(
    data.newStudentPriceTwd !== undefined ? data.newStudentPriceTwd : data.priceTwd !== undefined ? data.priceTwd : 10000,
    "新生費用",
  );
  const alumniPriceTwd = positiveInteger(data.alumniPriceTwd === undefined ? 8000 : data.alumniPriceTwd, "舊生費用");
  return {
    courseId: positiveInteger(data.courseId, "課程 ID"), name: text(data.name, "班次名稱", 200),
    deliveryMode, location: text(data.location, deliveryMode === "live" ? "直播平台" : "上課地點", 1000), priceTwd: newStudentPriceTwd, newStudentPriceTwd, alumniPriceTwd,
    capacity: positiveInteger(data.capacity, "名額"), signupDeadline, status, sessions, notes,
  };
}

export function assertSafeCohortEdit(
  current: CohortInput,
  next: CohortInput,
  hasBookings: boolean,
  occupiedSeats: number,
) {
  if (current.status === "cancelled" && next.status !== "cancelled") throw new CohortInputError("已取消班次不可重新開放", 409);
  if (next.capacity < occupiedSeats) throw new CohortInputError("名額不可少於已確認與保留名額", 409);
  if (hasBookings && (
    (current.deliveryMode ?? "physical") !== next.deliveryMode ||
    current.courseId !== next.courseId || current.name !== next.name || current.location !== next.location ||
    current.priceTwd !== next.priceTwd || current.newStudentPriceTwd !== next.newStudentPriceTwd ||
    current.alumniPriceTwd !== next.alumniPriceTwd || current.signupDeadline.getTime() !== next.signupDeadline.getTime() ||
    !sameSessions(current.sessions, next.sessions) || next.status === "draft"
  )) throw new CohortInputError("已有報名紀錄，不可變更授課方式、課程、日期、地點或價格；請建立新班次", 409);
}

export function csvCell(value: unknown): string {
  let string = value === null || value === undefined ? "" : String(value);
  if (/^[\s\u0000-\u001f]*[=+\-@]/.test(string) || /^[\t\r\n]/.test(string)) string = `'${string}`;
  return `"${string.replace(/"/g, '""')}"`;
}