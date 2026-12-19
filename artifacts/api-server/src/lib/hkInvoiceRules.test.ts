import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  hkInvoiceCurrency, hkInvoiceItems, hkInvoiceMoney, hkInvoiceNumber, invoiceKindForGateway,
} from "./hkInvoiceRules";

test("Taiwan gateways get a Taiwan invoice, Stripe and Airwallex get the HK invoice", () => {
  for (const gateway of ["ecpay", "newebpay", "pay4u"]) assert.equal(invoiceKindForGateway(gateway), "taiwan", gateway);
  for (const gateway of ["stripe", "airwallex"]) assert.equal(invoiceKindForGateway(gateway), "hk", gateway);
  for (const gateway of ["cash", "", null, undefined, "STRIPE"]) assert.equal(invoiceKindForGateway(gateway), "none", String(gateway));
});

test("currency and money text", () => {
  assert.equal(hkInvoiceCurrency("usd"), "USD");
  assert.equal(hkInvoiceCurrency("USD"), "USD");
  for (const currency of ["twd", "TWD", "", null, undefined]) assert.equal(hkInvoiceCurrency(currency), "TWD", String(currency));
  assert.equal(hkInvoiceMoney(18800, "TWD"), "NT$ 18,800");
  assert.equal(hkInvoiceMoney(19, "USD"), "US$ 19.00");
  assert.equal(hkInvoiceNumber(1234.5, "USD"), "1,234.50");
});

test("order lines are printed when they add up to the amount paid, gifts included", () => {
  const items = hkInvoiceItems({ title: "大套裝", amountMinor: 1880000, lines: [
    { title: "AI 創業家 · 完整版", unitAmountMinor: 880000, quantity: 1 },
    { title: "AI 超級員工 · 實體班", unitAmountMinor: 1000000, quantity: 1 },
    { title: "AI 影音 · 說明會贈送", unitAmountMinor: 0, quantity: 1 },
  ] });
  assert.deepEqual(items.map(item => item.amount), [8800, 10000, 0]);
  assert.equal(items.reduce((sum, item) => sum + item.amount, 0), 18800);
});

test("lines that do not add up, or no lines, fall back to one line with the order name", () => {
  const one = [{ name: "AI 創業家", amount: 8800 }];
  assert.deepEqual(hkInvoiceItems({ title: "AI 創業家", amountMinor: 880000 }), one);
  assert.deepEqual(hkInvoiceItems({ title: "AI 創業家", amountMinor: 880000, lines: [] }), one);
  assert.deepEqual(hkInvoiceItems({ title: "AI 創業家", amountMinor: 880000,
    lines: [{ title: "x", unitAmountMinor: 100, quantity: 1 }] }), one);
  assert.deepEqual(hkInvoiceItems({ title: "E-book", amountMinor: 1900 }), [{ name: "E-book", amount: 19 }]);
});

test("the automatic sender claims the order before mailing and frees it when the mail fails", () => {
  const text = fs.readFileSync(new URL("hkInvoice.ts", import.meta.url), "utf8");
  for (const table of ["ordersTable", "purchasesTable"]) {
    assert.match(text, new RegExp(`update\\(${table}\\)\\.set\\(\\{ invoiceSentAt: now \\}\\)[\\s\\S]{0,160}isNull\\(${table}\\.invoiceSentAt\\)`), `${table} is claimed once`);
    assert.match(text, new RegExp(`update\\(${table}\\)\\.set\\(\\{ invoiceSentAt: null \\}\\)`), `${table} claim is released on failure`);
  }
  assert.ok(text.indexOf("HK_INVOICE_GATEWAYS.has(gateway)") > 0, "only Stripe and Airwallex payments are mailed");
});
