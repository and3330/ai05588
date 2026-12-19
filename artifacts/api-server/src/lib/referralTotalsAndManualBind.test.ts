import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { bookDigitalReferralsOnManualBind, type DigitalManualBindLedger } from "./digitalProductCore";
import { DIGITAL_FINANCE_PLAN_CODE, DIGITAL_REFERRAL_ORDER_TYPE, digitalReferralDescription } from "./digitalProductPolicy";

/**
 * Round 5. Two things, both run against the real source with an in-memory database (no
 * database, no network):
 *
 *  (b) the "total commission" figure of the student referral page and of the admin statistics
 *      leaves out cancelled commissions; balance, pending figure and withdrawals are unchanged.
 *  (c) the admin's "bind a referrer by hand" action: digital orders are converted from US cents
 *      with the same function as at payment time and booked one line per order; the course
 *      part is computed exactly as before.
 *
 * `routes/referral.ts` is loaded whole. From `routes/admin.ts` only the text of the one route
 * is taken and run, wired to the real functions of `routes/referral.ts` and to the real
 * `bookDigitalReferralsOnManualBind`. The database adapter of the digital part
 * (`digitalManualBindLedger`) is replaced by an in-memory one here; the real one runs in
 * digitalProducts.integration.test.ts (section 9) on the development database.
 */
type Row = Record<string, any>;

const read = (path: string) => fs.readFileSync(new URL(path, import.meta.url), "utf8");
function transpile(source: string): string {
  const result = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    reportDiagnostics: true,
  });
  assert.equal(result.diagnostics?.filter(d => d.category === ts.DiagnosticCategory.Error).length, 0);
  return result.outputText;
}

const REFERRAL_SOURCE = read("../routes/referral.ts");
const ADMIN_SOURCE = read("../routes/admin.ts");
const BIND_ROUTE_START = 'router.post("/admin/users/:id/bind-referral"';
const BIND_ROUTE_END = 'router.put("/admin/users/:id/role"';
function bindRouteSource(): string {
  const start = ADMIN_SOURCE.indexOf(BIND_ROUTE_START);
  const end = ADMIN_SOURCE.indexOf(BIND_ROUTE_END);
  assert.ok(start > 0 && end > start, "the bind-referral route is where it is expected in routes/admin.ts");
  return ADMIN_SOURCE.slice(start, end);
}

// Stand-ins for the query builder: just enough structure for the in-memory database to evaluate.
const table = (name: string) => new Proxy({ __table: name } as Row, {
  get: (target, prop) => (typeof prop !== "string" ? undefined : prop === "__table" ? target.__table : { table: name, name: prop }),
});
const eq = (column: Row, value: unknown) => ({ kind: "eq", column, value });
const and = (...conds: Row[]) => ({ kind: "and", conds });
const sql = (strings: readonly string[], ...values: unknown[]) => ({ kind: "sql", text: [...strings].join("?"), values });
function predicate(cond: Row): (row: Row) => boolean {
  if (cond?.kind === "eq") return row => row[cond.column.name] === cond.value;
  if (cond?.kind === "and") { const all = cond.conds.map(predicate); return row => all.every((p: (row: Row) => boolean) => p(row)); }
  if (cond?.kind === "sql" && cond.text === "? IS NULL") return row => row[cond.values[0].name] == null;
  // Postgres: NULL is distinct from any text, so a line without a plan code is kept.
  if (cond?.kind === "sql" && cond.text === "? IS DISTINCT FROM ?") return row => (row[cond.values[0].name] ?? null) !== cond.values[1];
  throw new Error(`condition not supported by the test database: ${JSON.stringify(cond)}`);
}

const TOTAL_MINE = "SELECT COALESCE(SUM(commission_amount), 0) as total FROM referral_commissions WHERE referrer_id = $1 AND status <> 'cancelled'";
const PENDING_MINE = "SELECT COALESCE(SUM(commission_amount), 0) as total FROM referral_commissions WHERE referrer_id = $1 AND status = 'pending'";
const TOTAL_ALL = "SELECT COALESCE(SUM(commission_amount), 0) as total FROM referral_commissions WHERE status <> 'cancelled'";

