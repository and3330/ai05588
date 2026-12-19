// 「買過這門課的人」的唯一判斷：本人有付款成功的訂單含這門課，或是別人付款訂單裡的同行者。
// 後台手動開通、贈送、匯入、沒付款或已退款的都不算。課程中心學員名單與電子報的課程學員標籤共用這一條。
//
// 不看 course_enrollments.grant_source：先開通的來源會蓋住後來的付款，藍新一律被記成 system_backfill，
// admin_manual 又同時包含免費開通與人工確認的真實付款。所以直接看訂單、組合包、梯次報名與舊購買紀錄。
import { sql, type SQL } from "drizzle-orm";

/** 舊訂單沒有 plan_code 時，用商品名稱認課程；規則與 financeReports.inferProjectFromName 相同。 */
const LEGACY_NAME_PATTERNS: Record<string, string[]> = {
  vibecoding: ["%vibecoding%", "%nocoding%", "%AI創業家%", "%AI 創業家%", "%賺錢系統%", "%創業套餐%"],
  "ai-video": ["%ai-video%", "%AI 影音%", "%商業影片%", "%影音實戰%"],
};

/** 快照（訂單明細或組合包項目）有沒有包含這門課。 */
const covers = (snapshot: SQL, courseId: number, courseSlug: string) => sql`(
  COALESCE(${snapshot}->'courseSlugs', '[]'::jsonb) ? ${courseSlug}
  OR COALESCE(${snapshot}->'courses', '[]'::jsonb) @> jsonb_build_array(jsonb_build_object('courseId', ${courseId}::int))
)`;

/**
 * SQL 條件：userId 這個人是 course 的付款學員或付款訂單的同行者。
 * userId 傳欄位（例如 sql`users.id`），可以直接放進 WHERE。
 */
export function paidCourseBuyer(userId: SQL, courseId: number, courseSlug: string): SQL {
  const names = LEGACY_NAME_PATTERNS[courseSlug] ?? [];
  const legacyName = names.length
    ? sql`OR (COALESCE(p.plan_code, '') = '' AND (${sql.join(names.map(n => sql`p.product_name ILIKE ${n}`), sql` OR `)}))`
    : sql``;
  return sql`(
    -- 本人付款的訂單（組合包、含方案的梯次結帳、課程加購單），明細快照含這門課
    EXISTS (SELECT 1 FROM orders o JOIN order_lines l ON l.order_id = o.id AND l.line_type = 'course_plan'
      WHERE o.user_id = ${userId} AND o.status = 'paid' AND ${covers(sql`l.course_grant_snapshot`, courseId, courseSlug)})
    -- 別人付款的同行方案裡的同行者（整單收回後不算）
    OR EXISTS (SELECT 1 FROM course_bundles b JOIN orders o ON o.id = b.order_id
      CROSS JOIN LATERAL jsonb_array_elements(b.items) i
      WHERE b.payment_status = 'paid' AND o.status = 'paid'
        AND COALESCE(b.checkout_data->'partyMembers', '[]'::jsonb) @> jsonb_build_array(jsonb_build_object('userId', ${userId}))
        AND b.checkout_data->>'partyRevokedAt' IS NULL
        AND jsonb_array_length(COALESCE(i->'companions', '[]'::jsonb)) > 0
        AND ${covers(sql`i->'grant'`, courseId, courseSlug)})
    -- 這門課已付款的梯次報名；後台發的券（gateway=admin、金額 0）不算，訂單已退款不算
    OR EXISTS (SELECT 1 FROM cohort_registrations r JOIN physical_cohorts pc ON pc.id = r.cohort_id
      LEFT JOIN orders o ON o.id = r.order_id
      WHERE r.user_id = ${userId} AND pc.course_id = ${courseId}
        AND r.payment_status = 'paid' AND r.status IN ('confirmed', 'needs_review')
        AND r.gateway <> 'admin' AND r.amount_twd > 0 AND (o.id IS NULL OR o.status = 'paid'))
    -- 舊的單筆購買紀錄（各金流、付費加購、後台登錄的線下收款）
    OR EXISTS (SELECT 1 FROM purchases p
      WHERE p.user_id = ${userId} AND p.status = 'completed' AND p.amount > 0
        AND (p.plan_code = ${courseSlug}
          OR p.plan_code IN (SELECT pp.code FROM product_plans pp WHERE pp.grants_course_codes ? ${courseSlug})
          ${legacyName}))
  )`;
}
