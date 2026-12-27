import { pool } from "@workspace/db";
import { orderArchiveView } from "./adminOrderArchives";

/** Optional pagination preserves existing array consumers; admin screens always opt in. */
export function listPage(query: Record<string, unknown>) {
  if (query.page === undefined) return null;
  const value = Number(query.page);
  return { page: Number.isSafeInteger(value) && value > 0 ? Math.min(value, 1000000) : 1, size: 10 };
}

export async function selectAdminPage(kind: "users" | "orders", query: Record<string, unknown>, executor: Pick<typeof pool,"query"> = pool) {
  const paging = listPage(query);
  if (!paging) return null;
  const values: unknown[] = [];
  const param = (value: unknown) => { values.push(value); return `$${values.length}`; };
  const filters: string[] = [];
  const q = typeof query.search === "string" ? query.search.trim().slice(0, 300) : "";
  let base: string;
  if (kind === "users") {
    base = `SELECT id, created_at, name, email, role, is_active,
      coalesce(lifecycle_stage,'prospect') AS lifecycle FROM users`;
    if (q) {
      const p = param(q);
      filters.push(`(strpos(lower(coalesce(name,'')),lower(${p}))>0 OR strpos(lower(email),lower(${p}))>0)`);
    }
    if (query.role && query.role !== "all") filters.push(`role=${param(query.role)}`);
    if (query.status === "active") filters.push("is_active=true");
    if (query.status === "inactive") filters.push("is_active=false");
    if (query.lifecycle && query.lifecycle !== "all") filters.push(`lifecycle=${param(query.lifecycle)}`);
  } else {
    const archive = orderArchiveView(query.archive);
    if (archive !== "all") filters.push(`${archive === "active" ? "NOT " : ""}EXISTS (SELECT 1 FROM admin_order_archives a WHERE a.source=rows.source AND a.record_id=rows.id)`);
    base = `SELECT *, CASE
      WHEN plan_code LIKE 'ai-staff%' THEN 'ai-staff-gorkbot'
      WHEN plan_code LIKE 'ai-video%' THEN 'ai-video'
      WHEN plan_code LIKE 'ai-middle%' THEN 'ai-middle'
      WHEN plan_code LIKE 'ai-starter%' THEN 'ai-starter'
      WHEN plan_code IN ('vibecoding','seminar') THEN 'vibecoding'
      WHEN lower(product_name) LIKE ANY(ARRAY['%ai-staff%','%超級員工%','%超級主理人%','%ai 主理人%','%ai主理人%']) THEN 'ai-staff-gorkbot'
      WHEN lower(product_name) LIKE ANY(ARRAY['%ai-video%','%ai 影音%','%商業影片%','%影音實戰%']) THEN 'ai-video'
      WHEN lower(product_name) LIKE ANY(ARRAY['%ai-middle%','%中學班%']) THEN 'ai-middle'
      WHEN lower(product_name) LIKE ANY(ARRAY['%ai-starter%','%幼幼班%','%ai 小學%','%ai小學%']) THEN 'ai-starter'
      WHEN lower(product_name) LIKE ANY(ARRAY['%vibecoding%','%nocoding%','%ai創業家%','%ai 創業家%','%賺錢系統%','%創業套餐%']) THEN 'vibecoding'
      ELSE 'unknown' END AS course FROM (
      SELECT o.id,'order' AS source,o.created_at,o.order_number,o.product_name,o.plan_code,
        o.status,false AS invoice_required,u.name,u.email
      FROM orders o LEFT JOIN users u ON u.id=o.user_id
      UNION ALL
      SELECT p.id,'purchase' AS source,p.created_at,'PUR-'||lpad(p.id::text,greatest(6,length(p.id::text)),'0'),
        p.product_name,p.plan_code,CASE WHEN p.status='completed' THEN 'paid' ELSE p.status END,
        coalesce(p.invoice_required,false),u.name,u.email
      FROM purchases p LEFT JOIN users u ON u.id=p.user_id) combined`;
    if (q) {
      const p = param(q);
      filters.push(`(${["order_number","product_name","name","email"].map(c=>`strpos(lower(coalesce(${c},'')),lower(${p}))>0`).join(" OR ")})`);
    }
    const courseOrder = "(source='purchase' OR course<>'unknown' OR order_number LIKE 'COH%')";
    if (query.source === "purchase") filters.push(courseOrder);
    if (query.source === "order") filters.push(`NOT ${courseOrder}`);
    for (const [input, column] of [["status","status"],["course","course"]] as const) {
      if (query[input] && query[input] !== "all") filters.push(`${column}=${param(query[input])}`);
    }
    if (query.invoice === "yes") filters.push("invoice_required=true");
    if (query.invoice === "no") filters.push("invoice_required=false");
  }
  const cte = `WITH rows AS (${base}) SELECT`;
  const where = filters.length ? ` WHERE ${filters.join(" AND ")}` : "";
  const paidCount = kind === "orders" ? ", (count(*) FILTER (WHERE status='paid'))::int AS paid" : "";
  const count = await executor.query(`${cte} count(*)::int AS total${paidCount} FROM rows${where}`, values);
  const total = Number(count.rows[0].total);
  const page = Math.min(paging.page, Math.max(1, Math.ceil(total / paging.size)));
  const result = await executor.query(
    `${cte} id${kind === "orders" ? ",source" : ""} FROM rows${where}
     ORDER BY created_at DESC,id DESC${kind === "orders" ? ",source DESC" : ""}
     LIMIT 10 OFFSET ${param((page - 1) * paging.size)}`, values);
  // paid: 符合目前篩選條件、狀態為已付款的筆數（跨所有分頁），只有訂單列表有。
  const paid = kind === "orders" ? Number(count.rows[0].paid ?? 0) : undefined;
  return { page, total, paid, rows: result.rows as {id:number;source?:string}[] };
}
