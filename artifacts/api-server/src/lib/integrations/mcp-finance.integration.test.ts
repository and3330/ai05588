import test, { after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { pool } from "@workspace/db";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createMcpServer, type McpActor } from "./mcp-tools";
import { expenseEntry } from "./mcp-finance";
import {
  computeChannelPnl, computeCourseStats, computeDailyOrders, computeFinanceSummary, computeSourceStats, financeRange, listIncomeRecords,
} from "../financeReports";

after(() => pool.end());
const FINANCE_TOOLS = ["get_ad_roas", "get_channel_pnl", "get_course_pnl", "get_course_stats", "get_daily_orders", "get_finance_summary",
  "get_source_stats", "list_cost_projects", "list_expenses", "list_income", "record_expenses"].sort();

async function connect(actor: McpActor) {
  const server = createMcpServer(actor);
  const [a, b] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "t", version: "1" });
  await Promise.all([server.connect(a), client.connect(b)]);
  return client;
}
async function call(client: Client, name: string, args: Record<string, unknown>) {
  const r = await client.callTool({ name, arguments: args }) as { isError?: boolean; content: { text: string }[] };
  return { error: !!r.isError, text: r.content[0].text, data: r.isError ? null : JSON.parse(r.content[0].text) };
}

test("entry schema: dates, currency, category", () => {
  assert.equal(expenseEntry.parse({ date: "2026-11-21", amount: 1200, description: "Meta 廣告" }).category, "ad_spend");
  assert.throws(() => expenseEntry.parse({ date: "2026-02-30", amount: 1, description: "x" }));
  assert.throws(() => expenseEntry.parse({ date: "2026/11/21", amount: 1, description: "x" }));
  assert.throws(() => expenseEntry.parse({ date: "2026-11-21", amount: -5, description: "x" }));
  assert.throws(() => expenseEntry.parse({ date: "2026-11-21", amount: 5, description: "x", currency: "BTC" }));
  assert.throws(() => expenseEntry.parse({ date: "2026-11-21", amount: 5, description: "x", id: 3 }));
});

