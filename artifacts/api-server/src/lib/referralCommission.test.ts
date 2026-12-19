import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

/**
 * Regression lock for the course referral commission rules as they stand. Digital products
 * book their own commission (round 4, digitalProductReferral.ts) without changing or calling
 * any of this. Runs the real `routes/referral.ts` in an isolated VM with an in-memory
 * database: no database, no network.
 *
 * What is pinned: a flat 10% of the order amount, rounded down, in whole New Taiwan dollars;
 * recorded as "pending"; no row without a referrer; the only duplicate check is the one made
 * when an order id is passed; after 7 days the amount is added to the referrer's balance as is.
 */
type Row = Record<string, any>;

function harness(users: Row[]) {
  const commissions: Row[] = [];
  const balanceUpdates: Array<{ amount: number; userId: number }> = [];
  const usersTable = { __table: "users", id: "users.id", referredBy: "users.referredBy", name: "users.name" };
  const referralCommissionsTable = { __table: "referral_commissions" };
  const db = {
    select: () => ({ from: (table: Row) => ({ where: (cond: Row) => ({ limit: async () => {
      assert.equal(table, usersTable);
      assert.equal(cond.column, usersTable.id);
      return users.filter(u => u.id === cond.value);
    } }) }) }),
    insert: (table: Row) => ({ values: async (value: Row) => {
      assert.equal(table, referralCommissionsTable, "only the commission ledger is written");
      commissions.push({ id: commissions.length + 1, createdAt: new Date(), ...value });
    } }),
    update: () => { throw new Error("processReferralCommission must not update anything"); },
  };
  const pool = {
    query: async (text: string, params: any[]) => {
      assert.equal(text, "SELECT id FROM referral_commissions WHERE referee_id = $1 AND order_type = $2 AND order_id = $3 LIMIT 1");
      return { rows: commissions.filter(c => c.refereeId === params[0] && c.orderType === params[1] && c.orderId === params[2]).map(c => ({ id: c.id })) };
    },
    connect: async () => ({
      query: async (text: string, params?: any[]) => {
        if (/^\s*UPDATE referral_commissions/.test(text)) {
          const due = commissions.filter(c => c.status === "pending" && c.createdAt <= params![0]);
          for (const c of due) c.status = "confirmed";
          return { rows: due.map(c => ({ referrer_id: c.referrerId, commission_amount: c.commissionAmount })) };
        }
        if (/^\s*UPDATE users SET referral_balance/.test(text)) balanceUpdates.push({ amount: params![0], userId: params![1] });
        return { rows: [] };
      },
      release() {},
    }),
  };
  const exports: Record<string, any> = {};
  const source = fs.readFileSync(new URL("../routes/referral.ts", import.meta.url), "utf8");
  const result = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    reportDiagnostics: true,
  });
  assert.equal(result.diagnostics?.filter(d => d.category === ts.DiagnosticCategory.Error).length, 0);
  const route = () => undefined;
  vm.runInNewContext(result.outputText, {
    exports,
    require: (id: string) => {
      if (id === "express") return { Router: () => ({ get: route, post: route, patch: route, put: route, delete: route }) };
      if (id === "@workspace/db") return { db, pool };
      if (id === "@workspace/db/schema") return { usersTable, referralCommissionsTable, referralWithdrawalsTable: {}, referralRewardsTable: {}, creditTransactionsTable: {}, referralTrackingTable: {} };
      if (id === "drizzle-orm") return { eq: (column: unknown, value: unknown) => ({ column, value }), sql: () => ({}) };
      throw new Error(`unexpected import ${id}`);
    },
    process: { env: {} }, Date, Math, parseInt,
    console: { log() {}, warn() {}, error() {} },
    fetch: () => { throw new Error("Network access prohibited in this test"); },
  });
  return { commissions, balanceUpdates, source,
    process: exports.processReferralCommission as (buyer: number, amount: number, type: string, orderId?: number, description?: string) => Promise<void>,
    confirm: exports.confirmPendingCommissions as () => Promise<void> };
}

const REFERRER = { id: 1, name: "推薦人", referredBy: null };
const BUYER = { id: 2, name: "買家", referredBy: 1 };
const NO_REFERRER = { id: 3, name: "路人", referredBy: null };

test("commission is a flat 10% of the order amount, rounded down, recorded as pending", async () => {
  const cases: Array<[number, number]> = [[39800, 3980], [3280, 328], [12345, 1234], [19, 1], [10, 1], [99999, 9999], [928, 92]];
  for (const [orderAmount, commissionAmount] of cases) {
    const h = harness([REFERRER, BUYER]);
    await h.process(BUYER.id, orderAmount, "course_purchase");
    assert.equal(h.commissions.length, 1, String(orderAmount));
    const { id: _id, createdAt: _createdAt, ...row } = h.commissions[0];
    assert.deepEqual(row, {
      referrerId: 1, refereeId: 2, orderType: "course_purchase", orderId: null, orderAmount, commissionAmount,
      description: `買家 購買課程 NT$${orderAmount} 佣金 10%`, status: "pending",
    });
  }
});

test("the caller's description is kept; a credit top-up gets its own default wording", async () => {
  const h = harness([REFERRER, BUYER]);
  await h.process(BUYER.id, 39800, "course_purchase", undefined, "購買課程 NT$39800 (cs_fixture)");
  await h.process(BUYER.id, 1000, "credit_topup", 77);
  assert.equal(h.commissions[0].description, "購買課程 NT$39800 (cs_fixture)");
  assert.deepEqual([h.commissions[1].description, h.commissions[1].orderId, h.commissions[1].commissionAmount], ["買家 儲值積分 NT$1000 佣金 10%", 77, 100]);
});

