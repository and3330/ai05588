import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

/**
 * Runs the real Stripe webhook handler in an isolated VM (same approach as
 * digitalProductWebhook.test.ts for Airwallex): no database, no Stripe, no network.
 *
 * It proves the one branch added for digital products:
 *  - a session marked `kind: digital_product` goes to the digital flow and nowhere else,
 *    and only after the signature check;
 *  - every other Stripe payment (course, service order, upgrade, consultation, add-on,
 *    credits, class seat) still goes down its original path and never reaches the digital flow.
 */
const SECRET = "test-only";
const GOOD_SIGNATURE = "signed-by-fixture";

function harness() {
  const digital: any[] = [];
  const legacy: string[] = [];
  const cohort: any[] = [];
  let digitalFails = false;
  const exports: Record<string, any> = {};
  const source = fs.readFileSync(new URL("../webhookHandler.ts", import.meta.url), "utf8");
  const result = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    reportDiagnostics: true,
  });
  assert.equal(result.diagnostics?.filter(d => d.category === ts.DiagnosticCategory.Error).length, 0);
  // Any table or query helper: harmless placeholders. Touching the database itself is recorded.
  const anything: any = new Proxy(function () {}, { get: () => anything, apply: () => anything });
  vm.runInNewContext(result.outputText, {
    exports,
    require: (id: string) => {
      if (id.includes("stripeClient")) return {
        getStripeClient: () => ({
          webhooks: {
            // Stand-in for Stripe's signature check: the body is only parsed when the signature is right.
            constructEvent: (body: Buffer, signature: string, secret: string) => {
              if (signature !== GOOD_SIGNATURE || secret !== SECRET) throw new Error("No signatures found matching the expected signature");
              return JSON.parse(body.toString());
            },
          },
          checkout: { sessions: new Proxy({}, { get: () => () => { legacy.push("legacy-stripe-read"); throw new Error("stop: legacy Stripe read reached"); } }) },
        }),
      };
      if (id.includes("digitalProductGateway")) return {
        handleDigitalProductStripeEvent: async (event: any) => {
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
      // First thing the landing course purchase does. Stop there: reaching it is the proof.
      if (id.includes("courseAccess")) return {
        planHasScopedAccessLevels: async () => { legacy.push("course-purchase"); throw new Error("stop: legacy course path reached"); },
      };
      if (id === "@workspace/db") return {
        db: new Proxy({}, { get: (_target, method) => () => { legacy.push(`legacy-db:${String(method)}`); throw new Error("stop: legacy database path reached"); } }),
      };
      if (id === "@workspace/db/schema" || id === "drizzle-orm") return anything;
      // Every other module of the course flows: reaching one is recorded and stops the run there.
      return new Proxy({}, {
        get: (_target, name) => typeof name === "string" && name !== "__esModule" && name !== "default"
          ? (..._args: unknown[]) => { legacy.push(`legacy:${id}:${name}`); throw new Error("stop: legacy course path reached"); }
          : undefined,
      });
    },
    process: { env: { STRIPE_WEBHOOK_SECRET: SECRET, NODE_ENV: "production" } }, Buffer, Date, URLSearchParams, JSON, Number, Math,
    console: { log() {}, warn() {}, error() {} },
    setTimeout: () => 0, setInterval: () => 0,
    fetch: () => { throw new Error("Network access prohibited in this test"); },
  }, { filename: "webhookHandler.ts" });

  async function send(event: unknown, options: { signature?: string | null } = {}) {
    const res = {
      code: 200, body: null as any,
      status(code: number) { this.code = code; return this; },
      json(payload: any) { this.body = payload; return this; },
    };
    const signature = options.signature === undefined ? GOOD_SIGNATURE : options.signature;
    await exports.handleStripeWebhook({
      headers: signature === null ? {} : { "stripe-signature": signature }, body: Buffer.from(JSON.stringify(event)),
    }, res);
    return res;
  }
  return { digital, legacy, cohort, send, failDigital: (value: boolean) => { digitalFails = value; } };
}

const completed = (session: Record<string, unknown>, type = "checkout.session.completed") => ({
  id: "evt_fixture", type,
  data: { object: { id: "cs_fixture", object: "checkout.session", payment_status: "paid", amount_total: 2900, currency: "usd", ...session } },
});
const digitalSession = { client_reference_id: "DGP-AAAAAAAAAAAAAAAAAAAAAAAA", metadata: { kind: "digital_product", type: "digital_product", orderNo: "DGP-AAAAAAAAAAAAAAAAAAAAAAAA" } };

test("a digital product session is handed to the digital flow only, after the signature check", async () => {
  const h = harness();
  const event = completed(digitalSession);

  assert.equal((await h.send(event, { signature: "forged" })).code, 400);
  assert.equal((await h.send(event, { signature: null })).code, 400);
  assert.equal(h.digital.length, 0, "an unsigned or badly signed event never reaches the digital flow");

  const res = await h.send(event);
  assert.equal(res.code, 200);
  assert.equal(h.digital.length, 1);
  assert.equal(h.digital[0].data.object.id, "cs_fixture");
  assert.deepEqual(h.legacy, [], "no course, credit, service or class-seat code ran");
  assert.equal(h.cohort.length, 0);

  // A re-sent webhook is simply handed over again; the digital flow itself is idempotent.
  await h.send(event);
  assert.equal(h.digital.length, 2);
  // An expired digital session is handed over too (and ignored there), not sent to the course expiry code.
  assert.equal((await h.send(completed(digitalSession, "checkout.session.expired"))).code, 200);
  assert.equal(h.digital.length, 3);
  assert.deepEqual(h.legacy, []);

  // When the digital flow cannot confirm yet, answer 500 so Stripe sends it again.
  h.failDigital(true);
  assert.equal((await h.send(event)).code, 500);
  assert.deepEqual(h.legacy, []);
});

test("regression: every existing kind of Stripe payment still takes its original path and never touches the digital flow", async () => {
  const kinds: Array<[string, Record<string, string>]> = [
    ["landing_purchase", { type: "landing_purchase", customerEmail: "buyer@example.invalid", customerName: "買家", plan: "seminar", amount: "25800" }],
    ["service_order", { type: "service_order", orderId: "1", userId: "1" }],
    ["tier_upgrade", { type: "tier_upgrade", userId: "1" }],
    ["consultation", { type: "consultation", userId: "1", bookingId: "1" }],
    ["cross_course_upsell", { type: "cross_course_upsell", userId: "1", courseSlug: "ai-video" }],
    ["credit top-up", { orderId: "1", credits: "100", userId: "1" }],
    ["portal course checkout", { userId: "1", productId: "prod_fixture" }],
  ];
  const reached: string[] = [];
  for (const [label, metadata] of kinds) {
    const h = harness();
    const res = await h.send(completed({ metadata, client_reference_id: null, amount_total: 2580000, currency: "twd" }));
    assert.equal(h.digital.length, 0, label);
    assert.ok(h.legacy.length >= 1, `${label} reached its own handler`);
    reached.push(`${label}: ${h.legacy[0]}`);
    // The stub stops each legacy path at its first step; some handlers report that as 500, some swallow it.
    assert.ok(res.code === 500 || res.code === 200, label);
  }
  assert.equal(reached[0], "landing_purchase: course-purchase");

  // A session carrying a reference still gets the class-seat lookup first, exactly as before.
  const withReference = harness();
  await withReference.send(completed({ metadata: { type: "landing_purchase", customerEmail: "buyer@example.invalid" }, client_reference_id: "ORD-1" }));
  assert.deepEqual(withReference.legacy, ["cohort-lookup", "course-purchase"]);
  assert.equal(withReference.digital.length, 0);
});

test("regression: class-seat payments and expired sessions are not captured either", async () => {
  const seat = harness();
  const res = await seat.send(completed({ client_reference_id: "COH123", metadata: { cohortReference: "COH123", type: "physical_cohort" }, amount_total: 500000, currency: "twd" }));
  assert.equal(res.code, 200);
  assert.equal(seat.cohort.length, 1);
  assert.equal(seat.cohort[0].state, "paid");
  assert.equal(seat.digital.length, 0);

  const expired = harness();
  await expired.send(completed({ metadata: { userId: "1" }, client_reference_id: null }, "checkout.session.expired"));
  assert.equal(expired.digital.length, 0);
  assert.ok(expired.legacy.length >= 1, "the course expiry handler ran");

  // Events that are not checkout sessions pass through to the same place as before.
  const other = harness();
  const passed = await other.send({ id: "evt_2", type: "payment_intent.succeeded", data: { object: { id: "pi_fixture", metadata: {} } } });
  assert.equal(passed.code, 200);
  assert.deepEqual([other.digital.length, other.legacy.length], [0, 0]);
});

test("regression: only the exact marker counts; look-alikes stay on the original path", async () => {
  for (const metadata of [
    { type: "digital_product" },                 // `type` alone is not the marker
    { kind: "Digital_Product" },
    { kind: "digital_product_x" },
    { type: "landing_purchase", kind: "" },
    {},
    null,
  ]) {
    const h = harness();
    await h.send(completed({ metadata, client_reference_id: null }));
    assert.equal(h.digital.length, 0, JSON.stringify(metadata));
    assert.ok(h.legacy.length >= 1, `${JSON.stringify(metadata)} went on to the original handlers`);
  }
  const h = harness();
  await h.send(completed({ client_reference_id: null })); // no metadata at all
  assert.equal(h.digital.length, 0);
  assert.ok(h.legacy.length >= 1);
});
