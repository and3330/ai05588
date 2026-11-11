import { test } from "node:test";
import assert from "node:assert/strict";
import type { Response } from "express";
import { GetAdminFinanceSourceStatsResponse, GetAdminFinanceDailyOrdersResponse } from "@workspace/api-zod";
import { sendChecked } from "./send-checked";

function fakeRes() {
  const out: { status: number; body: unknown } = { status: 200, body: undefined };
  const res = {
    req: { method: "GET", originalUrl: "/api/admin/finance/source-stats" },
    status(code: number) { out.status = code; return res; },
    json(body: unknown) { out.body = body; return res; },
  } as unknown as Response;
  return { res, out };
}

const goodStats = { sources: [{ source: "fb", orderCount: 2, revenue: 3000 }], totalOrders: 2, totalRevenue: 3000 };

test("a response that matches the spec is sent as is", () => {
  const { res, out } = fakeRes();
  sendChecked(res, GetAdminFinanceSourceStatsResponse, goodStats);
  assert.equal(out.status, 200);
  assert.deepEqual(out.body, goodStats);
});

test("a mismatch answers 500 outside production", () => {
  const prev = process.env.NODE_ENV;
  process.env.NODE_ENV = "development";
  const errors = console.error;
  console.error = () => {};
  try {
    const { res, out } = fakeRes();
    sendChecked(res, GetAdminFinanceSourceStatsResponse, { ...goodStats, totalRevenue: Number.NaN });
    assert.equal(out.status, 500);
    assert.match(JSON.stringify(out.body), /totalRevenue/);
  } finally {
    console.error = errors;
    process.env.NODE_ENV = prev;
  }
});

test("a mismatch in production is logged but the data still goes out", () => {
  const prev = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  const logged: string[] = [];
  const errors = console.error;
  console.error = (message: string) => { logged.push(message); };
  try {
    const { res, out } = fakeRes();
    const bad = [{ date: "2026-11-12", purchaseCount: 1 }];
    sendChecked(res, GetAdminFinanceDailyOrdersResponse, bad as never);
    assert.equal(out.status, 200);
    assert.deepEqual(out.body, bad);
    assert.equal(logged.length, 1);
    assert.match(logged[0], /does not match the spec/);
  } finally {
    console.error = errors;
    process.env.NODE_ENV = prev;
  }
});