function world(seed: { users: Row[]; purchases?: Row[]; digitalPurchases?: Row[]; commissions?: Row[]; withdrawals?: Row[] }) {
  const tables: Record<string, Row[]> = {
    users: seed.users.map(u => ({ referredBy: null, referralCode: null, role: "student", credits: 0, referralBalance: 0, ...u })),
    purchases: (seed.purchases ?? []).map((p, i) => ({ id: i + 1, planCode: null, currency: "twd", status: "completed", ...p })),
    digital_purchases: (seed.digitalPurchases ?? []).map(p => ({ status: "paid", buyerName: "買家", productName: "AI Agent 員工包", ...p })),
    referral_commissions: (seed.commissions ?? []).map((c, i) => ({ id: i + 1, createdAt: new Date(), orderId: null, orderType: "course_purchase", status: "pending", ...c })),
    referral_withdrawals: (seed.withdrawals ?? []).map((w, i) => ({ id: i + 1, status: "pending", ...w })),
    referral_rewards: [], credit_transactions: [],
  };
  const rowsOf = (t: Row) => { const rows = tables[t.__table]; assert.ok(rows, `table ${t.__table}`); return rows; };
  const sqlLog: string[] = [];
  const state = { digitalLedgerFails: false, digitalLedgerCalls: 0 };
  const TX = { transaction: true };

  const db = {
    select: (fields?: Row) => ({ from: (t: Row) => ({ where: (cond: Row) => {
      const hit = rowsOf(t).filter(predicate(cond));
      const total = fields?.total;
      const rows = total?.kind === "sql"
        ? (assert.equal(total.text, "COALESCE(SUM(?), 0)"), [{ total: String(hit.reduce((sum, row) => sum + row[total.values[0].name], 0)) }])
        : hit;
      return Object.assign(Promise.resolve(rows), { limit: async (n: number) => rows.slice(0, n) });
    } }) }),
    insert: (t: Row) => ({ values: async (value: Row) => {
      const rows = rowsOf(t);
      rows.push({ id: rows.length + 1, createdAt: new Date(), ...value });
    } }),
    update: (t: Row) => ({ set: (values: Row) => ({ where: (cond: Row) => {
      const hit = rowsOf(t).filter(predicate(cond));
      for (const row of hit) for (const [key, value] of Object.entries(values)) {
        if ((value as Row)?.kind === "sql") { assert.equal((value as Row).text, "? + ?"); row[key] = row[(value as Row).values[0].name] + (value as Row).values[1]; }
        else row[key] = value;
      }
      return Object.assign(Promise.resolve(), { returning: async () => hit.map(row => ({ id: row.id })) });
    } }) }),
    transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(TX),
  };

  const commissions = tables.referral_commissions;
  const sumOf = (rows: Row[]) => [{ total: String(rows.reduce((sum, c) => sum + c.commissionAmount, 0)) }];
  const query = async (raw: string, params: any[] = []) => {
    const text = raw.replace(/\s+/g, " ").trim();
    sqlLog.push(text);
    if (text === TOTAL_MINE) return { rows: sumOf(commissions.filter(c => c.referrerId === params[0] && c.status !== "cancelled")) };
    if (text === PENDING_MINE) return { rows: sumOf(commissions.filter(c => c.referrerId === params[0] && c.status === "pending")) };
    if (text === TOTAL_ALL) return { rows: sumOf(commissions.filter(c => c.status !== "cancelled")) };
    if (text === "SELECT COUNT(*) as count FROM users WHERE referred_by = $1") return { rows: [{ count: String(tables.users.filter(u => u.referredBy === params[0]).length) }] };
    if (text === "SELECT COUNT(*) as count FROM users WHERE referred_by IS NOT NULL") return { rows: [{ count: String(tables.users.filter(u => u.referredBy != null).length) }] };
    if (text === "SELECT COUNT(DISTINCT referrer_id) as count FROM referral_commissions") return { rows: [{ count: String(new Set(commissions.map(c => c.referrerId)).size) }] };
    if (text === "SELECT COUNT(*) as count, COALESCE(SUM(amount), 0) as total FROM referral_withdrawals WHERE status = 'pending'") {
      const pending = tables.referral_withdrawals.filter(w => w.status === "pending");
      return { rows: [{ count: String(pending.length), total: String(pending.reduce((sum, w) => sum + w.amount, 0)) }] };
    }
    if (text === "SELECT id FROM referral_commissions WHERE referee_id = $1 AND order_type = $2 AND order_id = $3 LIMIT 1") {
      return { rows: commissions.filter(c => c.refereeId === params[0] && c.orderType === params[1] && c.orderId === params[2]).map(c => ({ id: c.id })) };
    }
    if (text === "BEGIN" || text === "COMMIT" || text === "ROLLBACK") return { rows: [] };
    if (text === "UPDATE users SET referral_balance = COALESCE(referral_balance, 0) - $1 WHERE id = $2 AND COALESCE(referral_balance, 0) >= $1 RETURNING referral_balance") {
      const user = tables.users.find(u => u.id === params[1] && (u.referralBalance ?? 0) >= params[0]);
      if (!user) return { rows: [] };
      user.referralBalance = (user.referralBalance ?? 0) - params[0];
      return { rows: [{ referral_balance: user.referralBalance }] };
    }
    if (text === "INSERT INTO referral_withdrawals (user_id, amount, fee, bank_name, bank_account, status) VALUES ($1, $2, $3, $4, $5, 'pending') RETURNING *") {
      const row = { id: tables.referral_withdrawals.length + 1, user_id: params[0], amount: params[1], fee: params[2], bank_name: params[3], bank_account: params[4], status: "pending" };
      tables.referral_withdrawals.push(row);
      return { rows: [row] };
    }
    if (text === "UPDATE referral_commissions SET status = 'confirmed', confirmed_at = NOW() WHERE status = 'pending' AND created_at <= $1 RETURNING referrer_id, commission_amount") {
      const due = commissions.filter(c => c.status === "pending" && c.createdAt <= params[0]);
      for (const c of due) c.status = "confirmed";
      return { rows: due.map(c => ({ referrer_id: c.referrerId, commission_amount: c.commissionAmount })) };
    }
    if (text === "UPDATE users SET referral_balance = COALESCE(referral_balance, 0) + $1 WHERE id = $2") {
      const user = tables.users.find(u => u.id === params[1])!;
      user.referralBalance = (user.referralBalance ?? 0) + params[0];
      return { rows: [] };
    }
    throw new Error(`query not supported by the test database: ${text}`);
  };
  const pool = { query, connect: async () => ({ query, release() {} }) };

  // routes/referral.ts, whole and unmodified.
  const routes = new Map<string, Function[]>();
  const register = (method: string) => (path: string, ...handlers: Function[]) => { routes.set(`${method} ${path}`, handlers); };
  const router = { get: register("GET"), post: register("POST"), patch: register("PATCH"), put: register("PUT"), delete: register("DELETE") };
  const usersTable = table("users");
  const referral: Record<string, any> = {};
  const quiet = { log() {}, warn() {}, error() {} };
  vm.runInNewContext(transpile(REFERRAL_SOURCE), {
    exports: referral,
    require: (id: string) => {
      if (id === "express") return { Router: () => router };
      if (id === "@workspace/db") return { db, pool };
      if (id === "@workspace/db/schema") return {
        usersTable, referralCommissionsTable: table("referral_commissions"), referralWithdrawalsTable: table("referral_withdrawals"),
        referralRewardsTable: table("referral_rewards"), creditTransactionsTable: table("credit_transactions"), referralTrackingTable: table("referral_tracking"),
      };
      if (id === "drizzle-orm") return { eq, sql };
      throw new Error(`unexpected import ${id}`);
    },
    process: { env: {} }, console: quiet,
    fetch: () => { throw new Error("Network access prohibited in this test"); },
  });

  // The one route of routes/admin.ts, as written there.
  const digitalLedger = (executor: unknown): DigitalManualBindLedger => {
    assert.equal(executor, TX, "the digital lines are written inside a transaction");
    state.digitalLedgerCalls += 1;
    if (state.digitalLedgerFails) throw new Error("digital ledger unavailable");
    // Same three operations as digitalProductReferral.ts, on the in-memory tables.
    return {
      listPaidPurchases: async userId => tables.digital_purchases.filter(p => p.userId === userId && p.status === "paid").sort((a, b) => a.id - b.id)
        .map(p => ({ id: p.id, orderNo: p.orderNo, productName: p.productName, priceUsdCents: p.priceUsdCents, buyerName: p.buyerName })),
      hasReferralCommission: async purchaseId => commissions.some(c => c.orderType === DIGITAL_REFERRAL_ORDER_TYPE && c.orderId === purchaseId),
      insertReferralCommission: async c => {
        commissions.push({
          id: commissions.length + 1, createdAt: new Date(), referrerId: c.referrerId, refereeId: c.refereeId,
          orderType: DIGITAL_REFERRAL_ORDER_TYPE, orderId: c.purchaseId, orderAmount: c.orderAmountTwd, commissionAmount: c.commissionTwd,
          description: c.description, status: "pending",
        });
      },
    };
  };
  const adminRouter = { post: register("POST"), put: register("PUT") };
  vm.runInNewContext(transpile(bindRouteSource()), {
    router: adminRouter, db, usersTable, purchasesTable: table("purchases"), and, eq, sql,
    requireAdminOrSubAdmin: (_req: Row, _res: Row, next: () => void) => next(),
    getCallerRole: async () => null, subAdminTargetGuard: () => null,
    processReferralReward: referral.processReferralReward, processReferralCommission: referral.processReferralCommission,
    bookDigitalReferralsOnManualBind, digitalManualBindLedger: digitalLedger, DIGITAL_FINANCE_PLAN_CODE,
    console: quiet,
  });

  async function call(route: string, req: Row): Promise<{ status: number; body: any }> {
    const handlers = routes.get(route);
    assert.ok(handlers, route);
    const res = { statusCode: 200, body: undefined as unknown, status(code: number) { this.statusCode = code; return this; }, json(body: unknown) { this.body = body; return this; } };
    const request = { session: {}, params: {}, query: {}, body: {}, ...req };
    for (const handler of handlers) {
      let goOn = false;
      await handler(request, res, () => { goOn = true; });
      if (!goOn) break;
    }
    // The route starts the reward and the course commission without waiting for them.
    await new Promise(resolve => setTimeout(resolve, 5));
    return { status: res.statusCode, body: res.body === undefined ? undefined : JSON.parse(JSON.stringify(res.body)) };
  }
  // Course lines first, then by order: the route does not wait for the course line, so the
  // order the rows were written in means nothing.
  const lines = (referrerId?: number) => commissions.filter(c => referrerId === undefined || c.referrerId === referrerId)
    .sort((a, b) => a.orderType.localeCompare(b.orderType) || (a.orderId ?? 0) - (b.orderId ?? 0))
    .map(c => ({ referrerId: c.referrerId, refereeId: c.refereeId, orderType: c.orderType, orderId: c.orderId, orderAmount: c.orderAmount, commissionAmount: c.commissionAmount, description: c.description, status: c.status }));
  return { tables, state, sqlLog, call, lines, confirm: referral.confirmPendingCommissions as () => Promise<void>,
    bind: (userId: number, referralCode: unknown) => call("POST /admin/users/:id/bind-referral", { params: { id: String(userId) }, body: { referralCode } }) };
}

