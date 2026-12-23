import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

// Execute the real callback modules in an isolated VM. No workspace module,
// database, provider client, environment secret, or network request is loaded.
// The core is mocked deliberately: transactional idempotency has separate tests.
const reference = "COH123";
const env: Record<string, string> = {
  STRIPE_WEBHOOK_SECRET: "test-only",
  AIRWALLEX_WEBHOOK_SECRET: "test-only",
  PAY4U_ACCESS_TOKEN: "test-only",
  ECPAY_MERCHANT_ID: "123", ECPAY_HASH_KEY: "test-only", ECPAY_HASH_IV: "test-only",
  NEWEBPAY_MERCHANT_ID: "123",
  NEWEBPAY_HASH_KEY: "12345678901234567890123456789012",
  NEWEBPAY_HASH_IV: "1234567890123456",
};

function harness() {
  const calls: any[] = [];
  const providerCalls: any[] = [];
  const state = { persisted: true, fail: false };
  const core = {
    getCohortIntentByReference: async (gateway: string, ref: string) =>
      state.persisted && ref === reference ? {
        id: "registration-uuid", gateway, reference: ref, amountTwd: 5000, currency: "TWD",
        status: "held", paymentStatus: "pending", expiresAt: new Date(Date.now() + 7 * 24 * 3600000),
      } : null,
    finalizeCohortPayment: async (input: any) => {
      if (state.fail) throw new Error("Transient core failure");
      calls.push(input);
      return true;
    },
  };
  function load(file: string, overrides: Record<string, any> = {}) {
    const routes: Record<string, any> = {};
    const router: Record<string, any> = {};
    for (const method of ["get", "post", "put", "patch", "delete", "use"]) {
      router[method] = (path: string, ...handlers: any[]) => { routes[`${method} ${path}`] = handlers.at(-1); };
    }
    const exports: Record<string, any> = {};
    const source = fs.readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
    const result = ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
      reportDiagnostics: true,
    });
    assert.equal(result.diagnostics?.filter(d => d.category === ts.DiagnosticCategory.Error).length, 0);
    vm.runInNewContext(result.outputText, {
      exports,
      require: (id: string) => {
        if (id in overrides) return overrides[id];
        if (id === "crypto" || id === "node:crypto") return crypto;
        if (id === "express") return { Router: () => router };
        if (id.includes("localCheckoutRetry")) return {
          guardLocalCheckout: async () => {}, withLocalRetry: (fn: () => unknown) => fn(),
          localForm: (gateway: string) => ["ecpay", "newebpay"].includes(gateway),
        };
        if (id.includes("cohortCommerce")) return core;
        if (id.includes("stripeClient")) return {
          getStripeClient: () => ({
            webhooks: { constructEvent: (body: Buffer, signature: string) => {
              if (signature !== "valid") throw new Error("Invalid test signature");
              return JSON.parse(body.toString());
            } },
            checkout: { sessions: { create: async (params: any) => {
              providerCalls.push(params);
              return { id: "cs_test", url: "https://example.invalid/stripe" };
            } } },
          }),
        };
        if (id.includes("airwallexClient")) return {
          airwallexRequest: async (...params: any[]) => {
            providerCalls.push(params);
            return { id: "pi_test", client_secret: "test-only" };
          },
          buildHostedCheckoutUrl: () => "https://example.invalid/airwallex",
        };
        if (id.includes("base-url")) return { getBaseUrl: () => "https://example.invalid" };
        if (id === "@workspace/db") return {
          db: new Proxy({}, { get: () => () => { throw new Error("Unexpected database access"); } }),
        };
        // Imported legacy fulfillment helpers must never be reached by cohorts.
        return {};
      },
      process: { env: { ...env } }, Buffer, Date, URLSearchParams,
      console: { log() {}, warn() {}, error() {} },
      setTimeout: () => 0, setInterval: () => 0,
      fetch: () => { throw new Error("Network access prohibited in this test"); },
    }, { filename: file });
    return { exports, routes };
  }
  return { calls, providerCalls, state, load };
}

