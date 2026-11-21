import test, { after } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { pool } from "@workspace/db";
import adminRouter from "../routes/admin";
import { loadFinanceSales } from "./financeSales";
import { toTaipeiDate } from "./financeReports";

after(async () => pool.end());

test("finance endpoints include course orders without classifying them as credit (read-only dev smoke)", async t => {
  assert.notEqual(process.env.NODE_ENV, "production");
  assert.equal((await pool.query("select current_database() as name")).rows[0].name, "heliumdb");
  const { rows: [admin] } = await pool.query("select id from users where role='admin' order by id limit 1");
  assert.ok(admin, "development admin fixture required");
  // Session injection exists only inside this test process, never the running app.
  const app = express();
  app.use((req, _res, next) => { (req as any).session = { userId: admin.id }; next(); });
  app.use("/api", adminRouter);
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>(resolve => server.once("listening", resolve));
  const address = server.address() as { port: number };
  const get = async (path: string) => {
    const response = await fetch(`http://127.0.0.1:${address.port}/api/admin/finance/${path}`);
    assert.equal(response.status, 200, path);
    return response.json() as Promise<any>;
  };
  try {
    const { sales, creditOrders } = await loadFinanceSales();
    const courseIds = new Set(sales.filter(p => p.financeId.startsWith("order-")).map(p => p.id));
    assert.equal(creditOrders.some(o => courseIds.has(o.id)), false);
    const paidSales = sales.filter(p => p.status === "completed");
    await t.test("summary counts paid course and bundle orders as course sales", async () => {
      const summary = await get("summary");
      assert.equal(summary.purchaseCount, paidSales.length);
      assert.equal(summary.orderCount, creditOrders.filter(o => o.status === "paid").length);
    });
    await t.test("daily course counts match summary, not credit counts", async () => {
      const today = toTaipeiDate(new Date());
      const query = `?startDate=${today}&endDate=${today}`;
      const daily = await get(`daily-orders${query}`);
      const summary = await get(`summary${query}`);
      assert.equal(daily.length, 1);
      assert.equal(daily[0].purchaseCount, summary.purchaseCount);
      assert.equal(daily[0].orderCount, summary.orderCount);
    });
    for (const path of ["project-pnl", "ad-roas", "channel-pnl", "course-stats", "source-stats", "transactions?type=purchase", "transactions?type=order"]) {
      await t.test(path, async () => { await get(path); });
    }
  } finally {
    await new Promise<void>((resolve, reject) => server.close(err => err ? reject(err) : resolve()));
  }
});
