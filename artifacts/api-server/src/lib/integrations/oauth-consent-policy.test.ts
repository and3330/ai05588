import assert from "node:assert/strict";
import test from "node:test";
import { authorizationPageCsp } from "./oauth-consent-policy";

test("consent policy permits Cursor callback without permitting arbitrary destinations", () => {
  assert.equal(authorizationPageCsp("https://www.cursor.com/agents/mcp/oauth/callback"),
    "default-src 'none'; style-src 'unsafe-inline'; form-action 'self' https://www.cursor.com https://cursor.com; frame-ancestors 'none'; base-uri 'none'");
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

test("apex callback also permits its www sibling, original origin first", () => {
  assert.match(authorizationPageCsp("https://example.com/callback"),
    /form-action 'self' https:\/\/example\.com https:\/\/www\.example\.com;/);
});

test("www pairing keeps the same explicit port on both origins", () => {
  assert.match(authorizationPageCsp("https://www.example.com:8443/callback"),
    /form-action 'self' https:\/\/www\.example\.com:8443 https:\/\/example\.com:8443;/);
  assert.match(authorizationPageCsp("https://example.com:8443/callback"),
    /form-action 'self' https:\/\/example\.com:8443 https:\/\/www\.example\.com:8443;/);
});

test("IP address hosts are not paired with a www sibling", () => {
  assert.match(authorizationPageCsp("https://203.0.113.5/callback"),
    /form-action 'self' https:\/\/203\.0\.113\.5;/);
  assert.match(authorizationPageCsp("https://[2001:db8::1]:8443/callback"),
    /form-action 'self' https:\/\/\[2001:db8::1\]:8443;/);
});

test("loopback and native callbacks are unchanged by www pairing", () => {
  assert.match(authorizationPageCsp("http://localhost:8787/callback"), /form-action 'self' http:\/\/localhost:8787;/);
  assert.match(authorizationPageCsp("http://127.0.0.1:8787/callback"), /form-action 'self' http:\/\/127\.0\.0\.1:8787;/);
  assert.match(authorizationPageCsp("http://[::1]:8787/callback"), /form-action 'self' http:\/\/\[::1\]:8787;/);
  assert.match(authorizationPageCsp("cursor://application/oauth/callback"), /form-action 'self' cursor:;/);
});

test("paired policy still excludes paths, queries and wildcards", () => {
  const policy = authorizationPageCsp("https://example.com/cb;script-src%20*?code=not-a-real-code&x=*#frag");
  assert.equal(policy, authorizationPageCsp("https://example.com/"));
  assert.ok(!policy.includes("/cb"));
  assert.ok(!policy.includes("code="));
  assert.ok(!policy.includes("*"));
  assert.ok(!/form-action[^;]* https:(;| )/.test(policy));
});