const REFERRER = { id: 1, name: "推薦人", referralCode: "FRIEND88", referralBalance: 777 };
const OTHER = { id: 2, name: "另一位推薦人", referralCode: "OTHER333", referralBalance: 40 };
const MEMBER = { id: 5, name: "買家", referralCode: "MEMBER55" };
const ADMIN = { id: 9, name: "管理員", role: "admin" };
const line = (referrerId: number, commissionAmount: number, status: string, extra: Row = {}) =>
  ({ referrerId, refereeId: 5, orderAmount: commissionAmount * 10, commissionAmount, status, ...extra });

// ---------- (b) total commission ----------

test("(b) student page: the total leaves out cancelled commissions; pending, confirmed and paid count; balance and pending figure as before", async () => {
  const w = world({
    users: [REFERRER, OTHER],
    commissions: [
      line(1, 3980, "pending"), line(1, 328, "confirmed"), line(1, 100, "paid"),
      line(1, 92, "cancelled", { orderType: "digital_product", orderId: 10 }), line(1, 220, "cancelled", { orderType: "digital_product", orderId: 11 }),
      line(1, 92, "pending", { orderType: "digital_product", orderId: 12 }),
      line(2, 5000, "confirmed"), line(2, 600, "cancelled"),
    ],
  });
  const mine = await w.call("GET /referral/my", { session: { userId: 1 } });
  assert.equal(mine.status, 200);
  assert.deepEqual(mine.body, {
    referralCode: "FRIEND88", referralLink: "https://noncodingai.com/?ref=FRIEND88",
    balance: 777, unpaidBonus: 3980 + 92, totalCommission: 3980 + 328 + 100 + 92, directFriends: 0,
  });
  assert.deepEqual((await w.call("GET /referral/my", { session: { userId: 2 } })).body.totalCommission, 5000);
  assert.equal((await w.call("GET /referral/my", { session: {} })).status, 401);
  // Reading the figures changes nothing.
  assert.deepEqual(w.tables.users.map(u => u.referralBalance), [777, 40]);
  assert.deepEqual(w.tables.referral_commissions.map(c => c.status), ["pending", "confirmed", "paid", "cancelled", "cancelled", "pending", "confirmed", "cancelled"]);
});

