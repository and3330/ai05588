import { test, mock } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import session from "express-session";
import { pool } from "@workspace/db";
import { readFileSync } from "node:fs";
import oauth, { validRedirect } from "../../routes/mcp-oauth";
import mcp from "../../routes/mcp";
import admin from "../../routes/admin-integrations";
import { challenge, decrypt, encrypt, hash, random } from "./security";
import { maskPII } from "./mcp-tools";
import { protocolCors } from "./protocolCors";

test("OAuth PKCE, MCP scopes, revocation, encryption and unavailable SellCase", async () => {
  process.env.MCP_PUBLIC_URL = "https://integration.example";
  process.env.SELLCASE_TOKEN_ENCRYPTION_KEY = "ab".repeat(32); // test-only ephemeral key
  await pool.query(readFileSync(new URL("../../../scripts/admin-integrations.sql", import.meta.url), "utf8"));
  const users: number[] = [], clients: string[] = [], cohorts: number[] = [], posts: number[] = [];
  const app = express(); app.use(protocolCors); app.use(express.json()); app.use(express.urlencoded({ extended: false }));
  app.use(session({ secret: random(), resave: false, saveUninitialized: true }));
  // Fixture only; never imported into application.
  app.use((req, _res, next) => { if (req.get("x-test-user")) req.session.userId = Number(req.get("x-test-user")); next(); });
  app.use(oauth); app.use(mcp); app.use("/api", admin);
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>(r => server.once("listening", r));
  const base = `http://127.0.0.1:${(server.address() as any).port}`;
  const call = (path: string, data?: unknown, headers: Record<string,string> = {}) => fetch(base + path, {
    method: data === undefined ? "GET" : "POST", redirect: "manual",
    headers: { "content-type": "application/json", ...headers }, body: data === undefined ? undefined : JSON.stringify(data),
  });
  try {
    assert.equal(validRedirect("https://example.com/#fragment"), false);
    assert.equal(validRedirect("http://evil.example/callback"), false);
    assert.equal(validRedirect("http://127.0.0.1:8081/callback"), true);
    for (const uri of ["http://localhost:9876/callback", "http://localhost/callback", "cursor://oauth/callback", "grokbot:/callback"])
      assert.equal(validRedirect(uri), true, uri);
    for (const uri of ["javascript:alert(1)", "data:text/html,hello", "file:///tmp/auth", "https://user:pass@example.com", "http://localhost.evil.example/cb"])
      assert.equal(validRedirect(uri), false, uri);
    assert.equal(decrypt(encrypt("secret-value", "1:access"), "1:access"), "secret-value");
    assert.throws(() => decrypt(encrypt("secret-value", "1:access"), "2:access"));
    assert.ok(!JSON.stringify(maskPII({ email: "demo@example.com", content: "電話 0912345678" })).includes("0912345678"));
    for (const role of ["admin", "sub_admin", "student"]) {
      const r = await pool.query("INSERT INTO users(name,email,password_hash,role) VALUES('integration fixture',$1,'not-a-login-hash',$2) RETURNING id", [`${random()}@example.invalid`, role]);
      users.push(r.rows[0].id);
    }
    for (const path of ["/mcp", "/oauth/authorize", "/oauth/token", "/oauth/register", "/oauth/revoke",
      "/.well-known/oauth-authorization-server", "/.well-known/oauth-protected-resource/mcp"]) {
      const preflight = await fetch(base + path, { method: "OPTIONS", headers: {
        origin: "https://external-client.example", "access-control-request-method": "POST",
        "access-control-request-headers": "authorization,content-type,mcp-session-id,mcp-protocol-version",
      } });
      assert.equal(preflight.status, 204, path);
      assert.equal(await preflight.text(), "");
      assert.equal(preflight.headers.get("access-control-allow-origin"), "*");
      assert.equal(preflight.headers.get("access-control-allow-credentials"), null);
      for (const h of ["authorization", "content-type", "mcp-session-id", "mcp-protocol-version"])
        assert.ok(preflight.headers.get("access-control-allow-headers")!.toLowerCase().includes(h));
      assert.match(preflight.headers.get("access-control-expose-headers")!, /WWW-Authenticate/);
    }
    for (const auth of [{}, { authorization: "Bearer invalid" }] as Record<string, string>[]) {
      const denied = await call("/mcp", {}, auth);
      assert.equal(denied.status, 401);
      assert.deepEqual(await denied.json(), { error: "invalid_token" });
      assert.match(denied.headers.get("www-authenticate")!, /error="invalid_token"/);
      assert.ok(denied.headers.get("www-authenticate")!.includes('resource_metadata="https://integration.example/.well-known/oauth-protected-resource/mcp"'));
    }
    const reg = await call("/oauth/register", { client_name: "Fixture", redirect_uris: ["https://client.example/callback"] });
    assert.equal(reg.status, 201); const client = await reg.json() as any; clients.push(client.client_id);
    const verifier = random();
    const query = new URLSearchParams({ response_type: "code", client_id: client.client_id, redirect_uri: "https://client.example/callback",
      state: random(), code_challenge: challenge(verifier), code_challenge_method: "S256", resource: "https://integration.example/mcp" });
    assert.equal((await call("/oauth/authorize?" + query, undefined, { "x-test-user": String(users[2]) })).status, 403);
    const consent = await call("/oauth/authorize?" + query, undefined, { "x-test-user": String(users[0]) });
    assert.equal(consent.status, 200);
    assert.equal(consent.headers.get("content-security-policy"),
      "default-src 'none'; style-src 'unsafe-inline'; form-action 'self' https://client.example https://www.client.example; frame-ancestors 'none'; base-uri 'none'");
    const cookie = consent.headers.get("set-cookie")!.split(";")[0];
    const html = await consent.text();
    const nonce = html.match(/name="nonce" value="([^"]+)"/)![1];
    assert.equal((await call("/oauth/authorize", { decision: "allow" }, { cookie })).status, 403);
    assert.equal((await call("/oauth/authorize", { nonce: random(), decision: "allow" }, { cookie, origin: "https://evil.example" })).status, 403);
    assert.equal((await call("/oauth/authorize", { nonce, decision: "allow" }, { "x-test-user": String(users[0]) })).status, 403);
    const approval = await call("/oauth/authorize", { nonce, decision: "allow" }, { cookie });
    assert.equal(approval.status, 302);
    assert.equal((await call("/oauth/authorize", { nonce, decision: "allow" }, { cookie })).status, 403);
    const code = new URL(approval.headers.get("location")!).searchParams.get("code");
    const body = { grant_type: "authorization_code", client_id: client.client_id, code, code_verifier: verifier,
      redirect_uri: "https://client.example/callback", resource: "https://integration.example/mcp" };
    assert.equal((await call("/oauth/token", { ...body, code_verifier: random() })).status, 400);
    const t = await call("/oauth/token", body); assert.equal(t.status, 200);
    const tokens = await t.json() as any;
    const meta = await (await call("/.well-known/oauth-authorization-server")).json() as any;
    assert.deepEqual(meta.token_endpoint_auth_methods_supported, ["none", "client_secret_post"]);
    for (const redirectUri of ["cursor://oauth/callback", "http://localhost:49215/callback"]) {
      const registered = await call("/oauth/register", { redirect_uris: [redirectUri],
        token_endpoint_auth_method: "client_secret_post", unknown_extension: { ignored: true } });
      assert.equal(registered.status, 201);
      const confidential = await registered.json() as any;
      clients.push(confidential.client_id);
      assert.equal(confidential.token_endpoint_auth_method, "client_secret_post");
      assert.equal(typeof confidential.client_secret, "string");
      const storedClient = (await pool.query("SELECT client_secret_hash FROM mcp_clients WHERE id=$1", [confidential.client_id])).rows[0];
      assert.equal(storedClient.client_secret_hash, hash(confidential.client_secret));
      const cq = new URLSearchParams(query);
      cq.set("client_id", confidential.client_id); cq.set("redirect_uri", redirectUri);
      const mismatch = new URLSearchParams(cq); mismatch.set("redirect_uri", redirectUri + "/different");
      assert.equal((await call("/oauth/authorize?" + mismatch, undefined, { "x-test-user": String(users[0]) })).status, 400);
      const cConsent = await call("/oauth/authorize?" + cq, undefined, { "x-test-user": String(users[0]) });
      assert.equal(cConsent.status, 200);
      const cCookie = cConsent.headers.get("set-cookie")!.split(";")[0];
      const cNonce = (await cConsent.text()).match(/name="nonce" value="([^"]+)"/)![1];
      const cApproval = await call("/oauth/authorize", { nonce: cNonce, decision: "allow" },
        { cookie: cCookie, origin: "https://integration.example" });
      assert.equal(cApproval.status, 302);
      const cBody = { ...body, client_id: confidential.client_id, redirect_uri: redirectUri,
        code: new URL(cApproval.headers.get("location")!).searchParams.get("code") };
      assert.equal((await call("/oauth/token", cBody)).status, 401);
      assert.equal((await call("/oauth/token", { ...cBody, client_secret: "wrong" })).status, 401);
      assert.equal((await call("/oauth/token", { ...cBody, client_secret: confidential.client_secret, code_verifier: random() })).status, 400);
      const cTokensResponse = await call("/oauth/token", { ...cBody, client_secret: confidential.client_secret });
      assert.equal(cTokensResponse.status, 200);
      const cTokens = await cTokensResponse.json() as any;
      const cRefresh = { grant_type: "refresh_token", resource: body.resource,
        client_id: confidential.client_id, refresh_token: cTokens.refresh_token };
      assert.equal((await call("/oauth/token", cRefresh)).status, 401);
      const cRotatedResponse = await call("/oauth/token", { ...cRefresh, client_secret: confidential.client_secret });
      assert.equal(cRotatedResponse.status, 200);
      const cRotated = await cRotatedResponse.json() as any;
      assert.equal((await call("/oauth/revoke", { client_id: confidential.client_id, token: cRotated.access_token })).status, 401);
      assert.equal((await call("/oauth/revoke", { client_id: confidential.client_id,
        client_secret: confidential.client_secret, token: cRotated.access_token })).status, 200);
      assert.equal((await call("/mcp", {}, { authorization: `Bearer ${cRotated.access_token}` })).status, 401);
    }
    assert.equal((await call("/oauth/token", body)).status, 400, "code cannot be replayed");
    const stored = await pool.query("SELECT hash FROM mcp_tokens WHERE hash=$1", [hash(tokens.access_token)]);
    assert.equal(stored.rowCount, 1);
    const headers = { authorization: `Bearer ${tokens.access_token}`, accept: "application/json, text/event-stream" };
    const initialized = await call("/mcp", { jsonrpc: "2.0", id: 0, method: "initialize",
      params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "fixture", version: "1.0.0" } } }, headers);
    assert.equal(initialized.status, 200);
    const initializedBody = await initialized.json() as any;
    assert.equal(initializedBody.result.protocolVersion, "2025-03-26");
    assert.ok(initializedBody.result.capabilities.tools);
    const list = await call("/mcp", { jsonrpc: "2.0", id: 1, method: "tools/list" }, headers);
    assert.equal(list.status, 200);
    const tools = await list.json() as any;
    assert.equal(tools.result.tools.length, 13);
    assert.ok(!tools.result.tools.some((t:any) => /refund|delete/.test(t.name)));
    const adminKey = random() + random();
    process.env.MCP_ADMIN_API_KEY = adminKey;
    process.env.MCP_ADMIN_USER_ID = String(users[0]);
    const keyHeaders = { ...headers, authorization: `Bearer ${adminKey}` };
    const keyInitialize = await call("/mcp", { jsonrpc: "2.0", id: 101, method: "initialize",
      params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "admin-fixture", version: "1.0.0" } } }, keyHeaders);
    assert.equal(keyInitialize.status, 200);
    const keyList = await call("/mcp", { jsonrpc: "2.0", id: 102, method: "tools/list" }, keyHeaders);
    const keyTools = (await keyList.json() as any).result.tools;
    assert.equal(keyTools.length, 16);
    for (const name of ["publish_article", "update_article", "list_articles"]) {
      assert.ok(keyTools.some((tool: { name: string }) => tool.name === name));
    }
    const keyRead = await call("/mcp", { jsonrpc: "2.0", id: 103, method: "tools/call", params: {
      name: "list_courses", arguments: {} } }, keyHeaders);
    assert.ok(!(await keyRead.json() as any).result.isError);
    assert.ok((await pool.query("SELECT id FROM integration_audit WHERE user_id=$1 AND client_id='admin-key' AND action='list_courses'", [users[0]])).rowCount);
    process.env.MCP_ADMIN_USER_ID = String(users[1]);
    assert.equal((await call("/mcp", {}, keyHeaders)).status, 403);
    process.env.MCP_ADMIN_USER_ID = String(users[0]);
    process.env.MCP_ADMIN_API_KEY = random() + random();
    assert.equal((await call("/mcp", {}, keyHeaders)).status, 401);
    process.env.MCP_ADMIN_API_KEY = adminKey;
    const rpc = async (name: string, args: unknown) => {
      const r = await call("/mcp", { jsonrpc: "2.0", id: random(), method: "tools/call", params: { name, arguments: args } }, headers);
      return (await r.json() as any).result;
    };
    const course = (await pool.query("SELECT id FROM courses LIMIT 1")).rows[0];
    assert.ok(course, "fixture needs existing course");
    const draftArgs = { courseId: course.id, name: "MCP integration fixture", location: "Zoom",
      deliveryMode: "live", newStudentPriceTwd: 10000, alumniPriceTwd: 8000, capacity: 10,
      signupDeadline: "2030-01-01T00:00:00Z", sessions: [], notes: null };
    const created = await rpc("create_cohort_draft", draftArgs);
    assert.ok(!created.isError);
    const cohort = JSON.parse(created.content[0].text); cohorts.push(cohort.id);
    assert.equal(cohort.status, "draft");
    const keyDraftResponse = await call("/mcp", { jsonrpc: "2.0", id: 104, method: "tools/call",
      params: { name: "create_cohort_draft", arguments: draftArgs } }, keyHeaders);
    const keyDraftResult = (await keyDraftResponse.json() as any).result;
    assert.ok(!keyDraftResult.isError);
    const keyCohort = JSON.parse(keyDraftResult.content[0].text); cohorts.push(keyCohort.id);
    assert.equal(keyCohort.status, "draft");
    assert.ok((await rpc("update_cohort_draft", { ...draftArgs, id: cohort.id, version: 99 })).isError);
    await pool.query("UPDATE physical_cohorts SET status='closed' WHERE id=$1", [cohort.id]);
    assert.ok((await rpc("update_cohort_draft", { ...draftArgs, id: cohort.id, version: 1 })).isError);
    const post = (await pool.query("INSERT INTO forum_posts(user_id,title,content) VALUES($1,'MCP fixture','test') RETURNING id", [users[0]])).rows[0]; posts.push(post.id);
    const draft = JSON.parse((await rpc("draft_forum_reply", { postId: post.id, content: "test reply" })).content[0].text);
    assert.equal((await pool.query("SELECT id FROM forum_replies WHERE post_id=$1", [post.id])).rowCount, 0);
    const keyReplyResponse = await call("/mcp", { jsonrpc: "2.0", id: 105, method: "tools/call",
      params: { name: "draft_forum_reply", arguments: { postId: post.id, content: "key draft" } } }, keyHeaders);
    assert.ok(!(await keyReplyResponse.json() as any).result.isError);
    assert.equal((await pool.query("SELECT id FROM forum_replies WHERE post_id=$1", [post.id])).rowCount, 0);
    const confirmHeaders = { origin: "https://integration.example", "x-test-user": String(users[0]) };
    assert.equal((await call(`/api/admin/mcp/drafts/${draft.id}/confirm`, {}, { ...confirmHeaders, "x-test-user": String(users[1]) })).status, 403);
    assert.equal((await call(`/api/admin/mcp/drafts/${draft.id}/confirm`, {}, confirmHeaders)).status, 200);
    assert.equal((await call(`/api/admin/mcp/drafts/${draft.id}/confirm`, {}, confirmHeaders)).status, 200);
    assert.equal((await pool.query("SELECT id FROM forum_replies WHERE post_id=$1", [post.id])).rowCount, 1);
    assert.equal((await call("/api/admin/mcp/drafts", undefined, { "x-test-user": String(users[1]) })).status, 403);
    const unavailable = await call("/api/sellcase/registration"); assert.equal((await unavailable.json() as any).canRegister, false);
    const invalidCallback = await call("/api/admin/sellcase/callback?state=invalid-fixture-state", undefined,
      { "x-test-user": String(users[0]) });
    assert.equal(invalidCallback.status, 302);
    assert.ok(invalidCallback.headers.get("location")!.endsWith("?sellcase=error"));
    const stageAudit = await pool.query("SELECT action,outcome FROM integration_audit WHERE user_id=$1 AND action='sellcase.callback.state'", [users[0]]);
    assert.ok(stageAudit.rows.some(r => r.outcome === "failed:invalid_or_expired_state"));
    assert.ok(!JSON.stringify(stageAudit.rows).includes("invalid-fixture-state"));
    const providerKeys = ["SELLCASE_BASE_URL", "SELLCASE_AUTHORIZATION_URL", "SELLCASE_TOKEN_URL", "SELLCASE_MCP_URL", "SELLCASE_CLIENT_ID"];
    const oldProvider = Object.fromEntries(providerKeys.map(k => [k, process.env[k]]));
    Object.assign(process.env, { SELLCASE_BASE_URL: "https://icta-webinar.com", SELLCASE_AUTHORIZATION_URL: "https://icta-webinar.com/authorize",
      SELLCASE_TOKEN_URL: "https://icta-webinar.com/token", SELLCASE_MCP_URL: "https://icta-webinar.com/mcp", SELLCASE_CLIENT_ID: "fixture" });
    const originalFetch = globalThis.fetch;
    const webinarId = "53d161f6-68b7-4876-b2f3-ebba3f61d752";
    const providerFetch = mock.method(globalThis, "fetch", async (input: any, init?: RequestInit) => {
      if (!String(input).startsWith("https://icta-webinar.com/")) return originalFetch(input, init);
      if (String(input).endsWith("/token")) return Response.json({ access_token: "fixture-access", refresh_token: "fixture-refresh", expires_in: "3600", token_type: "Bearer" });
      if (init?.method === "GET") return new Response(null, { status: 405 });
      const message = JSON.parse(String(init?.body));
      if (message.method === "notifications/initialized") return new Response(null, { status: 202 });
      const result = message.method === "initialize"
        ? { protocolVersion: "2025-03-26", capabilities: { tools: {} }, serverInfo: { name: "fixture", version: "1" } }
        : { content: [{ type: "text", text: JSON.stringify(message.params.name === "list_webinars"
          ? { webinars: [{ id: webinarId, title: "Fixture webinar" }] }
          : { webinarId, canRegister: false, reason: "尚未開放", url: null }) }] };
      return Response.json({ jsonrpc: "2.0", id: message.id, result });
    });
    try {
      const callbackState = random();
      await pool.query("INSERT INTO integration_oauth_states(hash,user_id,verifier,expires_at) VALUES($1,$2,$3,now()+interval '5 minutes')",
        [hash(callbackState), users[0], encrypt(random(), `${users[0]}:pkce`)]);
      const callback = await call(`/api/admin/sellcase/callback?state=${callbackState}&code=fixture`, undefined, { "x-test-user": String(users[0]) });
      assert.equal(callback.status, 302);
      assert.ok(callback.headers.get("location")!.endsWith("?sellcase=connected"));
      const storedConnection = (await pool.query("SELECT sellcase_user_id,webinar_id,can_register,status,access_token FROM sellcase_connections WHERE user_id=$1", [users[0]])).rows[0];
      assert.equal(storedConnection.sellcase_user_id, null);
      assert.equal(storedConnection.webinar_id, webinarId);
      assert.equal(storedConnection.can_register, false);
      assert.equal(storedConnection.status, "connected");
      assert.equal(decrypt(storedConnection.access_token, `${users[0]}:access`), "fixture-access");
      const stages = (await pool.query("SELECT action FROM integration_audit WHERE user_id=$1 AND action LIKE 'sellcase.callback.%' AND outcome='success'", [users[0]])).rows.map(r => r.action);
      for (const stage of ["state", "token_exchange", "token_parse", "mcp_initialize", "list_webinars", "select_webinar", "get_registration_link", "encrypt", "store", "commit"])
        assert.ok(stages.includes(`sellcase.callback.${stage}`), stage);
    } finally {
      providerFetch.mock.restore();
      for (const k of providerKeys) { if (oldProvider[k] === undefined) delete process.env[k]; else process.env[k] = oldProvider[k]; }
      await pool.query("DELETE FROM sellcase_connections WHERE user_id=$1", [users[0]]);
    }
    const refreshBody = { grant_type: "refresh_token", client_id: client.client_id, refresh_token: tokens.refresh_token, resource: body.resource };
    const refresh = await call("/oauth/token", refreshBody); assert.equal(refresh.status, 200);
    const rotated = await refresh.json() as any;
    assert.equal((await call("/oauth/token", refreshBody)).status, 400);
    assert.equal((await call("/mcp", { jsonrpc: "2.0", id: 2, method: "tools/list" }, { ...headers, authorization: `Bearer ${rotated.access_token}` })).status, 401, "refresh replay revokes grant family");
  } finally {
    delete process.env.MCP_ADMIN_API_KEY;
    delete process.env.MCP_ADMIN_USER_ID;
    await pool.query("DELETE FROM integration_oauth_states WHERE user_id=ANY($1::int[])", [users]);
    await pool.query("DELETE FROM sellcase_connections WHERE user_id=ANY($1::int[])", [users]);
    await pool.query("DELETE FROM mcp_forum_drafts WHERE user_id=ANY($1::int[])", [users]);
    await pool.query("DELETE FROM forum_posts WHERE id=ANY($1::int[])", [posts]);
    await pool.query("DELETE FROM physical_cohorts WHERE id=ANY($1::int[])", [cohorts]);
    for (const c of clients) {
      await pool.query("DELETE FROM mcp_tokens WHERE grant_id IN(SELECT id FROM mcp_grants WHERE client_id=$1)", [c]);
      await pool.query("DELETE FROM mcp_codes WHERE grant_id IN(SELECT id FROM mcp_grants WHERE client_id=$1)", [c]);
      await pool.query("DELETE FROM mcp_grants WHERE client_id=$1", [c]);
      await pool.query("DELETE FROM integration_audit WHERE client_id=$1", [c]);
      await pool.query("DELETE FROM mcp_clients WHERE id=$1", [c]);
    }
    await pool.query("DELETE FROM users WHERE id=ANY($1::int[])", [users]);
    await pool.query("DELETE FROM integration_audit WHERE user_id=ANY($1::int[])", [users]);
    server.close(); await pool.end();
  }
});
