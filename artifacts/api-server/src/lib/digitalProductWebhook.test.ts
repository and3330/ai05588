import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

/**
 * Runs the real Airwallex webhook handler in an isolated VM (same approach as
 * cohortGateways.test.ts): no database, no provider, no network.
 *
 * It proves the one branch added for digital products:
 *  - a payment marked `kind: digital_product` goes to the digital flow and nowhere else;
 *  - every other payment (course, credits, consultation, add-on, class seat) still goes
 *    down its original path and never reaches the digital flow.
 */
const SECRET = "test-only";

function harness() {
  const digital: any[] = [];
  const legacy: string[] = [];
  const cohort: any[] = [];
  let digitalFails = false;
  const exports: Record<string, any> = {};
  const source = fs.readFileSync(new URL("../airwallexWebhookHandler.ts", import.meta.url), "utf8");
  const result = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    reportDiagnostics: true,
  });
  assert.equal(result.diagnostics?.filter(d => d.category === ts.DiagnosticCategory.Error).length, 0);
  vm.runInNewContext(result.outputText, {
    exports,
    require: (id: string) => {
      if (id === "crypto" || id === "node:crypto") return crypto;
      if (id.includes("digitalProductGateway")) return {
        handleDigitalProductAirwallexEvent: async (event: any) => {
          if (digitalFails) throw new Error("provider has not confirmed yet");
          digital.push(event);
        },
      };
      if (id.includes("cohortCommerce")) return {
        getCohortIntentByReference: async (_gateway: string, reference: string) => {
          legacy.push("cohort-lookup");
          return reference === "COH123" ? { id: "registration", reference } : null;
        },
        finalizeCohortPayment: async (input: any) => { cohort.push(input); return true; },
      };
      // First thing the course purchase path does. Stop there: reaching it is the proof.
      if (id.includes("courseAccess")) return {
        planHasScopedAccessLevels: async () => { legacy.push("course-purchase"); throw new Error("stop: legacy course path reached"); },
      };
      if (id === "@workspace/db") return {
        db: new Proxy({}, { get: () => () => { legacy.push("legacy-db"); throw new Error("stop: legacy database path reached"); } }),
      };
      return {};
    },
    process: { env: { AIRWALLEX_WEBHOOK_SECRET: SECRET, NODE_ENV: "production" } }, Buffer, Date, URLSearchParams,
    console: { log() {}, warn() {}, error() {} },
    setTimeout: () => 0, setInterval: () => 0,
    fetch: () => { throw new Error("Network access prohibited in this test"); },
  }, { filename: "airwallexWebhookHandler.ts" });

  async function send(event: unknown, options: { signature?: string } = {}) {
    const body = JSON.stringify(event);
    const signature = options.signature ?? crypto.createHmac("sha256", SECRET).update(`123${body}`).digest("hex");
    const res = {
      code: 200, body: null as any,
      status(code: number) { this.code = code; return this; },
      json(payload: any) { this.body = payload; return this; },
    };
    await exports.handleAirwallexWebhook({ headers: { "x-timestamp": "123", "x-signature": signature }, body: Buffer.from(body) }, res);
    return res;
  }
  return { digital, legacy, cohort, send, failDigital: (value: boolean) => { digitalFails = value; } };
}

const succeeded = (object: Record<string, unknown>) => ({
  name: "payment_intent.succeeded",
  data: { object: { id: "int_fixture", status: "SUCCEEDED", amount: 29, currency: "USD", ...object } },
});

test("a digital product payment is handed to the digital flow only, after the signature check", async () => {
  const h = harness();
  const event = succeeded({ merchant_order_id: "DGP-AAAAAAAAAAAAAAAAAAAAAAAA", metadata: { kind: "digital_product", type: "digital_product", orderNo: "DGP-AAAAAAAAAAAAAAAAAAAAAAAA" } });

  const forged = await h.send(event, { signature: "forged" });
  assert.equal(forged.code, 400);
  assert.equal(h.digital.length, 0, "an unsigned event never reaches the digital flow");

  const res = await h.send(event);
  assert.equal(res.code, 200);
  assert.equal(h.digital.length, 1);
  assert.equal(h.digital[0].data.object.id, "int_fixture");
  assert.deepEqual(h.legacy, [], "no course, credit or class-seat code ran");
  assert.equal(h.cohort.length, 0);

  // A re-sent webhook is simply handed over again; the digital flow itself is idempotent.
  await h.send(event);
  assert.equal(h.digital.length, 2);
  assert.deepEqual(h.legacy, []);

  // When the digital flow cannot confirm yet, answer 500 so the provider sends it again.
  h.failDigital(true);
  assert.equal((await h.send(event)).code, 500);
  assert.deepEqual(h.legacy, []);
});

test("regression: a course purchase still takes its original path and never touches the digital flow", async () => {
  const h = harness();
  const res = await h.send(succeeded({
    amount: 25800, currency: "TWD", merchant_order_id: "LANDING-1-ABC",
    metadata: { type: "landing_purchase", customerEmail: "buyer@example.invalid", customerName: "買家", plan: "direct", preOrderId: "1" },
  }));
  assert.equal(h.digital.length, 0);
  assert.deepEqual(h.legacy, ["cohort-lookup", "course-purchase"], "same order of steps as before: class-seat lookup, then course fulfilment");
  assert.equal(res.code, 500, "the stub stopped the legacy path on purpose");
});

test("regression: credits, consultation, add-on and class-seat payments are not captured either", async () => {
  for (const type of ["credit_topup", "consultation", "cross_course_upsell"]) {
    const h = harness();
    await h.send(succeeded({ amount: 100, currency: "TWD", merchant_order_id: "ORD-1", metadata: { type, userId: "1", credits: "100", orderId: "1", bookingId: "1", courseSlug: "ai-video" } }));
    assert.equal(h.digital.length, 0, type);
    assert.equal(h.legacy[0], "cohort-lookup", type);
    assert.ok(h.legacy.length >= 2, `${type} reached its own handler`);
  }
  const h = harness();
  const res = await h.send(succeeded({ amount: 5000, currency: "TWD", merchant_order_id: "COH123" }));
  assert.equal(res.code, 200);
  assert.equal(h.cohort.length, 1);
  assert.equal(h.cohort[0].state, "paid");
  assert.equal(h.digital.length, 0);
});

test("regression: only the exact marker counts; look-alikes stay on the original path", async () => {
  for (const metadata of [
    { type: "digital_product" },                 // `type` alone is not the marker
    { kind: "Digital_Product" },
    { kind: "digital_product_x" },
    { type: "landing_purchase", kind: "" },
    {},
  ]) {
    const h = harness();
    await h.send(succeeded({ merchant_order_id: "ORD-2", metadata }));
    assert.equal(h.digital.length, 0, JSON.stringify(metadata));
    assert.equal(h.legacy[0], "cohort-lookup", JSON.stringify(metadata));
  }
  const h = harness();
  await h.send(succeeded({ merchant_order_id: "ORD-3" })); // no metadata at all
  assert.equal(h.digital.length, 0);
});
