import assert from "node:assert/strict";
import test from "node:test";
import { authorizationPageCsp } from "./oauth-consent-policy";

test("consent policy permits Cursor callback without permitting arbitrary destinations", () => {
  assert.equal(authorizationPageCsp("https://www.cursor.com/agents/mcp/oauth/callback"),
    "default-src 'none'; style-src 'unsafe-inline'; form-action 'self' https://www.cursor.com; frame-ancestors 'none'; base-uri 'none'");
});

test("callback paths, queries and fragments never become policy directives", () => {
  const policy = authorizationPageCsp("https://www.cursor.com/callback;script-src%20*?code=not-a-real-code#fragment");
  assert.equal(policy, authorizationPageCsp("https://www.cursor.com/"));
  assert.ok(!policy.includes("script-src"));
  assert.ok(!policy.includes("code="));
});

test("loopback callbacks retain the exact port", () => {
  assert.match(authorizationPageCsp("http://localhost:8787/callback"),
    /form-action 'self' http:\/\/localhost:8787;/);
});

test("native callback keeps its scheme instead of invalid null origin", () => {
  const policy = authorizationPageCsp("cursor://application/oauth/callback");
  assert.match(policy, /form-action 'self' cursor:;/);
  assert.ok(!policy.includes(" null"));
});

test("consent retains script, framing and base URI protections", () => {
  const policy = authorizationPageCsp("https://example.com/callback");
  assert.ok(policy.startsWith("default-src 'none';"));
  assert.ok(policy.includes("frame-ancestors 'none'"));
  assert.ok(policy.includes("base-uri 'none'"));
  assert.ok(!policy.includes("*"));
});