test("(b) a referrer whose commissions were all cancelled, or who has none, sees 0", async () => {
  const w = world({ users: [REFERRER, OTHER], commissions: [line(1, 92, "cancelled"), line(1, 220, "cancelled")] });
  for (const userId of [1, 2]) {
    const { body } = await w.call("GET /referral/my", { session: { userId } });
    assert.deepEqual([body.totalCommission, body.unpaidBonus], [0, 0], String(userId));
  }
});

test("(b) admin statistics: the commission total leaves out cancelled ones; the other figures are computed as before", async () => {
  const w = world({
    users: [REFERRER, OTHER, { ...MEMBER, referredBy: 1 }, ADMIN, { id: 6, name: "只有取消", referralCode: "ONLYCXL1" }],
    commissions: [line(1, 3980, "pending"), line(1, 328, "confirmed"), line(1, 92, "cancelled"), line(2, 5000, "paid"), line(6, 220, "cancelled")],
    withdrawals: [{ user_id: 1, amount: 500 }, { user_id: 2, amount: 800 }, { user_id: 2, amount: 900, status: "approved" }],
  });
  const stats = await w.call("GET /admin/referral/stats", { session: { userId: 9 } });
  assert.deepEqual(stats.body, {
    // Unchanged and listed in the report: a referrer with only cancelled commissions is still counted here.
    totalReferrers: 3,
    totalReferrals: 1,
    totalCommissions: 3980 + 328 + 5000,
    pendingWithdrawalsCount: 2, pendingWithdrawalsAmount: 1300,
  });
  assert.equal((await w.call("GET /admin/referral/stats", { session: { userId: 1 } })).status, 403);
  assert.equal((await w.call("GET /admin/referral/stats", { session: {} })).status, 401);
});

