import crypto from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@workspace/db";
import { usersTable, coursesTable, courseAccessLevelsTable, courseEnrollmentsTable, timedCourseAccessTable as rights,
  staffContentSettingsTable, type StaffContentConfig } from "@workspace/db/schema";
import type { DbExecutor } from "./userEvents";

export const MONTHLY_LIVE_PLAN = "ai-staff-monthly-live-year";
export const STAFF_COURSES = ["ai-staff-gorkbot", "vibecoding"];
/** Courses a one-year right may cover: the package's own, and the ones AI 大學全修班 adds. */
export const TIMED_COURSES = [...STAFF_COURSES, "ai-starter", "ai-middle", "ai-video"];
export type TimedContentSnapshot = {
  version: 1; mode: "timed"; planCode: string; kind: "recordings" | "monthly_live"; months: 12;
  courses: { courseId: number; courseSlug: string; lessonIds: number[] | null }[];
};
export async function readStaffContent(reader: DbExecutor = db) {
  const [row] = await reader.select().from(staffContentSettingsTable).where(eq(staffContentSettingsTable.key, "staff"));
  const value: StaffContentConfig = row?.value ?? { staffAccessLevelId: null, entrepreneurAccessLevelId: null, monthlyLiveEnabled: false };
  return { ...value, version: row?.updatedAt.getTime() ?? 0 };
}
export async function hasStudentHistory(userId: number, reader: DbExecutor = db) {
  const [user] = await reader.select({ role: usersTable.role }).from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  // Staff already receive all course rights without physical enrollment rows.
  if (user?.role === "admin" || user?.role === "sub_admin") return true;
  const [enrollment] = await reader.select({ id: courseEnrollmentsTable.id }).from(courseEnrollmentsTable).where(eq(courseEnrollmentsTable.userId, userId)).limit(1);
  if (enrollment) return true;
  const [purchase] = await reader.select({ id: rights.id }).from(rights).where(eq(rights.userId, userId)).limit(1);
  return !!purchase;
}
export async function timedSnapshot(reader: DbExecutor, planCode: string, kind: TimedContentSnapshot["kind"], includeEntrepreneur = true): Promise<TimedContentSnapshot> {
  const config = await readStaffContent(reader);
  if (config.version === 0) throw new Error("請先在後台儲存套裝內容設定並確認每月直播單元分類");
  const courses: (typeof coursesTable.$inferSelect)[] = await reader.select().from(coursesTable).where(inArray(coursesTable.slug, STAFF_COURSES));
  if (courses.length !== 2 || courses.some(c => !c.isActive)) throw new Error("套裝包含的課程尚未啟用");
  const targets: TimedContentSnapshot["courses"] = [];
  for (const slug of STAFF_COURSES) {
    if (kind === "recordings" && !includeEntrepreneur && slug === "vibecoding") continue;
    const course = courses.find(c => c.slug === slug)!;
    const levelId = kind === "monthly_live" ? null : slug === "ai-staff-gorkbot" ? config.staffAccessLevelId : config.entrepreneurAccessLevelId;
    let lessonIds: number[] | null = null;
    if (levelId !== null) {
      const [level] = await reader.select().from(courseAccessLevelsTable).where(eq(courseAccessLevelsTable.id, levelId));
      if (!level || level.courseId !== course.id || !level.isActive || level.archivedAt || !level.lessonIds.length) throw new Error("套裝影音權限等級無效，請聯繫管理員");
      lessonIds = level.lessonIds;
    }
    targets.push({ courseId: course.id, courseSlug: slug, lessonIds });
  }
  return { version: 1, mode: "timed", planCode, kind, months: 12, courses: targets };
}
/** Calendar year in Taipei; Feb 29 clamps to Feb 28, not March 1. */
export function nextAccessYear(at: Date): Date {
  const local = new Date(at.getTime() + 8 * 3600_000);
  const year = local.getUTCFullYear() + 1, month = local.getUTCMonth();
  const day = Math.min(local.getUTCDate(), new Date(Date.UTC(year, month + 1, 0)).getUTCDate());
  local.setUTCFullYear(year, month, day);
  return new Date(local.getTime() - 8 * 3600_000);
}
export async function fulfillTimedContent(reader: DbExecutor, userId: number, snapshot: TimedContentSnapshot, sourceKey: string) {
  if (snapshot.months !== 12 || !["recordings", "monthly_live"].includes(snapshot.kind) ||
    !snapshot.courses.length || new Set(snapshot.courses.map(c => c.courseId)).size !== snapshot.courses.length) throw new Error("invalid timed access snapshot");
  // Serializes concurrent renewals on separate orders without touching existing rights.
  await reader.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`timed-content:${userId}`},0))`);
  const existing = await reader.select().from(rights).where(and(eq(rights.userId, userId), eq(rights.sourceKey, sourceKey)));
  if (existing.length) {
    if (existing.length !== snapshot.courses.length) throw new Error("incomplete timed access fulfillment");
    return;
  }
  const startsAt = new Date();
  let renewalBase = startsAt;
  if (snapshot.kind === "monthly_live") {
    const previous: { expiresAt: Date }[] = await reader.select({ expiresAt: rights.expiresAt }).from(rights)
      .where(and(eq(rights.userId, userId), eq(rights.kind, "monthly_live")));
    renewalBase = new Date(Math.max(startsAt.getTime(), ...previous.map(r => r.expiresAt.getTime())));
  }
  const expiresAt = nextAccessYear(renewalBase);
  for (const target of snapshot.courses) {
    const [course] = await reader.select().from(coursesTable).where(and(eq(coursesTable.id, target.courseId), eq(coursesTable.slug, target.courseSlug)));
    if (!course || !TIMED_COURSES.includes(target.courseSlug) ||
      (target.lessonIds !== null && (!Array.isArray(target.lessonIds) || target.lessonIds.some(id => !Number.isSafeInteger(id) || id <= 0)))) throw new Error("invalid timed access target");
    await reader.insert(rights).values({ id: crypto.randomUUID(), userId, courseId: target.courseId, kind: snapshot.kind,
      lessonIds: target.lessonIds, sourceKey, planCode: snapshot.planCode, startsAt, expiresAt });
  }
}
