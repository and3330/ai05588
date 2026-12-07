import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

function fixture(mode: string, fail = false) {
  const messages: any[] = [];
  let fetches = 0;
  const exports: any = {};
  const compiled = ts.transpileModule(
    fs.readFileSync(new URL("./slack.ts", import.meta.url), "utf8"),
    { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } },
  ).outputText;
  vm.runInNewContext(compiled, {
    exports, Date, AbortSignal,
    process: { env: { NODE_ENV: mode, REPLIT_CONNECTORS_HOSTNAME: "example.invalid", REPL_IDENTITY: "fixture-only" } },
    fetch: async () => {
      fetches++;
      return { json: async () => ({ items: [{ settings: { access_token: "fixture-only" } }] }) };
    },
    require: (id: string) => {
      assert.equal(id, "@slack/web-api");
      return { WebClient: class {
        chat = { postMessage: async (message: any) => {
          if (fail) throw new Error("mock Slack failure");
          messages.push(message);
          return { ok: true };
        } };
      } };
    },
  });
  return { send: exports.notifyDigitalPurchase, messages, fetches: () => fetches };
}

const notice = {
  id: 1, orderNo: "DIG-TEST", productName: "AI Agent 員工包｜初階版", lang: "zh",
  buyerName: "<!channel>", buyerEmail: "buyer@example.invalid", gateway: "ecpay",
  currency: "TWD", priceTwd: 890, priceUsdCents: 2900,
};

test("digital Slack: development and test modes never contact Slack", async () => {
  for (const mode of ["development", "test", ""]) {
    const f = fixture(mode);
    await f.send(notice);
    assert.equal(f.fetches(), 0);
    assert.equal(f.messages.length, 0);
  }
});

test("digital Slack: mock production formats TWD/USD, product, language and order safely", async () => {
  const f = fixture("production");
  await f.send(notice);
  await f.send({ ...notice, currency: "USD", priceUsdCents: 6900, lang: "en", gateway: "stripe" });
  assert.equal(f.messages.length, 2);
  const twd = f.messages[0], usd = f.messages[1];
  assert.match(JSON.stringify(twd), /NT\$ 890/);
  assert.match(JSON.stringify(usd), /USD 69\.00/);
  assert.match(JSON.stringify(twd), /AI Agent 員工包｜初階版/);
  assert.match(JSON.stringify(twd), /DIG-TEST/);
  assert.match(JSON.stringify(usd), /英文版/);
  assert.ok(twd.blocks[1].fields.every((field: any) => field.type === "plain_text"));
  assert.equal(twd.channel, usd.channel);
});

test("digital Slack: provider failure propagates to settlement's safe handler", async () => {
  const f = fixture("production", true);
  await assert.rejects(() => f.send(notice), /mock Slack failure/);
  assert.equal(f.messages.length, 0);
});