test("(b) only those two queries carry the new condition", () => {
  const code = REFERRAL_SOURCE.replace(/\r\n/g, "\n");
  assert.equal([...code.matchAll(/cancelled/g)].length, 3, "two totals, plus the status filter of the admin list that was already there");
  assert.ok(code.includes(`"${TOTAL_MINE}"`) && code.includes(`"${TOTAL_ALL}"`) && code.includes(`"${PENDING_MINE}"`));
  assert.ok(code.includes('if (status && ["pending", "confirmed", "cancelled"].includes(status)) {'));
  assert.equal([...code.matchAll(/SUM\(commission_amount\)/g)].length, 3);
});

test("(b) regression: balance and withdrawals are computed as before, whatever was cancelled", async () => {
  const w = world({
    users: [{ ...REFERRER, referralBalance: 1000 }, OTHER],
    commissions: [line(1, 92, "cancelled"), line(1, 3980, "pending"), line(1, 328, "pending"), line(1, 220, "cancelled")],
  });
  const withdraw = (amount: unknown, bank: Row = { bankName: "測試銀行", bankAccount: "000-000" }) =>
    w.call("POST /referral/withdraw", { session: { userId: 1 }, body: { amount, ...bank } });
  assert.deepEqual(await withdraw(499), { status: 400, body: { error: "最低提現金額為 500 元" } });
  assert.deepEqual(await withdraw(500, {}), { status: 400, body: { error: "請填寫銀行資訊" } });
  assert.deepEqual(await withdraw(1001), { status: 400, body: { error: "餘額不足" } });
  assert.equal(w.tables.users[0].referralBalance, 1000);
  const ok = await withdraw(600);
  assert.deepEqual(ok, { status: 200, body: { success: true, withdrawal: { id: 1, user_id: 1, amount: 600, fee: 30, bank_name: "測試銀行", bank_account: "000-000", status: "pending" } } });
  assert.equal(w.tables.users[0].referralBalance, 400, "the balance goes down by the amount asked for, nothing else");
  assert.deepEqual(await withdraw(500), { status: 400, body: { error: "餘額不足" } });

  // The hourly job: only pending lines older than 7 days reach the balance; cancelled ones never do.
  for (const c of w.tables.referral_commissions) c.createdAt = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);
  w.tables.referral_commissions[2].createdAt = new Date();
  await w.confirm();
  assert.deepEqual(w.tables.referral_commissions.map(c => c.status), ["cancelled", "confirmed", "pending", "cancelled"]);
  assert.equal(w.tables.users[0].referralBalance, 400 + 3980);
  const mine = await w.call("GET /referral/my", { session: { userId: 1 } });
  assert.deepEqual([mine.body.balance, mine.body.unpaidBonus, mine.body.totalCommission], [4380, 328, 3980 + 328]);
});

// ---------- (c) admin binds a referrer by hand ----------

