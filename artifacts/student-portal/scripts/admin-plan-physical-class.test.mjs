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
      const method = options.method || "GET";
      const body = options.body ? JSON.parse(options.body) : undefined;
      calls.push({ path, method, body });
      let data = path === "/api/admin/products" ? apiProducts : { id: 101 };
      const create = path.match(/^\/api\/admin\/products\/(\d+)\/plans$/);
      const edit = path.match(/^\/api\/admin\/plans\/(\d+)$/);
      if (create && method === "POST") {
        const product = apiProducts.find((item) => item.id === Number(create[1]));
        if (product) {
          data = { ...plan, ...body, productId: product.id };
          product.plans.push(data);
        }
      } else if (edit && method === "PUT") {
        const target = apiProducts.flatMap((item) => item.plans).find((item) => item.id === Number(edit[1]));
        if (target) data = Object.assign(target, body);
      }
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

test("included defaults false and allowPhysicalAddon defaults true without losing explicit false", () => {
  const { context } = harness();
  context.openCreatePlan(10);
  assert.equal(context.planDialog.data.includesPhysicalClass, false);
  assert.equal(context.planDialog.data.allowPhysicalAddon, true);
  context.openEditPlan(plan);
  assert.equal(context.planDialog.data.includesPhysicalClass, false);
  assert.equal(context.planDialog.data.allowPhysicalAddon, true);
  context.openEditPlan({ ...plan, allowPhysicalAddon: false });
  assert.equal(context.planDialog.data.allowPhysicalAddon, false);
  context.openEditPlan({ ...plan, includesPhysicalClass: true });
  assert.equal(context.planDialog.data.includesPhysicalClass, true);
  assert.equal(context.planDialog.data.allowPhysicalAddon, true);
  context.openCreatePlan(10);
  assert.equal(context.planDialog.data.includesPhysicalClass, false, "new drafts must not inherit an edited plan's flag");
  assert.equal(context.planDialog.data.allowPhysicalAddon, true, "new drafts must not inherit a disabled add-on");
});

test("API load normalizes legacy plans without dropping existing true/false", async () => {
  const { context } = harness([{ id: 10, plans: [plan, { ...plan, id: 102, includesPhysicalClass: true, allowPhysicalAddon: false }, { ...plan, id: 103, includesPhysicalClass: false, allowPhysicalAddon: true }] }]);
  await context.load();
  assert.deepEqual(Array.from(context.products[0].plans, (item) => item.includesPhysicalClass), [false, true, false]);
  assert.deepEqual(Array.from(context.products[0].plans, (item) => item.allowPhysicalAddon), [true, false, true]);
});

for (const mode of ["create", "edit"]) {
  for (const includesPhysicalClass of [false, true]) {
    for (const allowPhysicalAddon of [false, true]) {
      test(`${mode} explicitly sends included=${includesPhysicalClass}, allowPhysicalAddon=${allowPhysicalAddon}`, async () => {
        const { context, calls } = harness();
        context.planDialog = { open: true, mode, productId: 10, data: { ...plan, includesPhysicalClass, allowPhysicalAddon } };
        await context.savePlan();
        const write = planWrites(calls)[0];
        assert.ok(write);
        assert.equal(write.method, mode === "create" ? "POST" : "PUT");
        assert.equal(write.path, mode === "create" ? "/api/admin/products/10/plans" : "/api/admin/plans/101");
        assert.equal(write.body.includesPhysicalClass, includesPhysicalClass);
        assert.equal(write.body.allowPhysicalAddon, allowPhysicalAddon);
      });
    }
  }
}

for (const mode of ["create", "edit"]) {
  test(`${mode}/save/reload/reopen persists false optional flag and never removes included class`, async () => {
    const products = [{ id: 10, plans: mode === "edit" ? [{ ...plan, includesPhysicalClass: true, allowPhysicalAddon: true }] : [] }];
    const { context } = harness(products);
    if (mode === "create") context.openCreatePlan(10);
    else context.openEditPlan(products[0].plans[0]);
    context.planDialog.data.allowPhysicalAddon = false;
    context.planDialog.data.includesPhysicalClass = true;
    await context.savePlan();
    await context.load();
    assert.equal(context.planDialog.open, false);
    context.openEditPlan(context.products[0].plans[0]);
    assert.equal(context.planDialog.data.allowPhysicalAddon, false);
    assert.equal(context.planDialog.data.includesPhysicalClass, true);
    await context.savePlan();
    await context.load();
    context.openEditPlan(context.products[0].plans[0]);
    assert.equal(context.planDialog.data.allowPhysicalAddon, false, "a second unchanged edit must not revert false to default true");
    assert.equal(context.planDialog.data.includesPhysicalClass, true);
  });
}

test("editing a legacy plan explicitly sends false", async () => {
  const { context, calls } = harness();
  context.openEditPlan(plan);
  await context.savePlan();
  assert.equal(planWrites(calls)[0].body.includesPhysicalClass, false);
  assert.equal(planWrites(calls)[0].body.allowPhysicalAddon, true);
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
    for (const allowPhysicalAddon of [undefined, false, true]) {
      const { context, calls } = harness();
      await context.togglePlanActive({ ...plan, includesPhysicalClass, allowPhysicalAddon });
      assert.equal(planWrites(calls)[0].body.includesPhysicalClass, includesPhysicalClass ?? false);
      assert.equal(planWrites(calls)[0].body.allowPhysicalAddon, allowPhysicalAddon ?? true);
      assert.equal(planWrites(calls)[0].body.isActive, false);
    }
  }
});