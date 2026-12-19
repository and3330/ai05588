import { Router, type IRouter, type Request, type Response, type NextFunction } from "express";
import { db } from "@workspace/db";
import {
  purchasesTable,
  ordersTable,
  consultationBookingsTable,
  usersTable,
  expensesTable,
  cohortRegistrationsTable,
  courseBundlesTable,
  invoicesTable,
} from "@workspace/db/schema";
import { and, eq, gte, lte, sql, desc, inArray, type SQL } from "drizzle-orm";
import { collectionChannel } from "../lib/collectionChannel";
import { isCourseOrder } from "../lib/financeSales";
import { orderInvoiceKey } from "../lib/orderAfterSales";

const router: IRouter = Router();

const MAX_LIMIT = 500;
const DEFAULT_LIMIT = 100;

function requireErpKey(req: Request, res: Response, next: NextFunction): void {
  const expected = process.env.ERP_API_KEY;
  if (!expected) {
    res.status(503).json({ error: "ERP_API_KEY 尚未設定" });
    return;
  }
  const header = req.headers.authorization || "";
  const provided = header.startsWith("Bearer ")
    ? header.slice(7).trim()
    : (req.headers["x-api-key"] as string | undefined)?.trim() || "";
  if (!provided || provided !== expected) {
    res.status(401).json({ error: "未授權：請於 Authorization header 提供有效的 Bearer Token" });
    return;
  }
  next();
}

function parseDate(v: unknown): Date | null {
  if (typeof v !== "string" || !v) return null;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
}

function parsePagination(req: Request): { limit: number; offset: number } {
  const rawLimit = parseInt(String(req.query.limit ?? ""), 10);
  const rawOffset = parseInt(String(req.query.offset ?? ""), 10);
  const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), MAX_LIMIT) : DEFAULT_LIMIT;
  const offset = Number.isFinite(rawOffset) && rawOffset > 0 ? rawOffset : 0;
  return { limit, offset };
}

router.use("/erp", requireErpKey);

router.get("/erp/health", (_req, res) => {
  res.json({ ok: true, service: "noncodingai-erp-api", version: "1.0.0", time: new Date().toISOString() });
});

router.get("/erp/orders", async (req, res) => {
  try {
    const from = parseDate(req.query.from);
    const to = parseDate(req.query.to);
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    const gateway = typeof req.query.gateway === "string" ? req.query.gateway : undefined;
    const { limit, offset } = parsePagination(req);

    const conds: SQL[] = [];
    if (from) conds.push(gte(purchasesTable.createdAt, from));
    if (to) conds.push(lte(purchasesTable.createdAt, to));
    if (status) conds.push(eq(purchasesTable.status, status as "pending" | "completed" | "failed" | "refunded"));
    if (gateway) conds.push(eq(purchasesTable.paymentGateway, gateway));
    const where = conds.length ? and(...conds) : undefined;

    const rows = await db
      .select({
        id: purchasesTable.id,
        orderType: sql<string>`'course'`.as("order_type"),
        productName: purchasesTable.productName,
        amount: purchasesTable.amount,
        currency: purchasesTable.currency,
        status: purchasesTable.status,
        paymentGateway: purchasesTable.paymentGateway,
        paymentChannel: purchasesTable.paymentChannel,
        gatewayTradeNo: purchasesTable.gatewayTradeNo,
        stripeCheckoutSessionId: purchasesTable.stripeCheckoutSessionId,
        channelFeeAmount: purchasesTable.channelFeeAmount,
        taxAmount: purchasesTable.taxAmount,
        netAmount: purchasesTable.netAmount,
        invoiceNo: purchasesTable.ecpayInvoiceNo,
        invoicedAt: purchasesTable.ecpayInvoicedAt,
        stripePaymentIntentId: purchasesTable.stripePaymentIntentId,
        airwallexPaymentIntentId: purchasesTable.airwallexPaymentIntentId,
        customerIdentifier: purchasesTable.customerIdentifier,
        customerEmail: usersTable.email,
        customerName: usersTable.name,
        customerPhone: usersTable.phone,
        createdAt: purchasesTable.createdAt,
        updatedAt: purchasesTable.updatedAt,
      })
      .from(purchasesTable)
      .leftJoin(usersTable, eq(usersTable.id, purchasesTable.userId))
      .where(where)
      .orderBy(desc(purchasesTable.createdAt))
      .limit(limit)
      .offset(offset);

    const [{ total } = { total: 0 }] = await db
      .select({ total: sql<number>`count(*)::int` })
      .from(purchasesTable)
      .where(where);

    // 收款管道：以 payment_channel 為準，沒有才退回 payment_gateway（見 lib/collectionChannel）。
    const data = rows.map((r) => {
      const ch = collectionChannel(r.paymentGateway, r.paymentChannel);
      return {
        ...r,
        collectionChannel: ch.code,
        collectionChannelLabel: ch.label,
        // 對帳用序號：金流商交易序號優先，其次各家的付款識別碼。
        reconciliationNo: r.gatewayTradeNo || r.stripePaymentIntentId || r.airwallexPaymentIntentId || r.stripeCheckoutSessionId || null,
      };
    });

    res.json({ data, pagination: { limit, offset, total } });
  } catch (err) {
    console.error("ERP /orders error:", err);
    res.status(500).json({ error: "查詢失敗" });
  }
});

