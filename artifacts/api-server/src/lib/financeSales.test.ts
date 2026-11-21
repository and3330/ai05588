import test from "node:test";
import assert from "node:assert/strict";
import { isCourseOrder, orderAsFinanceSale } from "./financeSales";
import type { ordersTable } from "@workspace/db/schema";

test("legacy linked bundles and cohorts are courses; actual credit top-ups remain credit", () => {
  const linked = new Set([4, 5]);
  assert.equal(isCourseOrder({ id: 4, orderKind: null }, linked), true);
  assert.equal(isCourseOrder({ id: 5, orderKind: null }, linked), true);
  assert.equal(isCourseOrder({ id: 6, orderKind: "course" }, linked), true);
  assert.equal(isCourseOrder({ id: 7, orderKind: "course_with_addons" }, linked), true);
  assert.equal(isCourseOrder({ id: 8, orderKind: "credit" }, linked), false);
  assert.equal(isCourseOrder({ id: 9, orderKind: null }, linked), false);
});

test("course revenue normalizes major/minor currency units without multiplying twice", () => {
  const order = {
    id: 4, userId: 1, productName: "課程組合包", amount: 18800, amountMinor: 1880000,
    currency: "TWD", status: "paid", createdAt: new Date(), updatedAt: new Date(),
  } as typeof ordersTable.$inferSelect;
  const sale = orderAsFinanceSale(order, "course-bundle");
  assert.equal(sale.amount, 1880000);
  assert.equal(sale.status, "completed");
  assert.equal(sale.planCode, "course-bundle");
  assert.equal(orderAsFinanceSale({ ...order, amountMinor: null }).amount, 1880000);
  assert.equal(orderAsFinanceSale({ ...order, status: "pending" }).status, "pending");
  assert.equal(orderAsFinanceSale({ ...order, amountMinor: 24900, currency: "USD" }).amount, 24900);
});
