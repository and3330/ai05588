import { test } from "node:test";
import assert from "node:assert/strict";
import { isCrossSiteWrite } from "./csrf-guard";

const base = {
  method: "POST", path: "/api/admin/users/5/credits", hasSession: true,
  host: "noncodingai.com", allowedOrigins: ["https://noncodingai.com", undefined],
};

test("a logged-in write from another site is refused", () => {
  assert.equal(isCrossSiteWrite({ ...base, origin: "https://evil.example" }), true);
  assert.equal(isCrossSiteWrite({ ...base, referer: "https://evil.example/page" }), true);
  assert.equal(isCrossSiteWrite({ ...base, origin: "https://noncodingai.com.evil.example" }), true);
  assert.equal(isCrossSiteWrite({ ...base, origin: "null" }), true);
});

test("a logged-in write with no origin information is refused", () => {
  assert.equal(isCrossSiteWrite(base), true);
});

test("writes from this site pass", () => {
  assert.equal(isCrossSiteWrite({ ...base, origin: "https://noncodingai.com" }), false);
  assert.equal(isCrossSiteWrite({ ...base, referer: "https://noncodingai.com/student-portal/admin" }), false);
  // Preview domain or www: same host the browser addressed.
  assert.equal(isCrossSiteWrite({ ...base, host: "abc.replit.dev", origin: "https://abc.replit.dev" }), false);
  assert.equal(isCrossSiteWrite({ ...base, method: "DELETE", origin: "https://noncodingai.com" }), false);
});

test("reads, anonymous requests and provider returns are not checked", () => {
  assert.equal(isCrossSiteWrite({ ...base, method: "GET", origin: "https://evil.example" }), false);
  assert.equal(isCrossSiteWrite({ ...base, hasSession: false, origin: "https://evil.example" }), false);
  for (const path of ["/api/newebpay/return", "/api/newebpay/customer", "/api/ecpay/installment-return", "/oauth/token", "/mcp"]) {
    assert.equal(isCrossSiteWrite({ ...base, path, origin: "https://payment.example" }), false, path);
  }
});

test("other payment paths stay protected", () => {
  assert.equal(isCrossSiteWrite({ ...base, path: "/api/newebpay/checkout", origin: "https://evil.example" }), true);
  assert.equal(isCrossSiteWrite({ ...base, path: "/api/stripe/create-checkout", origin: "https://evil.example" }), true);
});