function response() {
  return {
    code: 200, body: null as any,
    status(code: number) { this.code = code; return this; },
    json(body: any) { this.body = body; return this; },
    send(body: any) { this.body = body; return this; },
    redirect(body: any) { this.body = body; return this; },
  };
}

test("fresh and resumed cohort checkout return immutable server amount after provider fields without live calls", async () => {
  for (const resumed of [false, true]) {
    const h = harness();
    const row = { id: "registration-uuid", reference, gateway: "stripe", amountTwd: 13000,
      expiresAt: new Date("2099-01-01"), name: "Fixture", email: "fixture@example.invalid", phone: "0900000000",
      snapshot: { courseTitle: "Fixture course", cohortName: "Fixture cohort" },
      checkoutData: resumed ? { checkout: { type: "redirect", url: "https://example.invalid/resume", amountTwd: 1 } } : {} };
    let providerCalls = 0;
    let attached = 0;
    const { routes } = h.load("routes/cohortCheckout.ts", {
      "@workspace/db": { db: {
        transaction: async (fn: (tx: object) => Promise<unknown>) => fn({}),
        update: () => ({ set: () => ({ where: async () => undefined }) }),
      } },
      "@workspace/db/schema": { cohortRegistrationsTable: { id: "id" } },
      "drizzle-orm": { eq: () => null },
      "../lib/cohortCommerce": {
        reserveCohort: async () => row,
        attachCohortCheckout: async () => { attached++; },
      },
      "../lib/cohortGateways": { createCohortGatewayCheckout: async (input: any) => {
        providerCalls++;
        assert.equal(input.amountTwd, 13000);
        return { type: "redirect", url: "https://example.invalid/fresh", amountTwd: 1 };
      } },
    });
    const res = response();
    await routes["post /cohorts/checkout"]({
      session: { userId: 42 }, ip: "127.0.0.1",
      body: { cohortId: 1, mode: "bundle", planCode: "fixture", gateway: "stripe", contractVersion: "v1.2", amountTwd: 1 },
    }, res);
    assert.equal(res.code, 200);
    assert.equal(res.body.amountTwd, 13000);
    assert.equal(res.body.registrationId, row.id);
    assert.equal(providerCalls, resumed ? 0 : 1);
    assert.equal(attached, resumed ? 0 : 1);
    if (resumed) assert.equal(res.body.resumed, true);
  }
});

