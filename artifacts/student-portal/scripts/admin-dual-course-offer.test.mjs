// Isolated tests of the real admin handlers; fetch is always mocked.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const source = readFileSync(new URL("../src/pages/admin/admin-products.tsx", import.meta.url), "utf8");
const ast = ts.createSourceFile("admin-products.tsx", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const component = ast.statements.find((node) => ts.isFunctionDeclaration(node) && node.name?.text === "AdminProducts");
const handlerNames = ["loadDualCourseOffer", "saveDualCourseOffer"];
const handlers = component.body.statements.filter((node) => ts.isFunctionDeclaration(node) && handlerNames.includes(node.name?.text));
const parser = ast.statements.find((node) => ts.isFunctionDeclaration(node) && node.name?.text === "parseDualCourseOffer");
assert.equal(handlers.length, handlerNames.length);
assert.ok(parser);
const handlerJs = ts.transpileModule([parser, ...handlers].map((node) => node.getText(ast)).join("\n"), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None },
}).outputText;

function harness(initial = { enabled: false, discountTwd: 347 }) {
  let stored = structuredClone(initial);
  const calls = [];
  const context = {
    Error,
    dualCourseOffer: null, dualCourseEnabled: false, dualCourseDiscount: "",
    dualCourseLoading: true, dualCourseSaving: false, dualCourseError: "", dualCourseSaved: false,
    async fetch(path, options = {}) {
      assert.equal(path, "/api/admin/dual-course-offer", "only the offer endpoint is allowed");
      assert.equal(options.credentials, "include");
      calls.push({ path, method: options.method || "GET", body: options.body ? JSON.parse(options.body) : undefined });
      if (options.method === "PUT") {
        assert.equal(options.headers["Content-Type"], "application/json");
        stored = JSON.parse(options.body);
      }
      return { ok: true, status: 200, async json() { return structuredClone(stored); } };
    },
  };
  for (const name of ["DualCourseOffer", "DualCourseEnabled", "DualCourseDiscount", "DualCourseLoading", "DualCourseSaving", "DualCourseError", "DualCourseSaved"]) {
    const key = name[0].toLowerCase() + name.slice(1);
    context[`set${name}`] = (value) => { context[key] = value; };
  }
  vm.createContext(context);
  vm.runInContext(handlerJs, context);
  return { context, calls };
}

test("load uses persisted settings, with no invented discount or product writes", async () => {
  const { context, calls } = harness({ enabled: true, discountTwd: 913 });
  assert.equal(context.dualCourseOffer, null);
  assert.equal(context.dualCourseDiscount, "");
  await context.loadDualCourseOffer();
  assert.equal(context.dualCourseEnabled, true);
  assert.equal(context.dualCourseDiscount, "913");
  assert.equal(context.dualCourseLoading, false);
  assert.equal(context.dualCourseError, "");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].method, "GET");
});

for (const enabled of [true, false]) {
  for (const discountTwd of [0, 567]) {
    test(`save/reload preserves enabled=${enabled}, integer TWD=${discountTwd} without unit conversion`, async () => {
      const { context, calls } = harness();
      await context.loadDualCourseOffer();
      context.dualCourseEnabled = enabled;
      context.dualCourseDiscount = String(discountTwd);
      await context.saveDualCourseOffer();
      assert.deepEqual(calls[1].body, { enabled, discountTwd });
      assert.equal(context.dualCourseSaved, true);
      assert.equal(context.dualCourseSaving, false);
      context.dualCourseEnabled = !enabled;
      context.dualCourseDiscount = "999";
      await context.loadDualCourseOffer();
      assert.equal(context.dualCourseEnabled, enabled);
      assert.equal(context.dualCourseDiscount, String(discountTwd));
      assert.deepEqual(calls.map((call) => call.method), ["GET", "PUT", "GET"]);
    });
  }
}

for (const value of ["", " ", "-1", "0.5", "abc", "Infinity", "NaN", "9007199254740992"]) {
  test(`invalid discount ${JSON.stringify(value)} cannot make a save request`, async () => {
    const { context, calls } = harness();
    await context.loadDualCourseOffer();
    context.dualCourseDiscount = value;
    await context.saveDualCourseOffer();
    assert.equal(calls.length, 1);
    assert.match(context.dualCourseError, /0 以上的 TWD 整數/);
    assert.equal(context.dualCourseSaved, false);
    assert.equal(context.dualCourseSaving, false);
  });
}

