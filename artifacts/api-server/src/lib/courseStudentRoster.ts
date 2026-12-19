import { and, asc, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import {
  usersTable as users, courseEnrollmentsTable as enrollments, timedCourseAccessTable as timed,
  courseSeatEntitlementsTable as seats, cohortRegistrationsTable as registrations,
  physicalCohortsTable as cohorts, courseAccessEntitlementsTable as levels, lessonsTable as lessons, coursesTable as courses,
} from "@workspace/db/schema";
import type { CourseStudentRoster } from "@workspace/api-zod";
import type { db } from "@workspace/db";
import { getUserCourseAccess, isLessonAllowedByCourseAccess } from "./courseAccess";
import { paidCourseBuyer } from "./coursePaidBuyers";

/** 名單只含付款學員與同行者（coursePaidBuyers）；每個人的權益欄位仍照播放用的同一套判斷，不從會員到期日推測。 */
export async function getCourseStudentRoster(
  reader: Pick<typeof db, "select">, courseId: number, q: string, page: number,
): Promise<CourseStudentRoster> {
  const pageSize = 20;
  const [{ now }] = await reader.select({ now: sql<Date>`clock_timestamp()` }).from(sql`(SELECT 1) AS clock_source`);
  const asOf = new Date(now);
  const [course] = await reader.select({ slug: courses.slug }).from(courses).where(eq(courses.id, courseId)).limit(1);
  // 只列買過這門課的人：本人付款，或付款訂單裡的同行者。手動開通、贈送、沒付款的報名都不列。
  const scope = course ? paidCourseBuyer(sql`${users.id}`, courseId, course.slug) : sql`false`;
  // Treat %/_ as literal search characters, not SQL wildcards.
  const pattern = `%${q.trim().replace(/[\\%_]/g, "\\$&")}%`;
  const filter = and(scope, q.trim() ? or(ilike(users.name, pattern), ilike(users.email, pattern)) : undefined);
  const [{ total }] = await reader.select({ total: sql<number>`count(*)::int` }).from(users).where(filter);
  const people = await reader.select({ id: users.id, name: users.name, email: users.email, role: users.role })
    .from(users).where(filter).orderBy(asc(users.id)).limit(pageSize).offset((page - 1) * pageSize);
  const result: CourseStudentRoster = { students: [], total, page, pageSize, asOf: asOf.toISOString() };
  if (!people.length) return result;
  const ids = people.map(p => p.id);
  const [permanent, periods, purchasedSeats, bookings, scopes, courseLessons] = [
    await reader.select().from(enrollments).where(and(eq(enrollments.courseId, courseId), inArray(enrollments.userId, ids))),
    await reader.select().from(timed).where(and(eq(timed.courseId, courseId), inArray(timed.userId, ids))).orderBy(desc(timed.expiresAt)),
    await reader.select({ id: seats.id, userId: seats.userId, deliveryMode: seats.deliveryMode, registrationId: seats.registrationId })
      .from(seats).where(and(eq(seats.courseId, courseId), inArray(seats.userId, ids), sql`${seats.revokedAt} IS NULL`)),
    await reader.select({
      id: registrations.id, userId: registrations.userId, cohortId: cohorts.id, cohortName: cohorts.name,
      deliveryMode: cohorts.deliveryMode, status: registrations.status, paymentStatus: registrations.paymentStatus,
      expiresAt: registrations.expiresAt,
    }).from(registrations).innerJoin(cohorts, eq(cohorts.id, registrations.cohortId))
      .where(and(eq(cohorts.courseId, courseId), inArray(registrations.userId, ids))).orderBy(desc(registrations.createdAt)),
    await reader.select({ userId: levels.userId, title: levels.levelTitle }).from(levels)
      .where(and(eq(levels.courseId, courseId), inArray(levels.userId, ids))),
    await reader.select({ id: lessons.id, tierRequired: lessons.tierRequired, contentKind: lessons.contentKind })
      .from(lessons).where(eq(lessons.courseId, courseId)),
  ] as const;
  // Bounded page size, serial per-user access reads avoid flooding the shared pool.
  for (const person of people) {
    const access = await getUserCourseAccess(person.id, courseId, reader);
    const enrollment = permanent.find(e => e.userId === person.id);
    result.students.push({
      ...person, enrolled: access.enrolled,
      allowedLessonCount: courseLessons.filter(l => isLessonAllowedByCourseAccess(access, l.id, l.tierRequired)).length,
      totalLessonCount: courseLessons.length,
      permanent: enrollment ? {
        mode: enrollment.accessMode, source: enrollment.grantSource ?? enrollment.source,
        grantedAt: enrollment.createdAt.toISOString(),
        levels: [...new Set(scopes.filter(s => s.userId === person.id).map(s => s.title))],
      } : null,
      timedRights: periods.filter(t => t.userId === person.id).map(t => ({
        id: t.id, kind: t.kind, planCode: t.planCode,
        startsAt: t.startsAt.toISOString(), expiresAt: t.expiresAt.toISOString(),
        status: t.expiresAt <= asOf ? "expired" : t.startsAt > asOf ? "upcoming" : "active",
        lessonCount: courseLessons.filter(l =>
          l.contentKind === (t.kind === "recordings" ? "recording" : "monthly_live")
          && (t.lessonIds === null || t.lessonIds.includes(l.id))).length,
      })),
      seats: purchasedSeats.filter(s => s.userId === person.id).map(({ userId: _, ...s }) => s),
      registrations: bookings.filter(b => b.userId === person.id).map(({ userId: _, expiresAt, ...b }) => ({
        ...b, status: b.status === "held" && expiresAt <= asOf ? "expired" : b.status,
      })),
    });
  }
  return result;
}