test("standalone identity proof, server identity, source and five-gateway routing cannot be tampered", async () => {
  for (const gateway of ["stripe", "ecpay", "newebpay", "airwallex", "pay4u"]) {
    for (const kind of ["wrong-password", "existing-password", "new-email", "session"]) {
      const h = harness();
      const reserved: any[] = [], inserted: any[] = [], routed: any[] = [];
      const existing = { id: 42, isActive: true, passwordHash: "original-hash" };
      const tx = {
        execute: async () => undefined,
        select: () => ({ from: () => ({ where: async () => kind === "new-email" ? [] : [existing] }) }),
        insert: () => ({ values: (value: any) => {
          inserted.push(value); return { returning: async () => [{ id: 99 }] };
        } }),
      };
      const core = {
        CohortCheckoutError: class extends Error { constructor(message: string, public status = 400) { super(message); } },
        reserveCohort: async (_tx: any, input: any) => {
          reserved.push(input);
          return { id: "registration-uuid", gateway: input.gateway, reference, amountTwd: 10000,
            expiresAt: new Date("2099-01-01"), name: "Verified", email: "verified@example.invalid", phone: "0900000000",
            snapshot: { courseTitle: "Physical", cohortName: "Cohort" }, checkoutData: {} };
        },
        attachCohortCheckout: async () => undefined,
      };
      const { routes } = h.load("routes/cohortCheckout.ts", {
        "@workspace/db": { db: { transaction: async (fn: any) => fn(tx),
          update: () => ({ set: () => ({ where: async () => undefined }) }) } },
        "@workspace/db/schema": { usersTable: { email: "email" }, cohortRegistrationsTable: { id: "id" } },
        "drizzle-orm": { eq: () => null, sql: () => null },
        "bcryptjs": { hash: async () => "new-hash", compare: async (password: string) => password === "original-password" },
        "./referral": { generateUniqueReferralCode: async () => "UNIQUE" },
        "../lib/cohortCommerce": core,
        "../lib/cohortGateways": { createCohortGatewayCheckout: async (input: any) => {
          routed.push(input); return { type: "redirect", url: "https://example.invalid/pay" };
        } },
      });
      const res = response();
      await routes["post /cohorts/checkout"]({
        session: kind === "session" ? { userId: 77 } : {}, ip: "127.0.0.1",
        body: { cohortId: 1, mode: "standalone", gateway, contractVersion: "v1.2",
          email: "Victim@Example.invalid", name: "Forged name", phone: "0900000000",
          password: kind === "wrong-password" ? "incorrect-password" : "original-password",
          userId: 123, isAlumni: true, amountTwd: 1, source: "forged-source",
          ...(gateway === "newebpay" ? { paymentMethod: "atm" } : {}) },
      }, res);
      if (kind === "wrong-password") {
        assert.equal(res.code, 401);
        assert.equal(reserved.length, 0);
        assert.equal(routed.length, 0);
      } else {
        assert.equal(res.code, 200);
        assert.equal(reserved[0].userId, kind === "session" ? 77 : kind === "new-email" ? 99 : 42);
        assert.equal(reserved[0].source, "physical-public");
        assert.equal(routed[0].gateway, gateway);
        assert.equal(routed[0].amountTwd, 10000);
        assert.equal(routed[0].email, "verified@example.invalid");
        if (gateway === "newebpay") assert.equal(routed[0].paymentMethod, "atm");
        if (kind === "new-email") {
          assert.equal(inserted[0].email, "victim@example.invalid");
          assert.equal(inserted[0].isActive, false);
        }
      }
    }
  }
});

test("cohort checkout rate limit runs before password and provider work", async () => {
  const h = harness();
  const { routes } = h.load("routes/cohortCheckout.ts", {
    "../lib/cohortCommerce": { CohortCheckoutError: class extends Error {
      constructor(message: string, public status = 400) { super(message); }
    } },
  });
  let res = response();
  for (let i = 0; i < 21; i++) {
    res = response();
    await routes["post /cohorts/checkout"]({ session: {}, ip: "127.0.0.1",
      body: { cohortId: 1, mode: "standalone", gateway: "stripe", email: "test@example.invalid" } }, res);
  }
  assert.equal(res.code, 429);
});

test("eligibility is session-only, uses raw enrollment rows, and ignores submitted email", async () => {
  const h = harness();
  let reads = 0;
  const enrollments = { userId: "enrollment-user", courseId: "enrollment-course" };
  const { routes } = h.load("routes/cohortCheckout.ts", {
    "@workspace/db": { db: { select: () => ({ from: (table: any) => {
      reads++;
      assert.equal(table, enrollments);
      return { innerJoin: () => ({ where: async (condition: any) => {
        assert.deepEqual(condition, ["enrollment-user", 77]);
        return [{ slug: "vibecoding" }, { slug: "vibecoding" }];
      } }) };
    } }) } },
    "@workspace/db/schema": { courseEnrollmentsTable: enrollments, coursesTable: { slug: "slug", id: "id" } },
    "drizzle-orm": { eq: (a: any, b: any) => [a, b] },
  });
  const request = (userId?: number) => ({ session: { userId }, query: { email: "victim@example.invalid" } });
  let res = { ...response(), setHeader() {} };
  await routes["get /cohorts/eligibility"](request(), res);
  assert.equal(res.code, 401);
  assert.equal(reads, 0);
  res = { ...response(), setHeader() {} };
  await routes["get /cohorts/eligibility"](request(77), res);
  assert.equal(res.code, 200);
  assert.equal(reads, 1);
  assert.deepEqual(Array.from(res.body.enrolledCourseSlugs), ["vibecoding"]);
});