/** What the route computed for courses before this round: every completed line added up, divided by 100. */
const courseLine = (orderAmount: number) => ({
  referrerId: 1, refereeId: 5, orderType: "course_purchase", orderId: null, orderAmount, commissionAmount: Math.floor(orderAmount * 0.1),
  description: `買家 購買課程 NT$${orderAmount} 佣金 10%`, status: "pending",
});
const digitalLine = (purchase: { id: number; orderNo: string; priceUsdCents: number }, orderAmount: number, commissionAmount: number) => ({
  referrerId: 1, refereeId: 5, orderType: "digital_product", orderId: purchase.id, orderAmount, commissionAmount,
  description: digitalReferralDescription({ buyerName: "買家", productName: "AI Agent 員工包", priceUsdCents: purchase.priceUsdCents, orderAmountTwd: orderAmount, orderNo: purchase.orderNo }),
  status: "pending",
});
const BASIC = { id: 31, userId: 5, orderNo: "DP-BASIC", priceUsdCents: 2900 };
const PRO = { id: 32, userId: 5, orderNo: "DP-PRO", priceUsdCents: 6900 };
const ledgerOf = (purchase: { priceUsdCents: number }, extra: Row = {}) =>
  ({ userId: 5, amount: purchase.priceUsdCents, currency: "usd", planCode: DIGITAL_FINANCE_PLAN_CODE, ...extra });

test("(c) digital orders: US$29 -> 92 and US$69 -> 220, one line per order, not mixed into the course line", async () => {
  const w = world({
    users: [REFERRER, MEMBER],
    purchases: [{ userId: 5, amount: 3980000, planCode: "ai-video-full" }, ledgerOf(BASIC), ledgerOf(PRO)],
    digitalPurchases: [PRO, BASIC],
  });
  const bound = await w.bind(5, " friend88 ");
  assert.deepEqual(bound, { status: 200, body: { message: "已成功綁定推薦碼，推薦人：推薦人", referrerName: "推薦人" } });
  assert.equal(w.tables.users[1].referredBy, 1);
  assert.deepEqual(w.lines(), [courseLine(39800), digitalLine(BASIC, 928, 92), digitalLine(PRO, 2208, 220)]);
  assert.ok(w.lines()[1].description.includes("US$29 (~NT$928)") && w.lines()[2].description.includes("US$69 (~NT$2208)"));
});

test("(c) a member who only bought digital products gets no course line (before: US cents read as cents of a New Taiwan dollar)", async () => {
  const w = world({ users: [REFERRER, MEMBER], purchases: [ledgerOf(BASIC), ledgerOf(PRO)], digitalPurchases: [BASIC, PRO] });
  assert.equal((await w.bind(5, "FRIEND88")).status, 200);
  assert.deepEqual(w.lines(), [digitalLine(BASIC, 928, 92), digitalLine(PRO, 2208, 220)]);
  assert.equal(w.lines().reduce((sum, l) => sum + l.commissionAmount, 0), 312);
});

test("(c) regression: the course line is computed exactly as before, old quirks included", async () => {
  // Every completed line that is not a digital product is added up whatever its currency or
  // plan (also without one), and the total is divided by 100. Nothing else is looked at.
  const cases: Array<{ name: string; purchases: Row[]; orderAmount: number | null }> = [
    { name: "one course in New Taiwan dollars", purchases: [{ amount: 3980000, planCode: "ai-video-full" }], orderAmount: 39800 },
    { name: "several, one of them without a plan code", purchases: [{ amount: 3980000, planCode: "ai-video-full" }, { amount: 328000 }, { amount: 1990000, planCode: "seminar" }], orderAmount: 62980 },
    { name: "a US-dollar course line is added as it is (existing behaviour, left alone)", purchases: [{ amount: 3980000, planCode: "global-full" }, { amount: 9900, currency: "usd", planCode: "global-full" }], orderAmount: 39899 },
    { name: "a total that does not divide by 100 stays fractional (existing behaviour)", purchases: [{ amount: 3980000 }, { amount: 9950, currency: "usd", planCode: "global-full" }], orderAmount: 39899.5 },
    { name: "pending, refunded and other members' lines are not counted", purchases: [{ amount: 3980000 }, { amount: 500000, status: "pending" }, { amount: 700000, status: "refunded" }, { amount: 900000, userId: 2 }], orderAmount: 39800 },
    { name: "a plan code that only looks like the digital one is still a course line", purchases: [{ amount: 100000, planCode: "digital-products-x" }, { amount: 200000, planCode: "DIGITAL-PRODUCTS" }], orderAmount: 3000 },
    { name: "a commission that rounds down to zero is not recorded", purchases: [{ amount: 900 }], orderAmount: null },
    { name: "no purchases", purchases: [], orderAmount: null },
  ];
  for (const { name, purchases, orderAmount } of cases) {
    const w = world({ users: [REFERRER, OTHER, MEMBER], purchases: purchases.map(p => ({ userId: 5, ...p })) });
    assert.equal((await w.bind(5, "FRIEND88")).status, 200, name);
    assert.deepEqual(w.lines(), orderAmount === null ? [] : [courseLine(orderAmount)], name);
    // With digital sales next to them the course line is the same.
    const mixed = world({ users: [REFERRER, OTHER, MEMBER], purchases: [...purchases.map(p => ({ userId: 5, ...p })), ledgerOf(BASIC), ledgerOf(PRO)], digitalPurchases: [BASIC, PRO] });
    assert.equal((await mixed.bind(5, "FRIEND88")).status, 200, name);
    assert.deepEqual(mixed.lines(), [...(orderAmount === null ? [] : [courseLine(orderAmount)]), digitalLine(BASIC, 928, 92), digitalLine(PRO, 2208, 220)], `${name}, with digital sales`);
  }
  assert.equal(courseLine(39899.5).commissionAmount, 3989);
});

