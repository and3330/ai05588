import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { parseToken, toolJson, selectWebinar, safeCategory } from "./sellcase-contract";
import { registration } from "./sellcase";

const id = "53d161f6-68b7-4876-b2f3-ebba3f61d752";
test("SellCase token and tool payload compatibility, safe failures", () => {
  assert.equal(parseToken({ access_token: "fixture", token_type: "Bearer", expires_in: "3600", scope: "webinars:read" }).expires_in, 3600);
  assert.equal(parseToken({ access_token: "fixture", token_type: "bearer" }).expires_in, 0);
  assert.throws(() => parseToken({ access_token: "fixture", token_type: "Bearer", expires_in: "bad" }));
  assert.deepEqual(toolJson({ content: [{ type: "text", text: '{"canRegister":false}' }] }), { canRegister: false });
  assert.throws(() => toolJson({ isError: true, content: [{ type: "text", text: "private" }] }));
  assert.equal(selectWebinar({ webinars: [{ id, title: "Test" }] }).id, id);
  assert.throws(() => selectWebinar({ webinars: [{ id }, { id: "other" }] }));
  assert.throws(() => selectWebinar({ webinars: [{ id }] }, "other"));
  assert.equal(safeCategory(new Error("private token")), "operation_failed");
});

test("SDK initializes, carries session header, handles JSON and SSE, sends webinar_id", async () => {
  const keys = ["MCP_PUBLIC_URL", "SELLCASE_BASE_URL", "SELLCASE_AUTHORIZATION_URL", "SELLCASE_TOKEN_URL", "SELLCASE_MCP_URL", "SELLCASE_CLIENT_ID", "SELLCASE_TOKEN_ENCRYPTION_KEY"];
  const saved = Object.fromEntries(keys.map(k => [k, process.env[k]]));
  Object.assign(process.env, { MCP_PUBLIC_URL: "https://integration.example", SELLCASE_BASE_URL: "https://icta-webinar.com",
    SELLCASE_AUTHORIZATION_URL: "https://icta-webinar.com/authorize", SELLCASE_TOKEN_URL: "https://icta-webinar.com/token",
    SELLCASE_MCP_URL: "https://icta-webinar.com/mcp", SELLCASE_CLIENT_ID: "fixture", SELLCASE_TOKEN_ENCRYPTION_KEY: "ab".repeat(32) });
  try {
    for (const sse of [false, true]) {
      const stages: string[] = [], calls: string[] = [];
      const fetchMock = mock.method(globalThis, "fetch", async (_url: unknown, init: RequestInit) => {
        if (init.method === "GET") return new Response(null, { status: 405 });
        const message = JSON.parse(String(init.body));
        const headers = new Headers(init.headers);
        assert.ok(headers.get("accept")?.includes("application/json"));
        assert.ok(headers.get("accept")?.includes("text/event-stream"));
        calls.push(message.method);
        if (message.method !== "initialize") assert.equal(headers.get("mcp-session-id"), "fixture-session");
        if (message.method === "notifications/initialized") return new Response(null, { status: 202 });
        let result: any;
        if (message.method === "initialize") {
          result = { protocolVersion: "2025-03-26", capabilities: { tools: {} }, serverInfo: { name: "fixture", version: "1" } };
        } else if (message.params.name === "list_webinars") {
          result = { content: [{ type: "text", text: JSON.stringify({ webinars: [{ id, title: "Test webinar" }] }) }] };
        } else {
          assert.equal(message.params.name, "get_registration_link");
          assert.deepEqual(message.params.arguments, { webinar_id: id });
          result = { content: [{ type: "text", text: JSON.stringify({ webinarId: id, canRegister: true, reason: null, url: "https://icta-webinar.com/register/test" }) }] };
        }
        const json = JSON.stringify({ jsonrpc: "2.0", id: message.id, result });
        return new Response(sse ? `event: message\ndata: ${json}\n\n` : json, { headers: {
          "content-type": sse ? "text/event-stream" : "application/json", "mcp-session-id": "fixture-session",
        } });
      });
      try {
        const result = await registration("fixture-only", undefined, async (stage, run) => { stages.push(stage); return run(); });
        assert.equal(result.webinarId, id);
        assert.equal(result.canRegister, true);
        assert.equal(result.sellcaseUserId, null);
        assert.equal(calls[0], "initialize");
        assert.deepEqual(stages, ["mcp_initialize", "list_webinars", "select_webinar", "get_registration_link", "registration_validate"]);
      } finally { fetchMock.mock.restore(); }
    }
  } finally {
    for (const k of keys) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
  }
});