test("Stripe authenticated callbacks forward exact snapshot values; replay and transient failure remain core-owned", async () => {
  const h = harness();
  const handle = h.load("webhookHandler.ts").exports.handleStripeWebhook;
  const event = { type: "checkout.session.completed", data: { object: {
    id: "cs_test", client_reference_id: reference, metadata: { type: "physical_cohort" },
    amount_total: 500000, currency: "twd", payment_status: "paid",
  } } };
  const request = (signature: string) => ({ headers: { "stripe-signature": signature }, body: Buffer.from(JSON.stringify(event)) });
  let res = response();
  await handle(request("invalid"), res);
  assert.equal(res.code, 400);
  assert.equal(h.calls.length, 0);
  for (let i = 0; i < 2; i++) {
    res = response(); await handle(request("valid"), res); assert.equal(res.code, 200);
  }
  assert.equal(h.calls.length, 2);
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls[0])), {
    gateway: "stripe", reference, amountTwd: 5000, currency: "twd", providerPaymentId: "cs_test", state: "paid",
  });
  assert.deepEqual(h.calls[0], h.calls[1]);
  event.data.object.payment_status = "unpaid";
  res = response(); await handle(request("valid"), res);
  assert.equal(h.calls.at(-1).state, "pending");
  h.state.fail = true;
  res = response(); await handle(request("valid"), res); assert.equal(res.code, 500);
  h.state.fail = false; h.state.persisted = false;
  res = response(); await handle(request("valid"), res); assert.equal(res.code, 500);
});

test("Airwallex real HMAC verification precedes cohort settlement; no unsigned fallback", async () => {
  const h = harness();
  const handle = h.load("airwallexWebhookHandler.ts").exports.handleAirwallexWebhook;
  const body = JSON.stringify({ name: "payment_intent.succeeded", data: { object: {
    id: "pi_test", merchant_order_id: reference, status: "SUCCEEDED", amount: 5000, currency: "TWD",
  } } });
  const signature = crypto.createHmac("sha256", env.AIRWALLEX_WEBHOOK_SECRET).update(`123${body}`).digest("hex");
  let res = response();
  await handle({ headers: { "x-timestamp": "123", "x-signature": "invalid" }, body: Buffer.from(body) }, res);
  assert.equal(res.code, 400); assert.equal(h.calls.length, 0);
  res = response();
  await handle({ headers: { "x-timestamp": "123", "x-signature": signature }, body: Buffer.from(body) }, res);
  assert.equal(res.code, 200); assert.equal(h.calls[0].state, "paid");
  assert.equal(h.calls[0].reference, reference); assert.equal(h.calls[0].providerPaymentId, "pi_test");
  h.state.fail = true; res = response();
  await handle({ headers: { "x-timestamp": "123", "x-signature": signature }, body: Buffer.from(body) }, res);
  assert.equal(res.code, 500);
});

test("Pay4U authenticates raw bytes and does not treat financing approval as payment", async () => {
  const h = harness();
  const handle = h.load("pay4uWebhookHandler.ts").exports.handlePay4uWebhook;
  for (const [status, expected] of [["4", "pending"], ["6", "paid"], ["8", "paid"], ["3", "failed"]]) {
    const body = JSON.stringify({ STORE_APPLY_NO: reference, STATUS: status, ORDER_AMOUNT: 5000 });
    const signature = crypto.createHash("sha256").update(encodeURIComponent(body).toUpperCase() + env.PAY4U_ACCESS_TOKEN).digest("hex");
    let res = response();
    await handle({ headers: { "hfc-signature": "invalid" }, body: Buffer.from(body) }, res);
    assert.equal(res.code, 400);
    res = response();
    await handle({ headers: { "hfc-signature": signature }, body: Buffer.from(body) }, res);
    assert.equal(res.code, 200); assert.equal(h.calls.at(-1).state, expected);
    assert.equal(h.calls.at(-1).amountTwd, 5000);
  }
  assert.equal(h.calls.length, 4);
});