router.get("/erp/credit-orders", async (req, res) => {
  try {
    const from = parseDate(req.query.from);
    const to = parseDate(req.query.to);
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    const gateway = typeof req.query.gateway === "string" ? req.query.gateway : undefined;
    const { limit, offset } = parsePagination(req);

    const conds: SQL[] = [];
    if (from) conds.push(gte(ordersTable.createdAt, from));
    if (to) conds.push(lte(ordersTable.createdAt, to));
    if (status) conds.push(eq(ordersTable.status, status as "pending" | "paid" | "failed" | "refunded"));
    if (gateway) conds.push(eq(ordersTable.paymentGateway, gateway));
    const where = conds.length ? and(...conds) : undefined;

    const rows = await db
      .select({
        id: ordersTable.id,
        orderType: sql<string>`'credit_topup'`.as("order_type"),
        orderNumber: ordersTable.orderNumber,
        productName: ordersTable.productName,
        amount: ordersTable.amount,
        currency: sql<string>`'TWD'`.as("currency"),
        status: ordersTable.status,
        paymentGateway: ordersTable.paymentGateway,
        paymentMethod: ordersTable.paymentMethod,
        orderKind: ordersTable.orderKind,
        stripeCheckoutSessionId: ordersTable.stripeCheckoutSessionId,
        airwallexPaymentIntentId: ordersTable.airwallexPaymentIntentId,
        note: ordersTable.note,
        customerEmail: usersTable.email,
        customerName: usersTable.name,
        customerPhone: usersTable.phone,
        createdAt: ordersTable.createdAt,
        updatedAt: ordersTable.updatedAt,
      })
      .from(ordersTable)
      .leftJoin(usersTable, eq(usersTable.id, ordersTable.userId))
      .where(where)
      .orderBy(desc(ordersTable.createdAt))
      .limit(limit)
      .offset(offset);

    const [{ total } = { total: 0 }] = await db
      .select({ total: sql<number>`count(*)::int` })
      .from(ordersTable)
      .where(where);

    // orders 表不只有點數儲值：梯次報名、課程組合包、服務也存在這裡。
    // 既有的 orderType 欄位維持不變（相容舊串接），實際類別放在 orderCategory。
    const ids = rows.map(r => r.id);
    const [regs, bundles] = ids.length ? await Promise.all([
      db.select({ orderId: cohortRegistrationsTable.orderId, providerId: cohortRegistrationsTable.providerId })
        .from(cohortRegistrationsTable).where(inArray(cohortRegistrationsTable.orderId, ids)),
      db.select({ orderId: courseBundlesTable.orderId, providerId: courseBundlesTable.providerId })
        .from(courseBundlesTable).where(inArray(courseBundlesTable.orderId, ids)),
    ]) : [[], []];
    // 這類訂單的電子發票記在 invoices 表，用 note 對回訂單。
    // 開立中的占位（ISSUING-）不算；作廢後 note 會改成 void: 開頭，自然對不到。
    const invoiceRows = ids.length ? await db
      .select({ note: invoicesTable.note, invoiceNo: invoicesTable.invoiceNo, invoiceDate: invoicesTable.invoiceDate })
      .from(invoicesTable).where(inArray(invoicesTable.note, ids.map(orderInvoiceKey))) : [];
    const invoiceByKey = new Map<string, { invoiceNo: string; invoiceDate: string | null }>();
    for (const inv of invoiceRows) {
      if (!inv.note || inv.invoiceNo.startsWith("ISSUING-")) continue;
      invoiceByKey.set(inv.note, { invoiceNo: inv.invoiceNo, invoiceDate: inv.invoiceDate });
    }
    const linked = new Set<number>();
    const tradeNo = new Map<number, string>();
    for (const t of [...regs, ...bundles]) {
      if (!t.orderId) continue;
      linked.add(t.orderId);
      if (t.providerId) tradeNo.set(t.orderId, t.providerId);
    }
    const data = rows.map((r) => {
      const ch = collectionChannel(r.paymentGateway, null);
      const orderCategory = r.orderKind === "service" ? "service"
        : isCourseOrder(r, linked) ? "course"
        : "credit_topup";
      return {
        ...r,
        orderCategory,
        invoiceNo: invoiceByKey.get(orderInvoiceKey(r.id))?.invoiceNo ?? null,
        invoiceDate: invoiceByKey.get(orderInvoiceKey(r.id))?.invoiceDate ?? null,
        collectionChannel: ch.code,
        collectionChannelLabel: ch.label,
        reconciliationNo: tradeNo.get(r.id) ?? r.airwallexPaymentIntentId ?? r.stripeCheckoutSessionId ?? null,
      };
    });

    res.json({ data, pagination: { limit, offset, total } });
  } catch (err) {
    console.error("ERP /credit-orders error:", err);
    res.status(500).json({ error: "查詢失敗" });
  }
});

