// 電子報的「課程學員」標籤：每門課一個標籤「學員：<課程名稱>」，貼在買過這門課的人身上（判斷見 coursePaidBuyers）。
// 同步會補上新學員、拿掉已不符合的人（例如退款）的標籤、清掉課程改名後留下的舊標籤。
// 不改訂閱狀態：已退訂或退信的人照樣不會收到信。
import { sql } from "drizzle-orm";
import { db } from "@workspace/db";
import { paidCourseBuyer } from "./coursePaidBuyers";

export const COURSE_TAG_PREFIX = "學員：";
export const courseStudentTag = (title: string) => `${COURSE_TAG_PREFIX}${title.trim()}`;

export type CourseTagSync = { courseId: number; slug: string; title: string; tag: string; students: number; created: number; tagged: number; untagged: number };
type Writer = Pick<typeof db, "execute">;
const count = (r: { rowCount?: number | null }) => r.rowCount ?? 0;

export async function syncCourseStudentTags(writer: Writer = db): Promise<{ courses: CourseTagSync[]; staleTagsRemoved: number }> {
  const { rows: courses } = await writer.execute<{ id: number; slug: string; title: string }>(sql`SELECT id, slug, title FROM courses ORDER BY id`);
  const out: CourseTagSync[] = [];
  for (const c of courses) {
    const tag = courseStudentTag(c.title);
    // 一個 Email 一筆；同一個 Email 有多個帳號時取最早的。
    const buyers = sql`(SELECT DISTINCT ON (lower(trim(u.email))) lower(trim(u.email)) AS email, u.name, u.id
      FROM users u WHERE ${paidCourseBuyer(sql`u.id`, c.id, c.slug)} ORDER BY lower(trim(u.email)), u.id)`;
    const { rows: [{ n }] } = await writer.execute<{ n: number }>(sql`SELECT count(*)::int AS n FROM ${buyers} b`);
    const created = count(await writer.execute(sql`
      INSERT INTO newsletter_subscribers(email, name, tags, source, user_id)
      SELECT b.email, b.name, ARRAY[${tag}]::text[], 'course_student_sync', b.id FROM ${buyers} b
      ON CONFLICT (email) DO NOTHING`));
    const tagged = count(await writer.execute(sql`
      UPDATE newsletter_subscribers s SET tags = array_append(COALESCE(s.tags, '{}'), ${tag}), updated_at = now()
      WHERE NOT (COALESCE(s.tags, '{}') @> ARRAY[${tag}]::text[]) AND lower(s.email) IN (SELECT b.email FROM ${buyers} b)`));
    const untagged = count(await writer.execute(sql`
      UPDATE newsletter_subscribers s SET tags = array_remove(s.tags, ${tag}), updated_at = now()
      WHERE s.tags @> ARRAY[${tag}]::text[] AND lower(s.email) NOT IN (SELECT b.email FROM ${buyers} b)`));
    out.push({ courseId: c.id, slug: c.slug, title: c.title, tag, students: n, created, tagged, untagged });
  }
  // 課程改名或刪除後留下的「學員：」標籤已經沒有人維護，拿掉以免選到過期名單。
  const current = out.map(c => c.tag);
  const staleTagsRemoved = count(await writer.execute(sql`
    UPDATE newsletter_subscribers s
    SET tags = ARRAY(SELECT t FROM unnest(s.tags) t WHERE t NOT LIKE ${COURSE_TAG_PREFIX + "%"} OR t = ANY(${sql`ARRAY[${sql.join(current.map(t => sql`${t}`), sql`, `)}]::text[]`})),
        updated_at = now()
    WHERE EXISTS (SELECT 1 FROM unnest(s.tags) t WHERE t LIKE ${COURSE_TAG_PREFIX + "%"} AND NOT (t = ANY(${sql`ARRAY[${sql.join(current.map(t => sql`${t}`), sql`, `)}]::text[]`})))`));
  return { courses: out, staleTagsRemoved };
}