test("finance tools: admin only with finance scopes; record once, then P&L and ROAS see it", async () => {
  assert.equal((await pool.query("select current_database() as name")).rows[0].name, "heliumdb", "Development database only");
  const { rows: [admin] } = await pool.query("SELECT id FROM users WHERE role='admin' ORDER BY id LIMIT 1");
  assert.ok(admin, "needs an admin user");
  const base = { id: admin.id, clientId: "test-finance" };

  // A server with no tools at all has no tools/list method; that counts as "no finance tools".
  const list = async (actor: McpActor) => {
    const c = await connect(actor);
    try { return (await c.listTools()).tools.map(t => t.name); } catch { return []; } finally { await c.close(); }
  };
  assert.deepEqual((await list({ ...base, role: "admin", scopes: ["finance:read", "finance:write"] })).filter(n => FINANCE_TOOLS.includes(n)).sort(), FINANCE_TOOLS);
  assert.deepEqual((await list({ ...base, role: "admin", scopes: ["finance:read"] })).filter(n => FINANCE_TOOLS.includes(n)).sort(), FINANCE_TOOLS.filter(n => n !== "record_expenses"));
  assert.equal((await list({ ...base, role: "admin", scopes: ["orders:read"] })).some(n => FINANCE_TOOLS.includes(n)), false);
  assert.equal((await list({ ...base, role: "sub_admin", scopes: ["finance:read", "finance:write"] })).some(n => FINANCE_TOOLS.includes(n)), false);

  const tag = `測試廣告 ${randomUUID().slice(0, 8)}`;
  const day = "2026-11-21";
  const client = await connect({ ...base, role: "admin", scopes: ["finance:read", "finance:write"] });
  try {
    const before = await call(client, "get_ad_roas", { startDate: day, endDate: day });
    const pnlBefore = await call(client, "get_course_pnl", { startDate: day, endDate: day });
    const vibeBefore = pnlBefore.data.projects.find((p: { project: string }) => p.project === "vibecoding")?.adSpend ?? 0;

    const entries = [
      { date: day, amount: 1500, description: `${tag} Meta`, projectCode: "vibecoding" },
      { date: day, amount: 10, currency: "usd", description: `${tag} Google` },
    ];
    const first = await call(client, "record_expenses", { entries });
    assert.equal(first.error, false, first.text);
    assert.equal(first.data.created, 2);
    assert.equal(first.data.results[1].amountTwd, 320, "USD converted with the report's own rate");

    const again = await call(client, "record_expenses", { entries });
    assert.equal(again.data.created, 0);
    assert.equal(again.data.duplicates, 2, "a rerun adds nothing");

    const bad = await call(client, "record_expenses", { entries: [{ date: day, amount: 1, description: `${tag} x`, projectCode: "no-such-course" }] });
    assert.equal(bad.error, true);
    assert.match(bad.text, /無效的歸屬代碼/);

    const listed = await call(client, "list_expenses", { startDate: day, endDate: day, category: "ad_spend" });
    const mine = listed.data.expenses.filter((e: { description: string }) => e.description.startsWith(tag));
    assert.equal(mine.length, 2);
    assert.ok(mine.every((e: { day: string; currency: string }) => e.day === day && e.currency === "TWD"));
    assert.match(mine.find((e: { description: string }) => e.description.endsWith("Google")).note, /原幣 USD 10/);

    const after = await call(client, "get_ad_roas", { startDate: day, endDate: day });
    assert.equal(after.data.totalAdSpend - before.data.totalAdSpend, 1820);
    assert.equal(after.data.daily[0].date, day);
    const pnlAfter = await call(client, "get_course_pnl", { startDate: day, endDate: day });
    const vibeAfter = pnlAfter.data.projects.find((p: { project: string }) => p.project === "vibecoding").adSpend;
    assert.equal(vibeAfter - vibeBefore, 1500, "course P&L sees the ad spend on its course");
    assert.equal(pnlAfter.data.sharedAdSpend - pnlBefore.data.sharedAdSpend, 320, "unassigned spend is shared");

    // Each dashboard tab tool returns exactly what the back office computes for the same dates.
    const range = { startDate: "2026-11-01", endDate: day };
    const r = financeRange(range.startDate, range.endDate);
    const same = async (tool: string, args: Record<string, unknown>, expected: unknown) => {
      const got = await call(client, tool, args);
      assert.equal(got.error, false, `${tool}: ${got.text}`);
      assert.deepEqual(got.data, JSON.parse(JSON.stringify(expected)), tool);
    };
    await same("get_finance_summary", range, { ...(await computeFinanceSummary(r)), currency: "TWD" });
    assert.equal((await call(client, "get_finance_summary", range)).data.totalExpenses >= 1820, true, "summary sees the new expenses");
    await same("get_channel_pnl", range, { ...(await computeChannelPnl(r)), currency: "TWD" });
    await same("get_course_stats", range, { ...(await computeCourseStats(r)), currency: "TWD" });
    await same("get_source_stats", range, { ...(await computeSourceStats(r)), currency: "TWD" });
    await same("get_daily_orders", { ...range, days: 30 }, { daily: await computeDailyOrders({ ...r, days: 30 }), currency: "TWD" });
    const income = await call(client, "list_income", { ...range, limit: 5 });
    assert.equal(income.data.total, (await listIncomeRecords(r)).length);
    assert.ok(income.data.income.length <= 5);

    const { rows: audits } = await pool.query("SELECT outcome FROM integration_audit WHERE client_id='test-finance' AND action='record_expenses'");
    assert.ok(audits.some(a => a.outcome === "success") && audits.some(a => a.outcome === "failed"));
  } finally {
    await client.close();
    await pool.query("DELETE FROM expenses WHERE description LIKE $1", [`${tag}%`]);
    await pool.query("DELETE FROM integration_audit WHERE client_id='test-finance'");
  }
});