router.get("/erp/consultations", async (req, res) => {
  try {
    const from = parseDate(req.query.from);
    const to = parseDate(req.query.to);
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    const gateway = typeof req.query.gateway === "string" ? req.query.gateway : undefined;
    const { limit, offset } = parsePagination(req);

    const conds: SQL[] = [];
    if (from) conds.push(gte(consultationBookingsTable.createdAt, from));
    if (to) conds.push(lte(consultationBookingsTable.createdAt, to));
    if (status)
      conds.push(
        eq(consultationBookingsTable.status, status as "pending" | "paid" | "confirmed" | "completed" | "cancelled"),
      );
    if (gateway) conds.push(eq(consultationBookingsTable.paymentGateway, gateway));
    const where = conds.length ? and(...conds) : undefined;

    const rows = await db
      .select({
        id: consultationBookingsTable.id,
        orderType: sql<string>`'consultation'`.as("order_type"),
        planType: consultationBookingsTable.planType,
        amount: consultationBookingsTable.amount,
        currency: consultationBookingsTable.currency,
        status: consultationBookingsTable.status,
        paymentGateway: consultationBookingsTable.paymentGateway,
        stripeCheckoutSessionId: consultationBookingsTable.stripeCheckoutSessionId,
        airwallexPaymentIntentId: consultationBookingsTable.airwallexPaymentIntentId,
        note: consultationBookingsTable.note,
        customerEmail: usersTable.email,
        customerName: usersTable.name,
        customerPhone: usersTable.phone,
        createdAt: consultationBookingsTable.createdAt,
        updatedAt: consultationBookingsTable.updatedAt,
      })
      .from(consultationBookingsTable)
      .leftJoin(usersTable, eq(usersTable.id, consultationBookingsTable.userId))
      .where(where)
      .orderBy(desc(consultationBookingsTable.createdAt))
      .limit(limit)
      .offset(offset);

    const [{ total } = { total: 0 }] = await db
      .select({ total: sql<number>`count(*)::int` })
      .from(consultationBookingsTable)
      .where(where);

    res.json({ data: rows, pagination: { limit, offset, total } });
  } catch (err) {
    console.error("ERP /consultations error:", err);
    res.status(500).json({ error: "查詢失敗" });
  }
});

router.get("/erp/expenses", async (req, res) => {
  try {
    const from = parseDate(req.query.from);
    const to = parseDate(req.query.to);
    const category = typeof req.query.category === "string" ? req.query.category : undefined;
    const { limit, offset } = parsePagination(req);

    const conds: SQL[] = [];
    if (from) conds.push(gte(expensesTable.date, from));
    if (to) conds.push(lte(expensesTable.date, to));
    if (category)
      conds.push(
        eq(expensesTable.category, category as "ad_spend" | "tool_cost" | "service_fee" | "salary" | "other"),
      );
    const where = conds.length ? and(...conds) : undefined;

    const rows = await db
      .select({
        id: expensesTable.id,
        category: expensesTable.category,
        description: expensesTable.description,
        amount: expensesTable.amount,
        currency: expensesTable.currency,
        date: expensesTable.date,
        note: expensesTable.note,
        createdAt: expensesTable.createdAt,
        updatedAt: expensesTable.updatedAt,
      })
      .from(expensesTable)
      .where(where)
      .orderBy(desc(expensesTable.date))
      .limit(limit)
      .offset(offset);

    const [{ total } = { total: 0 }] = await db
      .select({ total: sql<number>`count(*)::int` })
      .from(expensesTable)
      .where(where);

    res.json({ data: rows, pagination: { limit, offset, total } });
  } catch (err) {
    console.error("ERP /expenses error:", err);
    res.status(500).json({ error: "查詢失敗" });
  }
});