test("Stripe and Airwallex reject contradictory signed references in either direction before settlement", async () => {
  for (const [merchantReference, metadataReference] of [
    [reference, "COHother"], ["COHother", reference],
    ["legacy-reference", reference], [reference, "legacy-reference"],
  ]) {
    const h = harness();
    const stripe = h.load("webhookHandler.ts").exports.handleStripeWebhook;
    const stripeBody = JSON.stringify({
      type: "checkout.session.completed", data: { object: {
        id: "cs_test", client_reference_id: merchantReference,
        metadata: { cohortReference: metadataReference },
        amount_total: 500000, currency: "twd", payment_status: "paid",
      } },
    });
    let res = response();
    await stripe({ headers: { "stripe-signature": "valid" }, body: Buffer.from(stripeBody) }, res);
    assert.equal(res.code, 500);
    assert.equal(h.calls.length, 0);
    const airwallex = h.load("airwallexWebhookHandler.ts").exports.handleAirwallexWebhook;
    const awBody = JSON.stringify({
      name: "payment_intent.succeeded", data: { object: {
        id: "pi_test", merchant_order_id: merchantReference,
        metadata: { cohortReference: metadataReference },
        status: "SUCCEEDED", amount: 5000, currency: "TWD",
      } },
    });
    const signature = crypto.createHmac("sha256", env.AIRWALLEX_WEBHOOK_SECRET).update(`123${awBody}`).digest("hex");
    res = response();
    await airwallex({ headers: { "x-timestamp": "123", "x-signature": signature }, body: Buffer.from(awBody) }, res);
    assert.equal(res.code, 500);
    assert.equal(h.calls.length, 0);
  }
});

test("ECPay signed amount tampering and simulated payment are rejected; browser return shows booking status", async () => {
  const h = harness();
  const module = h.load("routes/ecpay.ts");
  const sign = (body: Record<string, string>) => ({
    ...body, CheckMacValue: module.exports.buildCheckMacValue(body, env.ECPAY_HASH_KEY, env.ECPAY_HASH_IV),
  });
  const body = sign({ MerchantTradeNo: reference, MerchantID: "123", TradeAmt: "5000", RtnCode: "1", TradeNo: "ec_actual" });
  let res = response();
  await module.routes["post /ecpay/installment-notify"]({ body: { ...body, TradeAmt: "1" } }, res);
  assert.equal(res.code, 400); assert.equal(h.calls.length, 0);
  res = response();
  await module.routes["post /ecpay/installment-notify"]({ body }, res);
  assert.equal(res.code, 200); assert.equal(h.calls[0].providerPaymentId, "ec_actual");
  res = response();
  await module.routes["post /ecpay/installment-return"]({ body }, res);
  assert.equal(res.body, "/physical-class/status?registrationId=registration-uuid");
  assert.doesNotMatch(res.body, /success|token/);
  const { CheckMacValue: _mac, ...unsigned } = body;
  res = response();
  await module.routes["post /ecpay/installment-notify"]({ body: sign({ ...unsigned, SimulatePaid: "1" }) }, res);
  assert.equal(res.code, 500);
  h.state.fail = true; res = response();
  await module.routes["post /ecpay/installment-notify"]({ body }, res);
  assert.equal(res.code, 500);
});

