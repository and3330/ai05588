import { sql, type SQL } from "drizzle-orm";
import { courseEnrollmentsTable, coursesTable, timedCourseAccessTable } from "@workspace/db/schema";
import type { CoreProduct, CourseDownloadGrant } from "./digitalProductCore";
import { productNameFor, type DigitalLang } from "./digitalProductPolicy";

export const STAFF_BONUS_COURSE = "ai-staff-gorkbot" as const;
export const STAFF_BONUS_PRODUCTS = ["ai-employee-pack-basic", "ai-employee-pack-advanced"] as const;

/** Exact products only: no implicit access to future digital products or admin role bypass. */
export function isStaffBonusProduct(slug: string) {
  return STAFF_BONUS_PRODUCTS.some(value => value === slug);
}

type BonusReader = { execute(query: SQL): Promise<{ rows: Record<string, unknown>[] }> };

/** Read current course rights, not the helper that grants admins every course. No writes/backfill. */
export async function readStaffBonusGrant(reader: BonusReader, userId: number): Promise<CourseDownloadGrant | null> {
  const result = await reader.execute(sql`
    SELECT ${courseEnrollmentsTable.createdAt} AS "grantedAt"
    FROM ${courseEnrollmentsTable}
    INNER JOIN ${coursesTable} ON ${coursesTable.id} = ${courseEnrollmentsTable.courseId}
    WHERE ${courseEnrollmentsTable.userId} = ${userId} AND ${coursesTable.slug} = ${STAFF_BONUS_COURSE}
    UNION ALL
    SELECT ${timedCourseAccessTable.startsAt} AS "grantedAt"
    FROM ${timedCourseAccessTable}
    INNER JOIN ${coursesTable} ON ${coursesTable.id} = ${timedCourseAccessTable.courseId}
    WHERE ${timedCourseAccessTable.userId} = ${userId} AND ${coursesTable.slug} = ${STAFF_BONUS_COURSE}
      AND ${timedCourseAccessTable.kind} = 'recordings'
      AND ${timedCourseAccessTable.startsAt} <= clock_timestamp()
      AND ${timedCourseAccessTable.expiresAt} > clock_timestamp()
    ORDER BY "grantedAt" ASC LIMIT 1
  `);
  const at = result.rows[0]?.grantedAt;
  if (!at) return null;
  const grantedAt = at instanceof Date ? at : new Date(String(at));
  return Number.isNaN(grantedAt.getTime()) ? null : { courseSlug: STAFF_BONUS_COURSE, grantedAt };
}

export type DownloadOwnership = {
  orderNo: string; productId: number; lang: DigitalLang; productName: string; paidAt: Date | null;
  source?: "purchase" | "course_bonus"; grantedAt?: Date; courseTitle?: string;
};

/** Keep paid editions as-is, add only missing bonus editions in both languages. */
export function withStaffBonusDownloads(
  owned: DownloadOwnership[], products: CoreProduct[], grant: CourseDownloadGrant | null,
): DownloadOwnership[] {
  if (!grant) return owned;
  const result: DownloadOwnership[] = [...owned];
  const seen = new Set(owned.map(item => `${item.productId}:${item.lang}`));
  for (const product of products.filter(p => isStaffBonusProduct(p.slug))) {
    for (const lang of ["zh", "en"] as const) {
      const key = `${product.id}:${lang}`;
      if (seen.has(key)) continue;
      seen.add(key);
      result.push({
        orderNo: `course-bonus:${product.id}:${lang}`, productId: product.id, lang,
        productName: productNameFor(product, lang), paidAt: null, source: "course_bonus",
        grantedAt: grant.grantedAt, courseTitle: "AI 超級主理人",
      });
    }
  }
  return result;
}