test("(c) regression: binding by hand still hands out the sign-up points to both sides, once", async () => {
  const w = world({ users: [{ ...REFERRER, credits: 50 }, { ...MEMBER, credits: 10 }], purchases: [ledgerOf(BASIC)], digitalPurchases: [BASIC] });
  await w.bind(5, "FRIEND88");
  assert.deepEqual(w.tables.users.map(u => u.credits), [250, 210]);
  assert.deepEqual(w.tables.referral_rewards.map(r => [r.referrerId, r.refereeId, r.referrerPoints, r.refereePoints]), [[1, 5, 200, 200]]);
  assert.deepEqual(w.tables.credit_transactions.map(t => [t.userId, t.type, t.amount, t.description]), [[1, "earning", 200, "好友推薦獎勵"], [5, "earning", 200, "使用推薦碼加入獎勵"]]);
  assert.deepEqual(w.tables.users.map(u => u.referralBalance), [777, 0], "no balance changes at binding time");
});

test("(c) no second commission: an order that already has one is skipped; only paid orders count", async () => {
  const refunded = { id: 33, userId: 5, orderNo: "DP-REFUNDED", priceUsdCents: 6900, status: "refunded" };
  const pending = { id: 34, userId: 5, orderNo: "DP-PENDING", priceUsdCents: 6900, status: "pending" };
  const duplicate = { id: 35, userId: 5, orderNo: "DP-DUPLICATE", priceUsdCents: 2900, status: "duplicate" };
  const someoneElse = { id: 36, userId: 2, orderNo: "DP-OTHER", priceUsdCents: 6900 };
  const free = { id: 37, userId: 5, orderNo: "DP-FREE", priceUsdCents: 0 };
  // Booked when it was paid, for an earlier referrer; whatever its status now, it is not booked again.
  for (const status of ["pending", "confirmed", "cancelled"]) {
    const earlier = { referrerId: 2, refereeId: 5, orderType: "digital_product", orderId: BASIC.id, orderAmount: 928, commissionAmount: 92, status, description: "earlier" };
    // A course line with the same number as a digital order is another order: it does not block anything.
    const courseSameNumber = { referrerId: 2, refereeId: 5, orderType: "credit_topup", orderId: PRO.id, orderAmount: 1000, commissionAmount: 100, status: "confirmed", description: "top-up" };
    const w = world({
      users: [REFERRER, OTHER, MEMBER],
      digitalPurchases: [BASIC, PRO, refunded, pending, duplicate, someoneElse, free],
      commissions: [earlier, courseSameNumber],
    });
    assert.equal((await w.bind(5, "FRIEND88")).status, 200, status);
    assert.deepEqual(w.lines(1), [digitalLine(PRO, 2208, 220)], status);
    assert.deepEqual(w.lines(2).map(l => [l.orderType, l.orderId, l.status]), [["credit_topup", PRO.id, "confirmed"], ["digital_product", BASIC.id, status]], "earlier lines are left as they were");
  }
});