test("NewebPay authenticates encrypted payload; ATM/CVS issuance stays pending; unknown cohort refs cannot reach legacy grants", async () => {
  const h = harness();
  const module = h.load("routes/newebpay.ts");
  const sign = (result: any) => {
    const encrypted = module.exports.aesEncrypt(JSON.stringify({ Status: "SUCCESS", Result: result }), env.NEWEBPAY_HASH_KEY, env.NEWEBPAY_HASH_IV);
    return { TradeInfo: encrypted, TradeSha: module.exports.buildTradeSha(encrypted, env.NEWEBPAY_HASH_KEY, env.NEWEBPAY_HASH_IV) };
  };
  for (const type of ["VACC", "CVS", "CREDIT", "LINEPAY", "APPLEPAY", "GOOGLEPAY"]) {
    for (const paid of [false, true]) {
      const body = sign({ MerchantID: "123", MerchantOrderNo: reference, TradeNo: "np_actual", Amt: 5000,
        PaymentType: type, ...(paid ? { PayTime: "2026-08-01 12:00:00" } : {}) });
      let res = response();
      await module.routes["post /newebpay/notify"]({ body: { ...body, TradeSha: "invalid" } }, res);
      assert.equal(res.code, 400);
      res = response();
      await module.routes["post /newebpay/notify"]({ body }, res);
      assert.equal(res.code, 200); assert.equal(h.calls.at(-1).state, paid ? "paid" : "pending");
      assert.equal(h.calls.at(-1).providerPaymentId, "np_actual");
    }
  }
  const body = sign({ MerchantID: "123", MerchantOrderNo: reference, Amt: 5000 });
  const before = h.calls.length;
  let res = response();
  await module.routes["post /newebpay/customer"]({ body }, res);
  assert.equal(res.body, "/physical-class/status?registrationId=registration-uuid");
  assert.doesNotMatch(res.body, /token/);
  assert.equal(h.calls.length, before);
  h.state.persisted = false; res = response();
  await module.routes["post /newebpay/notify"]({ body }, res);
  assert.equal(res.code, 500); assert.equal(h.calls.length, before);
});

