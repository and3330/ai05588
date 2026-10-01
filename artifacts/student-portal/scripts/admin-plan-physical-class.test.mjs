// Isolated tests of the editor's actual handlers; no server, DB or real-data writes.
// Run: node --test scripts/admin-plan-physical-class.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const source = readFileSync(new URL("../src/pages/admin/admin-products.tsx", import.meta.url), "utf8");
const ast = ts.createSourceFile("admin-products.tsx", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const component = ast.statements.find((node) => ts.isFunctionDeclaration(node) && node.name?.text === "AdminProducts");
const handlerNames = ["load", "openCreatePlan", "openEditPlan", "savePlan", "togglePlanActive"];
const handlers = component.body.statements
  .filter((node) => ts.isFunctionDeclaration(node) && handlerNames.includes(node.name?.text))
  .map((node) => node.getText(ast)).join("\n");
assert.equal(component.body.statements.filter((node) => ts.isFunctionDeclaration(node) && handlerNames.includes(node.name?.text)).length, handlerNames.length);
const handlerJs = ts.transpileModule(handlers, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None },
}).outputText;

function harness(apiProducts = []) {
  const calls = [];
  const notices = [];
  const context = {
    products: [], courses: [], canIncludePhysicalClass: true,
    planDialog: { open: false, mode: "create", productId: 0, data: {} },
    setLoading() {},
    setProducts(products) { context.products = products; },
    setPlanDialog(value) { context.planDialog = typeof value === "function" ? value(context.planDialog) : value; },
    toast(value) { notices.push(value); },
    async fetch(path, options = {}) {
      calls.push({ path, method: options.method || "GET", body: options.body ? JSON.parse(options.body) : undefined });
      const data = path === "/api/admin/products" ? apiProducts : { id: 101 };
      return { ok: true, async json() { return data; } };
    },
  };
  vm.createContext(context);
  vm.runInContext(handlerJs, context);
  return { context, calls, notices };
}

const plan = {
  id: 101, productId: 10, code: "test-plan", title: "Test Plan", price: 1000,
  features: [], grantsCourseCodes: [], sortOrder: 1, isActive: true, allowedServiceIds: [],
};
const planWrites = (calls) => calls.filter((call) => /\/plans(?:\/101)?$/.test(call.path) && ["POST", "PUT"].includes(call.method));

test("create defaults false; editing defaults missing flags false and preserves true", () => {
  const { context } = harness();
  context.openCreatePlan(10);
  assert.equal(context.planDialog.data.includesPhysicalClass, false);
  context.openEditPlan(plan);
  assert.equal(context.planDialog.data.includesPhysicalClass, false);
  context.openEditPlan({ ...plan, includesPhysicalClass: true });
  assert.equal(context.planDialog.data.includesPhysicalClass, true);
  context.openCreatePlan(10);
  assert.equal(context.planDialog.data.includesPhysicalClass, false, "new drafts must not inherit an edited plan's flag");
});

test("API load normalizes legacy plans without dropping existing true/false", async () => {
  const { context } = harness([{ id: 10, plans: [plan, { ...plan, id: 102, includesPhysicalClass: true }, { ...plan, id: 103, includesPhysicalClass: false }] }]);
  await context.load();
  assert.deepEqual(Array.from(context.products[0].plans, (item) => item.includesPhysicalClass), [false, true, false]);
});

for (const mode of ["create", "edit"]) {
  for (const includesPhysicalClass of [false, true]) {
    test(`${mode} explicitly sends includesPhysicalClass=${includesPhysicalClass}`, async () => {
      const { context, calls } = harness();
      context.planDialog = { open: true, mode, productId: 10, data: { ...plan, includesPhysicalClass } };
      await context.savePlan();
      const write = planWrites(calls)[0];
      assert.ok(write);
      assert.equal(write.method, mode === "create" ? "POST" : "PUT");
      assert.equal(write.path, mode === "create" ? "/api/admin/products/10/plans" : "/api/admin/plans/101");
      assert.equal(write.body.includesPhysicalClass, includesPhysicalClass);
    });
  }
}

test("editing a legacy plan explicitly sends false", async () => {
  const { context, calls } = harness();
  context.openEditPlan(plan);
  await context.savePlan();
  assert.equal(planWrites(calls)[0].body.includesPhysicalClass, false);
});

test("non-TWD included save is rejected before any network request, but false is allowed", async () => {
  const { context, calls, notices } = harness();
  context.canIncludePhysicalClass = false;
  context.openEditPlan({ ...plan, includesPhysicalClass: true });
  await context.savePlan();
  assert.equal(calls.length, 0);
  assert.match(notices[0].description, /TWD/);
  assert.match(context.planDialog.data.physicalClassError, /TWD/, "the refused save must show an inline error even without a global toaster");
  context.planDialog.data.includesPhysicalClass = false;
  await context.savePlan();
  assert.equal(planWrites(calls)[0].body.includesPhysicalClass, false);
});

test("activate/deactivate PUT preserves included flag and defaults legacy flag false", async () => {
  for (const includesPhysicalClass of [undefined, false, true]) {
    const { context, calls } = harness();
    await context.togglePlanActive({ ...plan, includesPhysicalClass });
    assert.equal(planWrites(calls)[0].body.includesPhysicalClass, includesPhysicalClass ?? false);
    assert.equal(planWrites(calls)[0].body.isActive, false);
  }
});