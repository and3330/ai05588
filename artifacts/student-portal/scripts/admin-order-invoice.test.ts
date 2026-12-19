import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { canIssueInvoice, isDigitalProductOrder, DIGITAL_PRODUCT_PLAN_CODE, NO_INVOICE_LABEL } from "../src/lib/adminOrderInvoice.ts";

test("an overseas digital product sale gets no Taiwan invoice button; one collected in Taiwan does", () => {
  const sale = { source: "purchase", planCode: "digital-products" };
  assert.equal(isDigitalProductOrder(sale), true);
  assert.equal(canIssueInvoice(sale), false);
  assert.equal(canIssueInvoice({ ...sale, currency: "usd" }), false);
  assert.equal(canIssueInvoice({ ...sale, currency: "twd" }), true);
  assert.equal(canIssueInvoice({ ...sale, currency: "TWD" }), true);
  assert.equal(NO_INVOICE_LABEL, "寄 HK Invoice（海外數位商品）");
});

test("every other row keeps the invoice button", () => {
  const rows = [
    { source: "purchase", planCode: "seminar" },
    { source: "purchase", planCode: "vibe02" },
    { source: "purchase", planCode: "ai-video-full" },
    { source: "purchase", planCode: null },
    { source: "purchase" },
    { source: "purchase", planCode: "" },
    { source: "purchase", planCode: "digital-products-x" },
    { source: "purchase", planCode: "DIGITAL-PRODUCTS" },
    { source: "order", planCode: "course-bundle" },
    { source: "order", planCode: null },
    // Course orders live in another table; a plan code alone never hides their button.
    { source: "order", planCode: "digital-products" },
    {},
  ];
  for (const row of rows) {
    assert.equal(isDigitalProductOrder(row), false, JSON.stringify(row));
    assert.equal(canIssueInvoice(row), true, JSON.stringify(row));
  }
});

test("the plan code and message are the ones the API uses", () => {
  const policy = fs.readFileSync(new URL("../../api-server/src/lib/digitalProductPolicy.ts", import.meta.url), "utf8");
  assert.ok(policy.includes(`DIGITAL_FINANCE_PLAN_CODE = "${DIGITAL_PRODUCT_PLAN_CODE}"`));
  assert.ok(policy.includes('DIGITAL_NO_INVOICE_MESSAGE = "海外收款的數位商品寄 HK Invoice，不開台灣發票"'));
});

test("the order centre uses the rule for the button, the modal and the invoice column", () => {
  const page = fs.readFileSync(new URL("../src/pages/admin/admin-orders.tsx", import.meta.url), "utf8");
  assert.ok(page.includes('from "@/lib/adminOrderInvoice"'));
  assert.equal([...page.matchAll(/setEcpayInvoiceOrder\(order\)/g)].length, 1, "one place opens the invoice dialog");
  const open = page.indexOf("setEcpayInvoiceOrder(order)");
  const guard = page.lastIndexOf("canIssueInvoice(order)", open);
  assert.ok(guard > 0 && open - guard < 400, "the button is only rendered when canIssueInvoice allows it");
  assert.ok([...page.matchAll(/NO_INVOICE_LABEL/g)].length >= 3, "label shown in the column and in place of the button");
});