router.get("/erp/summary", async (req, res) => {
  try {
    const from = parseDate(req.query.from);
    const to = parseDate(req.query.to);

    const purchaseConds: SQL[] = [eq(purchasesTable.status, "completed")];
    if (from) purchaseConds.push(gte(purchasesTable.createdAt, from));
    if (to) purchaseConds.push(lte(purchasesTable.createdAt, to));

    const orderConds: SQL[] = [eq(ordersTable.status, "paid")];
    if (from) orderConds.push(gte(ordersTable.createdAt, from));
    if (to) orderConds.push(lte(ordersTable.createdAt, to));

    const consultConds: SQL[] = [
      sql`${consultationBookingsTable.status} IN ('paid','confirmed','completed')`,
    ];
    if (from) consultConds.push(gte(consultationBookingsTable.createdAt, from));
    if (to) consultConds.push(lte(consultationBookingsTable.createdAt, to));

    const [courseAgg = { count: 0, gross: 0, fees: 0, tax: 0, net: 0 }] = await db
      .select({
        count: sql<number>`count(*)::int`,
        gross: sql<number>`coalesce(sum(${purchasesTable.amount}),0)::int`,
        fees: sql<number>`coalesce(sum(${purchasesTable.channelFeeAmount}),0)::int`,
        tax: sql<number>`coalesce(sum(${purchasesTable.taxAmount}),0)::int`,
        net: sql<number>`coalesce(sum(${purchasesTable.netAmount}),0)::int`,
      })
      .from(purchasesTable)
      .where(and(...purchaseConds));

    const [creditAgg = { count: 0, gross: 0 }] = await db
      .select({
        count: sql<number>`count(*)::int`,
        gross: sql<number>`coalesce(sum(${ordersTable.amount}),0)::numeric`,
      })
      .from(ordersTable)
      .where(and(...orderConds));

    const [consultAgg = { count: 0, gross: 0 }] = await db
      .select({
        count: sql<number>`count(*)::int`,
        gross: sql<number>`coalesce(sum(${consultationBookingsTable.amount}),0)::numeric`,
      })
      .from(consultationBookingsTable)
      .where(and(...consultConds));

    const byGateway = await db
      .select({
        gateway: purchasesTable.paymentGateway,
        count: sql<number>`count(*)::int`,
        gross: sql<number>`coalesce(sum(${purchasesTable.amount}),0)::int`,
      })
      .from(purchasesTable)
      .where(and(...purchaseConds))
      .groupBy(purchasesTable.paymentGateway);

    const totalGross =
      Number(courseAgg.gross || 0) + Number(creditAgg.gross || 0) + Number(consultAgg.gross || 0);

    res.json({
      range: {
        from: from?.toISOString() || null,
        to: to?.toISOString() || null,
      },
      currency: "TWD",
      totals: {
        gross: totalGross,
        channelFees: Number(courseAgg.fees || 0),
        tax: Number(courseAgg.tax || 0),
        netCourse: Number(courseAgg.net || 0),
      },
      byOrderType: {
        course: {
          count: courseAgg.count,
          gross: Number(courseAgg.gross || 0),
          channelFees: Number(courseAgg.fees || 0),
          tax: Number(courseAgg.tax || 0),
          net: Number(courseAgg.net || 0),
        },
        creditTopup: { count: creditAgg.count, gross: Number(creditAgg.gross || 0) },
        consultation: { count: consultAgg.count, gross: Number(consultAgg.gross || 0) },
      },
      courseByGateway: byGateway.map((g) => ({
        gateway: g.gateway || "unknown",
        count: g.count,
        gross: Number(g.gross || 0),
      })),
    });
  } catch (err) {
    console.error("ERP /summary error:", err);
    res.status(500).json({ error: "查詢失敗" });
  }
});

export default router;
