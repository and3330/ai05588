import { and, eq, sql, type AnyColumn } from "drizzle-orm";
import { db } from "@workspace/db";
import { adminOrderArchivesTable as archives, ordersTable, purchasesTable } from "@workspace/db/schema";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type OrderArchiveSource = "order" | "purchase";
export type OrderArchiveView = "active" | "archived" | "all";
export class OrderArchiveError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}
export function orderArchiveView(value: unknown): OrderArchiveView {
  if (value === undefined || value === "active") return "active";
  if (value === "archived" || value === "all") return value;
  throw new OrderArchiveError("封存篩選格式錯誤");
}
export function archivedOrderDate(source: OrderArchiveSource, id: AnyColumn) {
  return sql<Date | null>`(SELECT a.archived_at FROM admin_order_archives a WHERE a.source=${source} AND a.record_id=${id})`;
}
export function orderArchivePredicate(source: OrderArchiveSource, id: AnyColumn, view: OrderArchiveView = "active") {
  const date = archivedOrderDate(source, id);
  return view === "all" ? sql`true` : view === "archived" ? sql`${date} IS NOT NULL` : sql`${date} IS NULL`;
}
export async function setOrderArchived(tx: Tx, source: OrderArchiveSource, id: number, archived: boolean, actorId: number, unpaidOnly = false) {
  if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647) throw new OrderArchiveError("訂單編號錯誤");
  if (source !== "order" && source !== "purchase") throw new OrderArchiveError("訂單來源錯誤");
  const table = source === "order" ? ordersTable : purchasesTable;
  // Serialize with payment updates and duplicate cleanup, without changing payment state.
  const [order] = await tx.select({ id: table.id, status: table.status }).from(table).where(eq(table.id, id)).for("update");
  if (!order) throw new OrderArchiveError("找不到此來源的訂單", 404);
  if (unpaidOnly && !["pending", "failed"].includes(order.status)) return null;
  const key = and(eq(archives.source, source), eq(archives.recordId, id));
  if (archived) {
    await tx.insert(archives).values({ source, recordId: id, archivedBy: actorId }).onConflictDoNothing();
  } else {
    // Only the visibility marker is removed; never delete order/payment/entitlement records.
    await tx.delete(archives).where(key);
  }
  const [marker] = await tx.select().from(archives).where(key);
  return { success: true, id, source, archived: !!marker, archivedAt: marker?.archivedAt ?? null };
}