test("five gateway checkout adapters reuse persisted refs, numeric TWD and safe return URLs without live requests", async () => {
  const h = harness();
  const ec = h.load("routes/ecpay.ts").exports;
  const np = h.load("routes/newebpay.ts").exports;
  const module = h.load("lib/cohortGateways.ts", {
    "../routes/ecpay": ec, "../routes/newebpay": np,
    "../routes/pay4u": { pay4uRequest: async (...params: any[]) => {
      h.providerCalls.push(params);
      return { STATUS_CODE: 0, APPLY_URL: "https://example.invalid/pay4u" };
    } },
  });
  const input = {
    registrationId: "registration-uuid", reference, amountTwd: 5000, title: "Physical cohort",
    name: "Test", email: "test@example.invalid", phone: "0900000000",
    expiresAt: new Date(Date.now() + 23 * 3600000), returnUrl: "https://example.invalid/physical-class/status?registrationId=registration-uuid",
  };
  for (const gateway of ["stripe", "ecpay", "newebpay", "airwallex", "pay4u"]) {
    const result = await module.exports.createCohortGatewayCheckout({ ...input, gateway });
    assert.ok(["redirect", "form"].includes(result.type));
    if (result.type === "form") {
      assert.equal(result.providerId, undefined, "merchant reference must not pre-bind actual provider trade ID");
      assert.ok(Object.values(result.fields).every(v => typeof v === "string"));
    }
  }
  const stripeRequest = h.providerCalls[0];
  assert.equal(stripeRequest.client_reference_id, reference);
  assert.equal(stripeRequest.metadata.registrationId, "registration-uuid");
  assert.equal(stripeRequest.line_items[0].price_data.unit_amount, 500000);
  assert.ok(stripeRequest.expires_at * 1000 <= input.expiresAt.getTime());
  assert.equal(stripeRequest.success_url, input.returnUrl);
  for (const method of ["credit", "linepay", "applepay", "googlepay", "webatm", "taiwanpay", "atm", "cvs"]) {
    const result = await module.exports.createCohortGatewayCheckout({
      ...input, gateway: "newebpay", paymentMethod: method, expiresAt: new Date(Date.now() + 72 * 3600000),
    });
    const decipher = crypto.createDecipheriv("aes-256-cbc", env.NEWEBPAY_HASH_KEY, env.NEWEBPAY_HASH_IV);
    const plain = Buffer.concat([decipher.update(Buffer.from(result.fields.TradeInfo, "hex")), decipher.final()]).toString();
    const params = new URLSearchParams(plain);
    assert.equal(params.get(method === "atm" ? "VACC" : method.toUpperCase()), "1");
    assert.equal(params.get("MerchantOrderNo"), reference);
    assert.equal(params.has("ExpireDate"), ["atm", "cvs"].includes(method));
  }
  // The generic checkout button must not opt the merchant into unconfigured wallets.
  for (const method of [undefined, "card", "credit_or_atm"]) {
    const result = await module.exports.createCohortGatewayCheckout({
      ...input, gateway: "newebpay", paymentMethod: method, expiresAt: new Date(Date.now() + 72 * 3600000),
    });
    const decipher = crypto.createDecipheriv("aes-256-cbc", env.NEWEBPAY_HASH_KEY, env.NEWEBPAY_HASH_IV);
    const plain = Buffer.concat([decipher.update(Buffer.from(result.fields.TradeInfo, "hex")), decipher.final()]).toString();
    const params = new URLSearchParams(plain);
    assert.equal(params.get("CREDIT"), "1");
    assert.equal(params.get("VACC"), method !== "card" ? "1" : "0");
    assert.equal(params.has("ExpireDate"), method !== "card");
    for (const wallet of ["APPLEPAY", "GOOGLEPAY", "LINEPAY", "TAIWANPAY"]) {
      assert.equal(params.get(wallet), "0", `generic ${method ?? "default"} must not enable ${wallet}`);
    }
  }
  // Staff card packages hold for one hour: no stale offline date may be sent.
  for (const method of [undefined, "credit", "card", "linepay", "applepay", "googlepay"]) {
    const result = await module.exports.createCohortGatewayCheckout({
      ...input, gateway: "newebpay", paymentMethod: method, expiresAt: new Date(Date.now() + 3600000),
    });
    const decipher = crypto.createDecipheriv("aes-256-cbc", env.NEWEBPAY_HASH_KEY, env.NEWEBPAY_HASH_IV);
    const params = new URLSearchParams(Buffer.concat([decipher.update(Buffer.from(result.fields.TradeInfo,"hex")),decipher.final()]).toString());
    assert.equal(params.has("ExpireDate"),false,`card method ${method} must omit offline expiry`);
    assert.equal(params.get("TradeLimit"),"900");
    assert.equal(params.get("Amt"),String(input.amountTwd));
  }
  await assert.rejects(module.exports.createCohortGatewayCheckout({ ...input, gateway: "stripe", amountTwd: 5001 }), /does not match/);
  await assert.rejects(module.exports.createCohortGatewayCheckout({ ...input, gateway: "stripe", registrationId: "another-id" }), /does not match/);
  h.state.persisted = false;
  const count = h.providerCalls.length;
  await assert.rejects(module.exports.createCohortGatewayCheckout({ ...input, gateway: "stripe" }), /persisted/);
  assert.equal(h.providerCalls.length, count);
});
test("local query: ECPay releases unpaid and unknown orders, rejects wrong MAC/amount",async()=>{
  const {readEcpay}=await import("./localTradeQuery");
  const ec=harness().load("routes/ecpay.ts").exports;
  const t={reference,amountTwd:5000,gateway:"ecpay",createdAt:new Date(),expiresAt:new Date()};
  const sign=(data:Record<string,string>)=>ec.buildCheckMacValue(data,"test-key","test-iv");
  function check(TradeStatus:string,TradeAmt="5000",bad=false){
    const data={MerchantID:"123",MerchantTradeNo:reference,TradeStatus,TradeAmt};
    return readEcpay(t,"123",new URLSearchParams({...data,CheckMacValue:bad?"bad":sign(data)}).toString(),sign).state;
  }
  assert.equal(check("0"),"closed"); assert.equal(check("1"),"paid");
  assert.equal(check("0","1"),"unknown"); assert.equal(check("0","5000",true),"unknown");
  assert.equal(check("10200047","0"),"missing"); assert.equal(check("10200047","0",true),"unknown");
  assert.equal(check("10200999"),"unknown");
  assert.equal(check("10200095"),"closed"); assert.equal(check("10200095","1"),"unknown");
  assert.equal(check("10200095","5000",true),"unknown");
});

