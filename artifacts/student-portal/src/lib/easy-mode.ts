// 簡易版（長輩大字版）的偏好與判斷。只存在這台裝置的瀏覽器，依帳號分開記，不碰資料庫。
export type PortalMode = "easy" | "full";
export type TextSize = "large" | "xlarge";
export interface PortalView { mode: PortalMode | null; size: TextSize }

const DEFAULT_VIEW: PortalView = { mode: null, size: "large" };
const storageKey = (userId: number) => `portal-view:${userId}`;

export function parseView(raw: string | null): PortalView {
  if (!raw) return DEFAULT_VIEW;
  try {
    const value = JSON.parse(raw) as Partial<PortalView> | null;
    return {
      mode: value?.mode === "easy" || value?.mode === "full" ? value.mode : null,
      size: value?.size === "xlarge" ? "xlarge" : "large",
    };
  } catch {
    return DEFAULT_VIEW;
  }
}

// Kept in memory too, so a browser that refuses storage does not ask the question again on every page.
const cache = new Map<number, PortalView>();
const listeners = new Set<() => void>();

export function readView(userId: number): PortalView {
  const known = cache.get(userId);
  if (known) return known;
  let raw: string | null = null;
  try { raw = localStorage.getItem(storageKey(userId)); } catch { /* storage unavailable */ }
  const view = parseView(raw);
  cache.set(userId, view);
  return view;
}

export function saveView(userId: number, change: Partial<PortalView>) {
  const next = { ...readView(userId), ...change };
  cache.set(userId, next);
  try { localStorage.setItem(storageKey(userId), JSON.stringify(next)); } catch { /* storage unavailable */ }
  listeners.forEach((listener) => listener());
}

export function subscribeView(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/**
 * Body text size of 簡易版 in CSS px. `phonePx` is what the phone makes of normal text (16 unless the student has
 * enlarged it). Our size replaces the phone's instead of adding to it: never smaller than the phone's own up to 24,
 * and limited by the screen width so that a line still holds enough characters.
 */
export function easyTextPx(phonePx: number, screenWidth: number, size: TextSize): number {
  const phone = Number.isFinite(phonePx) && phonePx > 0 ? phonePx : 16;
  const large = Math.min(Math.max(phone, 20), 24);
  const [wanted, perLine] = size === "xlarge" ? [large * 1.15, 13] : [large, 15];
  return Math.max(16, Math.min(wanted, screenWidth / perLine));
}

export interface EasyCourse {
  completedLessons: number;
  totalLessons: number;
  accessibleLessons?: number | null;
  enrolled: boolean;
  comingSoon: boolean;
}

/** Lessons done out of the lessons this student may watch. */
export function courseProgress(course: EasyCourse) {
  const total = typeof course.accessibleLessons === "number" ? course.accessibleLessons : course.totalLessons;
  return { done: Math.min(course.completedLessons, total), total };
}

/** The course to carry on with: the first one held that still has lessons left, else the first held. */
export function courseToResume<T extends EasyCourse>(courses: T[]): T | null {
  const held = courses.filter((course) => course.enrolled && !course.comingSoon);
  return held.find((course) => { const p = courseProgress(course); return p.done < p.total; }) ?? held[0] ?? null;
}

export interface StepLesson { completed: boolean; submitted: boolean; requireAssignment: boolean }
export interface StepNext { unlocked: boolean; tierLocked?: boolean; releaseDate?: string | null }
export type LessonStep = "finish" | "assignment" | "next" | "waiting" | "not-included" | "locked" | "end";

/** The one thing to do next on a lesson page. The server decides what is unlocked; this only words it. */
export function lessonStep(lesson: StepLesson, next: StepNext | null, now = Date.now()): LessonStep {
  if (!lesson.completed) return "finish";
  if (lesson.requireAssignment && !lesson.submitted) return "assignment";
  if (!next) return "end";
  if (next.unlocked) return "next";
  if (next.tierLocked) return "not-included";
  if (next.releaseDate && Date.parse(next.releaseDate) > now) return "waiting";
  return "locked";
}

const TAIPEI = "Asia/Taipei";
const dayFmt = new Intl.DateTimeFormat("zh-TW", { timeZone: TAIPEI, month: "long", day: "numeric", weekday: "long" });
const clockFmt = new Intl.DateTimeFormat("en-GB", { timeZone: TAIPEI, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

export function spokenDay(iso: string): string { return dayFmt.format(new Date(iso)); }

/** 14:00 → 下午 2:00, the way it is said aloud. */
export function spokenTime(iso: string): string {
  const [hour, minute] = clockFmt.format(new Date(iso)).split(":");
  const h = Number(hour);
  const part = h < 6 ? "凌晨" : h < 12 ? "上午" : h < 13 ? "中午" : h < 18 ? "下午" : "晚上";
  return `${part} ${h % 12 === 0 ? 12 : h % 12}:${minute}`;
}

/** 下午 2:00 到 5:00; the part of the day is repeated only when it changes. */
export function spokenRange(startsAt: string, endsAt: string): string {
  const start = spokenTime(startsAt), end = spokenTime(endsAt);
  return `${start} 到 ${start.slice(0, 2) === end.slice(0, 2) ? end.slice(3) : end}`;
}
