import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

test("course Slack uses the full purchased plan, correct minor units and nested cached credentials (no network)", async () => {
  const messages: any[] = [], tokens: string[] = [];
  let fetches = 0;
  const exports: any = {};
  const source = fs.readFileSync(new URL("./slack.ts", import.meta.url), "utf8");
  const compiled = ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
  } }).outputText;
  vm.runInNewContext(compiled, {
    exports, Date, AbortSignal,
    process: { env: { REPLIT_CONNECTORS_HOSTNAME: "example.invalid", REPL_IDENTITY: "fixture-only" } },
    console: { info() {}, log() {}, error() {} },
    fetch: async () => {
      fetches++;
      return { json: async () => ({ items: [{ settings: {
        expires_at: new Date(Date.now() + 3600_000).toISOString(),
        oauth: { credentials: { access_token: "fixture-only" } },
      } }] }) };
    },
    require: (id: string) => {
      assert.equal(id, "@slack/web-api");
      return { WebClient: class {
        constructor(token: string) { tokens.push(token); }
        chat = { postMessage: async (message: any) => { messages.push(message); return { ok: true }; } };
      } };
    },
  });
  const input = {
    customerName: "Test", customerEmail: "test@example.invalid", amount: 1880000, currency: "TWD",
    plan: "bundle", planTitle: "AI 創業家 + AI 超級主理人", orderNumber: "COH-TEST", gateway: "ecpay",
  };
  await exports.notifyCoursePurchase(input);
  await exports.notifyCoursePurchase(input);
  assert.equal(fetches, 1);
  assert.deepEqual(tokens, ["fixture-only", "fixture-only"]);
  assert.equal(messages.length, 2);
  const rendered = JSON.stringify(messages[0]);
  assert.ok(rendered.includes(input.planTitle));
  assert.ok(rendered.includes("COH-TEST"));
  assert.ok(rendered.includes("18,800"));
});
