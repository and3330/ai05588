import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { randomUUID, createCipheriv } from "node:crypto";
import { pool } from "@workspace/db";
import router from "../routes/ecpay-invoice";
import { loadPaidCourseOrder, orderInvoiceKey } from "./orderAfterSales";
import { deliverOrderWelcome, renderOrderWelcome } from "./orderWelcome";

test("paid course after-sales: issue, duplicate lock, void/reissue, uncertain response and welcome", async () => {
  assert.notEqual(process.env.REPLIT_DEPLOYMENT, "1");
  assert.equal((await pool.query("select current_database() as name")).rows[0].name, "heliumdb");
  const admin = (await pool.query("select id from users where role='admin' limit 1")).rows[0];
  assert.ok(admin);
  const reference = `test-after-sales-${randomUUID()}`;
  const bundleId = randomUUID();
  let orderId: number | undefined;
  const originalFetch = globalThis.fetch;
  const envKeys = ["ECPAY_MERCHANT_ID", "ECPAY_INVOICE_HASH_KEY", "ECPAY_INVOICE_HASH_IV"];
  const originalEnv = envKeys.map(k => process.env[k]);
  const fakeKey = "0123456789abcdef";
  let calls = 0;
  let uncertain = false;
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    (req as any).session = { userId: req.headers["x-test-auth"] ? admin.id : undefined };
    next();
  });
  app.use("/api", router);
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>(r => server.once("listening", r));
  const base = `http://127.0.0.1:${(server.address() as any).port}`;
  const request = async (path: string, body: object, auth = true) => {
    const r = await originalFetch(`${base}/api/admin/ecpay-invoice/${path}`, {
      method: "POST", headers: { "Content-Type": "application/json", ...(auth ? { "x-test-auth": "1" } : {}) },
      body: JSON.stringify(body),
    });
    return { status: r.status, body: await r.json() as any };
  };
  try {
    envKeys.forEach(k => { process.env[k] = fakeKey; });
    globalThis.fetch = async (url, options) => {
      assert.ok(String(url).startsWith("https://einvoice.ecpay.com.tw/"), "No unexpected external request");
      calls++;
      if (uncertain) throw new Error("simulated response loss");
      const cipher = createCipheriv("aes-128-cbc", Buffer.from(fakeKey), Buffer.from(fakeKey));
      const data = { RtnCode: 1, RtnMsg: "OK", InvoiceNo: `TEST${calls}`, InvoiceDate: "2026-11-10", RandomNumber: "1234" };
      const encrypted = Buffer.concat([cipher.update(encodeURIComponent(JSON.stringify(data)), "utf8"), cipher.final()]).toString("base64");
      return new Response(JSON.stringify({ TransCode: 1, Data: encrypted }), { status: 200 });
    };
    orderId = (await pool.query(`insert into orders(user_id,order_number,product_name,amount,status,order_kind,currency)
      values($1,$2,'Fixture',11800,'pending','course','TWD') returning id`, [admin.id, reference])).rows[0].id;
    const items = [{ planTitle: "<套餐>", courseTitle: "AI 主理人", courseSlug: "ai-staff-gorkbot", planCode: "fixture" }];
    await pool.query(`insert into course_bundles(id,user_id,order_id,gateway,reference,amount_twd,items,request_key,name,email,status,payment_status,expires_at)
      values($1,$2,$3,'ecpay',$4,11800,$5,$4,'Fixture','fixture@example.invalid','held','pending',now()+interval '1 hour')`,
    [bundleId, admin.id, orderId, reference, JSON.stringify(items)]);
    assert.equal((await request("issue", { orderId }, false)).status, 401);
    assert.equal((await request("issue", { orderId })).status, 400);
    assert.equal(calls, 0, "Unpaid never contacts provider");
    await pool.query("update orders set status='paid' where id=$1", [orderId]);
    await pool.query("update course_bundles set status='confirmed',payment_status='paid' where id=$1", [bundleId]);
    const data = await loadPaidCourseOrder(orderId!);
    const mail = renderOrderWelcome(data, "<Name>", "https://example.invalid");
    assert.ok(mail.html.includes("&lt;套餐&gt;") && !mail.html.includes("<Name>"));
    assert.ok(mail.html.includes("https://x.ai/bot") && mail.html.includes("my-cohorts"));
    assert.ok(mail.html.includes("尚未選定日期前"));
    await assert.rejects(() => deliverOrderWelcome(data, { name: "Fixture", email: "fixture@example.invalid" }, base, async () => false), /未接受/);
    let delivered = 0;
    await deliverOrderWelcome(data, { name: "Fixture", email: "fixture@example.invalid" }, base, async mail => {
      assert.equal(mail.to, "fixture@example.invalid"); delivered++; return true;
    });
    assert.equal(delivered, 1);
    assert.equal((await request("issue", { orderId, customerIdentifier: "12345678" })).status, 400);
    assert.equal(calls, 0, "B2B address required");
    const pair = await Promise.all([request("issue", { orderId }), request("issue", { orderId })]);
    assert.deepEqual(pair.map(p => p.status).sort(), [200, 409]);
    assert.equal(calls, 1, "Concurrent issuance reaches provider once");
    const first = pair.find(p => p.status === 200)!.body;
    assert.equal((await request("void", { orderId, invoiceNo: "OTHER", invoiceDate: first.invoiceDate })).status, 409);
    assert.equal((await request("void", { orderId, invoiceNo: first.invoiceNo, invoiceDate: first.invoiceDate })).status, 200);
    assert.equal((await pool.query("select count(*)::int n from invoices where note=$1", [orderInvoiceKey(orderId!)])).rows[0].n, 0);
    uncertain = true;
    assert.equal((await request("issue", { orderId })).status, 500);
    assert.equal((await request("issue", { orderId })).status, 409);
    assert.equal(calls, 3, "Unknown issue result never reissues automatically");
  } finally {
    globalThis.fetch = originalFetch;
    envKeys.forEach((k, i) => { if (originalEnv[i] === undefined) delete process.env[k]; else process.env[k] = originalEnv[i]; });
    if (orderId) {
      await pool.query("delete from invoices where note = $1 or note = $2", [orderInvoiceKey(orderId), `void:${orderInvoiceKey(orderId)}`]);
      await pool.query("delete from course_bundles where id=$1 and reference=$2", [bundleId, reference]);
      await pool.query("delete from orders where id=$1 and order_number=$2", [orderId, reference]);
    }
    await new Promise<void>((resolve, reject) => server.close(e => e ? reject(e) : resolve()));
    await pool.end();
  }
});
