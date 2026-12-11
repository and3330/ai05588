import { pool } from "@workspace/db";

/**
 * Who a "by course" campaign goes to: members who own the course right now.
 * Same rule as sale ownership (courseAccess.getUserOwnedCourseSlugs): a course
 * enrollment, or a recordings period that is running. Monthly-live gifts alone
 * do not count, and a refund that revoked the enrollment drops the member.
 *
 * These members are not added to the subscriber list. Anyone who unsubscribed
 * or bounced there is still left out.
 */

export type CourseAudienceMember = {
  userId: number; email: string; name: string;
  subscriberId: number | null; subscriberStatus: string | null;
};

const OWNS = `(
  EXISTS (SELECT 1 FROM course_enrollments e WHERE e.user_id = u.id AND e.course_id = ANY($1::int[]))
  OR EXISTS (SELECT 1 FROM timed_course_access t WHERE t.user_id = u.id AND t.course_id = ANY($1::int[])
    AND t.kind = 'recordings' AND t.starts_at <= clock_timestamp() AND t.expires_at > clock_timestamp())
)`;

/** Positive, de-duplicated course ids; anything else is refused. */
export function parseCourseIds(value: unknown): number[] | null {
  if (value === undefined || value === null) return [];
  const list = typeof value === "string" ? value.split(",").filter(Boolean) : value;
  if (!Array.isArray(list) || list.length > 50) return null;
  const ids = list.map(v => Number(v));
  if (ids.some(n => !Number.isInteger(n) || n <= 0 || n > 2147483647)) return null;
  return [...new Set(ids)];
}

/** Every owner of any of the courses, one row per email address. */
export async function courseAudienceMembers(courseIds: number[]): Promise<CourseAudienceMember[]> {
  if (courseIds.length === 0) return [];
  const { rows } = await pool.query(`
    SELECT DISTINCT ON (lower(trim(u.email))) u.id AS user_id, lower(trim(u.email)) AS email, u.name,
      s.id AS subscriber_id, s.status AS subscriber_status
    FROM users u LEFT JOIN newsletter_subscribers s ON lower(s.email) = lower(trim(u.email))
    WHERE u.lifecycle_stage <> 'blacklist' AND trim(u.email) <> '' AND ${OWNS}
    ORDER BY lower(trim(u.email)), u.id`, [courseIds]);
  return rows.map(r => ({
    userId: r.user_id, email: r.email, name: r.name,
    subscriberId: r.subscriber_id ?? null, subscriberStatus: r.subscriber_status ?? null,
  }));
}

/** Split into those who get the mail and those left out because they opted out or bounced. */
export function splitCourseAudience(members: CourseAudienceMember[]) {
  const blocked = (m: CourseAudienceMember) => m.subscriberStatus === "unsubscribed" || m.subscriberStatus === "bounced";
  return { recipients: members.filter(m => !blocked(m)), optedOut: members.filter(blocked) };
}

/** Courses an admin can pick, with how many members own each. */
export async function listAudienceCourses() {
  const { rows } = await pool.query(`
    SELECT c.id, c.slug, c.title, (
      SELECT count(*)::int FROM users u WHERE u.lifecycle_stage <> 'blacklist' AND (
        EXISTS (SELECT 1 FROM course_enrollments e WHERE e.user_id = u.id AND e.course_id = c.id)
        OR EXISTS (SELECT 1 FROM timed_course_access t WHERE t.user_id = u.id AND t.course_id = c.id
          AND t.kind = 'recordings' AND t.starts_at <= clock_timestamp() AND t.expires_at > clock_timestamp()))
    ) AS students
    FROM courses c ORDER BY c.id`);
  return rows as Array<{ id: number; slug: string; title: string; students: number }>;
}

/** The ids that are real courses; used to refuse a campaign aimed at a course that does not exist. */
export async function existingCourseIds(courseIds: number[]) {
  if (courseIds.length === 0) return [];
  const { rows } = await pool.query(`SELECT id FROM courses WHERE id = ANY($1::int[])`, [courseIds]);
  return rows.map(r => r.id as number);
}