test("unloaded/loading/saving guards prevent writes", async () => {
  const { context, calls } = harness();
  await context.saveDualCourseOffer();
  assert.equal(calls.length, 0);
  await context.loadDualCourseOffer();
  for (const key of ["dualCourseLoading", "dualCourseSaving"]) {
    context[key] = true;
    await context.saveDualCourseOffer();
    context[key] = false;
  }
  assert.equal(calls.length, 1);
});

for (const invalid of [null, {}, { enabled: "true", discountTwd: 1 }, { enabled: true, discountTwd: "2" }, { enabled: true, discountTwd: -1 }, { enabled: true, discountTwd: 1.5 }]) {
  test(`invalid GET payload ${JSON.stringify(invalid)} surfaces an error, not fallback settings`, async () => {
    const { context } = harness(invalid);
    await context.loadDualCourseOffer();
    assert.equal(context.dualCourseOffer, null);
    assert.equal(context.dualCourseLoading, false);
    assert.match(context.dualCourseError, /格式不正確/);
  });
}

test("load error blocks saving and retry fetches actual settings", async () => {
  const { context, calls } = harness();
  const successfulFetch = context.fetch;
  context.fetch = async () => ({ ok: false, status: 503, async json() { return { message: "Fixture load failure" }; } });
  await context.loadDualCourseOffer();
  assert.equal(context.dualCourseError, "Fixture load failure");
  assert.equal(context.dualCourseOffer, null);
  await context.saveDualCourseOffer();
  assert.equal(calls.length, 0);
  context.fetch = successfulFetch;
  await context.loadDualCourseOffer();
  assert.equal(context.dualCourseDiscount, "347");
  assert.equal(context.dualCourseError, "");
});

test("save failure retains unsaved draft, shows API error, and never reports success", async () => {
  const { context } = harness();
  await context.loadDualCourseOffer();
  context.dualCourseDiscount = "621";
  context.fetch = async () => ({ ok: false, status: 400, async json() { return { message: "Fixture save failure" }; } });
  await context.saveDualCourseOffer();
  assert.equal(context.dualCourseError, "Fixture save failure");
  assert.equal(context.dualCourseDiscount, "621");
  assert.equal(context.dualCourseOffer.discountTwd, 347);
  assert.equal(context.dualCourseSaving, false);
  assert.equal(context.dualCourseSaved, false);
});

test("explicit loading/saving state remains until mocked requests resolve", async () => {
  const { context } = harness();
  let resolve;
  const successfulFetch = context.fetch;
  context.fetch = (...args) => new Promise((done) => { resolve = () => done(successfulFetch(...args)); });
  const loading = context.loadDualCourseOffer();
  assert.equal(context.dualCourseLoading, true);
  assert.equal(context.dualCourseOffer, null);
  resolve();
  await loading;
  const saving = context.saveDualCourseOffer();
  assert.equal(context.dualCourseSaving, true);
  assert.equal(context.dualCourseSaved, false);
  resolve();
  await saving;
  assert.equal(context.dualCourseSaving, false);
  assert.equal(context.dualCourseSaved, true);
});

test("network, non-JSON and malformed successful responses all surface errors", async () => {
  for (const fetch of [
    async () => { throw new Error("Fixture network failure"); },
    async () => ({ ok: false, status: 500, async json() { throw new Error("Invalid JSON"); } }),
    async () => ({ ok: true, status: 200, async json() { return {}; } }),
  ]) {
    const { context } = harness();
    await context.loadDualCourseOffer();
    context.fetch = fetch;
    await context.saveDualCourseOffer();
    assert.ok(context.dualCourseError);
    assert.equal(context.dualCourseSaved, false);
    assert.equal(context.dualCourseSaving, false);
    await context.loadDualCourseOffer();
    assert.ok(context.dualCourseError);
    assert.equal(context.dualCourseOffer, null);
    assert.equal(context.dualCourseLoading, false);
  }
});