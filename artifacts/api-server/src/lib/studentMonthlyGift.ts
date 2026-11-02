import { sql } from "drizzle-orm";
import type { DbExecutor } from "./userEvents";

/** One welcome year per student; does not overwrite paid/older access. */
export async function ensureStudentMonthlyGift(tx: DbExecutor, userId?: number) {
  await tx.execute(sql`
    INSERT INTO timed_course_access(id,user_id,course_id,kind,lesson_ids,source_key,plan_code,starts_at,expires_at)
    SELECT gen_random_uuid()::text, e.user_id,c.id,'monthly_live',NULL,
      'student-monthly-gift-v1','student-monthly-gift',now(),now()+interval '1 year'
    FROM (SELECT DISTINCT user_id FROM course_enrollments
      WHERE ${userId === undefined ? sql`true` : sql`user_id=${userId}`}) e
    CROSS JOIN courses c
    WHERE c.slug IN ('vibecoding','ai-staff-gorkbot') AND c.is_active=true
    ON CONFLICT DO NOTHING`);
}