test("no row: no referrer, unknown buyer, zero or negative amount, or a commission that rounds down to zero", async () => {
  const h = harness([REFERRER, BUYER, NO_REFERRER]);
  await h.process(NO_REFERRER.id, 39800, "course_purchase");
  await h.process(999, 39800, "course_purchase");
  await h.process(BUYER.id, 0, "course_purchase");
  await h.process(BUYER.id, -500, "course_purchase");
  await h.process(BUYER.id, 9, "course_purchase");
  assert.equal(h.commissions.length, 0);
});

test("duplicates: checked only when an order id is passed (a repeat without one is recorded again)", async () => {
  const h = harness([REFERRER, BUYER]);
  await h.process(BUYER.id, 1000, "credit_topup", 55);
  await h.process(BUYER.id, 1000, "credit_topup", 55);
  assert.equal(h.commissions.length, 1, "same order id: one row");
  await h.process(BUYER.id, 1000, "credit_topup", 56);
  assert.equal(h.commissions.length, 2, "another order id: another row");
  await h.process(BUYER.id, 1000, "course_purchase", 55);
  assert.equal(h.commissions.length, 3, "the check is per order type");
  await h.process(BUYER.id, 39800, "course_purchase");
  await h.process(BUYER.id, 39800, "course_purchase");
  assert.equal(h.commissions.length, 5, "no order id: nothing stops a repeat (current behaviour)");
});

test("a failure is swallowed so the payment that triggered it is not affected", async () => {
  const h = harness([REFERRER, BUYER]);
  await assert.doesNotReject(h.process("not-a-user" as unknown as number, Number.NaN, "course_purchase"));
  assert.equal(h.commissions.length, 0);
});

test("after 7 days a pending commission is confirmed and added to the referrer's balance as is", async () => {
  const h = harness([REFERRER, BUYER]);
  await h.process(BUYER.id, 39800, "course_purchase");
  await h.process(BUYER.id, 3280, "course_purchase");
  h.commissions[0].createdAt = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);
  h.commissions[1].createdAt = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000);
  await h.confirm();
  assert.deepEqual(h.commissions.map(c => c.status), ["confirmed", "pending"]);
  assert.deepEqual(h.balanceUpdates, [{ amount: 3980, userId: 1 }]);
  await h.confirm();
  assert.equal(h.balanceUpdates.length, 1, "a confirmed commission is not paid into the balance twice");
});

test("the fixed numbers and the New Taiwan dollar ledger are unchanged", () => {
  const { source } = harness([]);
  for (const line of ["const MIN_WITHDRAW = 500;", "const WITHDRAW_FEE = 30;", "const COMMISSION_RATE = 0.1;",
    "const commissionAmount = Math.floor(orderAmount * COMMISSION_RATE);"]) assert.ok(source.includes(line), line);
  const schema = fs.readFileSync(new URL("../../../../lib/db/src/schema/referral.ts", import.meta.url), "utf8");
  const table = schema.slice(schema.indexOf('pgTable("referral_commissions"'), schema.indexOf("export type ReferralCommission"));
  assert.deepEqual([...table.matchAll(/^\s+(\w+): /gm)].map(m => m[1]),
    ["id", "referrerId", "refereeId", "orderType", "orderId", "orderAmount", "commissionAmount", "description", "status", "confirmedAt", "createdAt"],
    "the commission ledger has no currency column: every amount in it is New Taiwan dollars");
});

test("course payment flows still call it the same way; digital products book their own commission without calling it", () => {
  const read = (path: string) => fs.readFileSync(new URL(path, import.meta.url), "utf8");
  const stripe = read("../webhookHandler.ts");
  const airwallex = read("../airwallexWebhookHandler.ts");
  for (const [name, text] of [["stripe", stripe], ["airwallex", airwallex]] as const) {
    assert.equal([...text.matchAll(/processReferralCommission\(/g)].length, 3, `${name} call sites`);
    // US-dollar course add-ons are converted at the fixed rate before they reach the ledger.
    assert.ok(text.includes("const amountTwdApprox = Math.round(amountUsd * 32);"), `${name} fixed rate`);
  }
  assert.ok(stripe.includes('processReferralCommission(userId, amountTWD, "course_purchase", undefined, `購買課程 NT$${amountTWD} (${session.id})`)'));
  assert.ok(airwallex.includes('processReferralCommission(userId, amountTWD, "course_purchase", undefined, `購買課程 NT$${amountTWD} (Airwallex ${intent.id})`)'));
  const dir = new URL("./", import.meta.url);
  const digital = fs.readdirSync(dir).filter(f => /^digitalProduct\w*\.ts$/.test(f) && !f.endsWith(".test.ts"));
  assert.ok(digital.length >= 6);
  for (const file of [...digital.map(f => `./${f}`), "../routes/digital-products.ts"]) {
    const code = read(file).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
    // Digital products never go through the course commission function, never hand out the
    // sign-up reward points and never change a referrer's balance.
    assert.equal(/processReferralCommission|processReferralReward|confirmPendingCommissions|referralBalance|referral_balance/.test(code), false, `${file} stays out of the course commission code`);
    // One file, and only that file, reads or writes the commission ledger and `referred_by`.
    if (file !== "./digitalProductReferral.ts") {
      assert.equal(/referralCommissionsTable|referral_commissions|referralTrackingTable|usersTable\.referredBy/.test(code), false, `${file} does not touch the referral ledger itself`);
    }
  }
  const ledgerCode = read("./digitalProductReferral.ts").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
  assert.ok(ledgerCode.includes("orderType: DIGITAL_REFERRAL_ORDER_TYPE, orderId: commission.purchaseId"), "digital lines carry their own type and the purchase id");
  assert.equal(/course_purchase|credit_topup/.test(ledgerCode), false, "and never a course or top-up line");
});