test("(c) binding works once per member, so the catch-up runs once; refused requests book nothing", async () => {
  const w = world({ users: [REFERRER, OTHER, MEMBER], purchases: [{ userId: 5, amount: 3980000 }, ledgerOf(BASIC)], digitalPurchases: [BASIC] });
  assert.deepEqual(await w.bind(5, "MEMBER55"), { status: 400, body: { message: "不能使用自己的推薦碼" } });
  assert.deepEqual(await w.bind(5, "NOBODY99"), { status: 400, body: { message: "推薦碼無效，找不到對應的推薦人" } });
  assert.deepEqual(await w.bind(5, "   "), { status: 400, body: { message: "請輸入推薦碼" } });
  assert.deepEqual(await w.bind(404, "FRIEND88"), { status: 404, body: { message: "找不到該用戶" } });
  assert.deepEqual([w.lines().length, w.state.digitalLedgerCalls, w.tables.referral_rewards.length], [0, 0, 0]);

  assert.equal((await w.bind(5, "FRIEND88")).status, 200);
  const once = w.lines();
  assert.deepEqual(once, [courseLine(39800), digitalLine(BASIC, 928, 92)]);
  for (const code of ["FRIEND88", "OTHER333"]) {
    assert.deepEqual(await w.bind(5, code), { status: 400, body: { message: "此用戶已有推薦人，無法重複綁定" } });
  }
  assert.deepEqual(w.lines(), once);
  assert.deepEqual([w.state.digitalLedgerCalls, w.tables.referral_rewards.length, w.tables.users[2].referredBy], [1, 1, 1]);
});

test("(c) when the digital catch-up fails the binding and the course line stand", async () => {
  const w = world({ users: [REFERRER, MEMBER], purchases: [{ userId: 5, amount: 3980000 }, ledgerOf(BASIC)], digitalPurchases: [BASIC] });
  w.state.digitalLedgerFails = true;
  assert.deepEqual(await w.bind(5, "FRIEND88"), { status: 200, body: { message: "已成功綁定推薦碼，推薦人：推薦人", referrerName: "推薦人" } });
  assert.deepEqual(w.lines(), [courseLine(39800)]);
  assert.equal(w.tables.users[1].referredBy, 1);
});

test("(c) the catch-up itself: same numbers as at payment time, nothing for a member bound to themselves", async () => {
  const booked: Row[] = [];
  const ledger: DigitalManualBindLedger = {
    listPaidPurchases: async () => [BASIC, PRO, { id: 40, orderNo: "DP-CENTS", priceUsdCents: 2999 }, { id: 41, orderNo: "DP-TINY", priceUsdCents: 30 }]
      .map(p => ({ ...p, productName: "AI Agent 員工包", buyerName: "買家" })),
    hasReferralCommission: async purchaseId => booked.some(c => c.purchaseId === purchaseId),
    insertReferralCommission: async commission => { booked.push(commission); },
  };
  assert.deepEqual(await bookDigitalReferralsOnManualBind(ledger, { userId: 5, referrerId: 5 }), { bookedCount: 0, commissionTwd: 0, skippedCount: 0 });
  assert.deepEqual(await bookDigitalReferralsOnManualBind(ledger, { userId: 5, referrerId: 1 }), { bookedCount: 3, commissionTwd: 92 + 220 + 95, skippedCount: 1 });
  assert.deepEqual(booked.map(c => [c.referrerId, c.refereeId, c.purchaseId, c.orderAmountTwd, c.commissionTwd]),
    [[1, 5, 31, 928, 92], [1, 5, 32, 2208, 220], [1, 5, 40, 959, 95]]);
  assert.deepEqual(await bookDigitalReferralsOnManualBind(ledger, { userId: 5, referrerId: 1 }), { bookedCount: 0, commissionTwd: 0, skippedCount: 4 });
  assert.equal(booked.length, 3);
});

test("(c) routes/admin.ts: the course call is the same text as before and the conversion is not written a second time", () => {
  const route = bindRouteSource().replace(/\r\n/g, "\n");
  assert.ok(route.includes('processReferralCommission(userId, totalAmount / 100, "course_purchase").catch((err) =>\n        console.error("推薦佣金錯誤:", err),\n      );'));
  assert.ok(route.includes(".select({ total: sql<number>`COALESCE(SUM(${purchasesTable.amount}), 0)` })"));
  assert.ok(route.includes('eq(purchasesTable.userId, userId), eq(purchasesTable.status, "completed"),'));
  assert.ok(route.includes("sql`${purchasesTable.planCode} IS DISTINCT FROM ${DIGITAL_FINANCE_PLAN_CODE}`"));
  assert.ok(route.includes("bookDigitalReferralsOnManualBind(digitalManualBindLedger(tx), { userId, referrerId: referrer.id })"));
  assert.equal([...route.matchAll(/processReferralCommission\(/g)].length, 1);
  assert.equal([...route.matchAll(/processReferralReward\(/g)].length, 1);
  const code = route.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
  assert.equal(/\b32\b|\* ?10\b|0\.1\b|digital_product/.test(code), false, "no rate, share or order type of its own: those come from digitalProductPolicy.ts");
  assert.equal([...ADMIN_SOURCE.matchAll(/processReferralCommission\(/g)].length, 2, "routes/admin.ts call sites");
});