test("NewebPay NPA-B02: only matching verified records; ATM issuance is not payment",async()=>{
  const {readNewebpay}=await import("./localTradeQuery");
  const t={reference,amountTwd:5000,gateway:"newebpay",createdAt:new Date(),expiresAt:new Date("2099-12-31")};
  const cfg={hashIv:"iv",hashKey:"key",merchantId:"123"};
  const CheckCode=crypto.createHash("sha256").update(`HashIV=iv&Amt=5000&MerchantID=123&MerchantOrderNo=${reference}&TradeNo=456&HashKey=key`).digest("hex").toUpperCase();
  const check=(params:Record<string,unknown>)=>readNewebpay(t,cfg,{Status:"SUCCESS",Result:{MerchantID:"123",MerchantOrderNo:reference,TradeNo:"456",Amt:5000,CheckCode,...params}});
  assert.equal(check({TradeStatus:"1"}).state,"paid");
  for(const TradeStatus of ["2","3"]) assert.equal(check({TradeStatus}).state,"closed");
  // Unpaid: a card page that was opened and left is released, an unrecognised type is not.
  for(const PaymentType of [undefined,"","CREDIT","LINEPAY"]) assert.equal(check({TradeStatus:"0",PaymentType,PayTime:"0000-00-00 00:00:00"}).state,"closed");
  assert.equal(check({TradeStatus:"0",PaymentType:"CVS"}).state,"unknown");
  for(const fields of [{TradeStatus:"0",Amt:1},{TradeStatus:"0",PayTime:"2026-01-01 10:00:00"},{TradeStatus:"6"},{TradeStatus:"2",OrderStatus:9},{TradeStatus:"3",CheckCode:"invalid"},{TradeStatus:2,Amt:1},{TradeStatus:2,PayTime:"2026-01-01"}]) assert.equal(check(fields).state,"unknown");
  const atm={TradeStatus:0,PaymentType:"VACC",PayInfo:"(031)1234567890",ExpireDate:"2099-01-01 23:59:59"};
  assert.equal(check(atm).state,"atm"); assert.equal(check({...atm,ExpireDate:"2000-01-01 23:59:59"}).state,"closed");
  assert.equal(check({...atm,PayInfo:""}).state,"unknown");
  assert.equal(readNewebpay(t,cfg,{Status:"TRA10021",Result:[]}).state,"missing");
  assert.equal(readNewebpay(t,cfg,{Status:"TRA10071"}).state,"unknown");
});

test("an order the gateway does not know is released only after its payment page is dead",async()=>{
  const {settleMissing,queryLocalTrade}=await import("./localTradeQuery");
  const now=Date.now(), at=(gateway:string,minutes:number)=>({reference,amountTwd:5000,gateway,createdAt:new Date(now-minutes*60_000),expiresAt:new Date(now+3600_000)});
  assert.equal(settleMissing(at("newebpay",5),{state:"missing"},now).state,"wait");
  assert.equal(settleMissing(at("newebpay",17),{state:"missing"},now).state,"closed");
  assert.equal(settleMissing(at("ecpay",11),{state:"missing"},now).state,"closed");
  assert.equal(settleMissing(at("newebpay",60),{state:"unknown"},now).state,"unknown");
  // Under ten minutes ECPay is not asked at all (a network call here would come back as "unknown").
  assert.equal((await queryLocalTrade(at("ecpay",3))).state,"wait");
});
