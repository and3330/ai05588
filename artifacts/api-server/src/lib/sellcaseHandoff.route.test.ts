import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import session from "express-session";
import { randomBytes } from "node:crypto";
import { pool } from "@workspace/db";
import handoffRouter from "../routes/sellcase-handoff";

test("mocked route: session isolation, atomic claim, refresh, encrypted storage, failed exchange never retried", async () => {
  const originalQuery = pool.query, originalFetch = globalThis.fetch;
  const oldSecret = process.env.SELLCASE_EXTERNAL_SECRET, oldKey = process.env.SELLCASE_TOKEN_ENCRYPTION_KEY;
  process.env.SELLCASE_EXTERNAL_SECRET = "fixture-only";
  process.env.SELLCASE_TOKEN_ENCRYPTION_KEY = randomBytes(32).toString("hex");
  const ledger = new Map<string, any>();
  let calls = 0, failure = false;
  (pool as any).query = async (sql: string, params: any[]) => {
    if (sql.includes("integration_rate_limits")) return { rows: [{ count: 1 }] };
    if (sql.includes("JOIN integration_settings")) return { rows: [{ webinar_id: "fixture-webinar", webinar_title: "課" }] };
    if (sql.startsWith("INSERT INTO sellcase_handoffs")) {
      if (ledger.has(params[0])) return { rowCount: 0 };
      ledger.set(params[0], { digest: params[0], owner_hash: params[1], state: "pending", expires_at: new Date(Date.now() + 60000) });
      return { rowCount: 1 };
    }
    if (sql.startsWith("UPDATE sellcase_handoffs")) {
      Object.assign(ledger.get(params[0]), { state: sql.includes("'success'") ? "success" : "failed", encrypted_result: params[1] });
      return { rowCount: 1 };
    }
    if (sql.includes("WHERE owner_hash")) {
      const r = ledger.get(params[1]); return { rows: r?.owner_hash === params[0] && r.state === "success" ? [r] : [] };
    }
    if (sql.includes("WHERE digest")) return { rows: [ledger.get(params[0])] };
    throw new Error("Unexpected mock query");
  };
  const app = express();
  app.use(session({ secret: "fixture-only-session", resave: false, saveUninitialized: false }));
  app.use(express.json()); app.use("/api", handoffRouter);
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>(r => server.once("listening", r));
  const base = `http://127.0.0.1:${(server.address() as any).port}/api/sellcase/handoff`;
  globalThis.fetch = (async (url, options) => {
    if (String(url).startsWith(base)) return originalFetch(url, options);
    calls++; await new Promise(r => setTimeout(r, 30));
    return failure ? new Response("{}", { status: 401 }) : new Response(JSON.stringify({
      registrationId: "fixture-registration", webinarId: "fixture-webinar", selectedSession: null,
      watchUrl: "/webinar/fixture-webinar?watchToken=synthetic-watch",
    }));
  }) as typeof fetch;
  const post = (path: string, cookie = "", body = {}, origin = "https://noncodingai.com") =>
    fetch(`${base}/${path}`, { method: "POST", headers: { Origin: origin, Cookie: cookie, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  try {
    assert.equal((await post("session", "", {}, "https://evil.example")).status, 403);
    assert.equal((await post("exchange", "", { handoff: "synthetic-one" })).status, 409);
    const initialized = await post("session");
    const cookie = initialized.headers.get("set-cookie")!.split(";")[0];
    const responses = await Promise.all([post("exchange", cookie, { handoff: "synthetic-one" }), post("exchange", cookie, { handoff: "synthetic-one" })]);
    assert.equal(calls, 1); assert.ok(responses.some(r => r.status === 200));
    const result = await fetch(`${base}/result`, { headers: { Cookie: cookie } });
    assert.equal(result.status, 200);
    assert.equal(((await result.json()) as { registrationId: string }).registrationId, "fixture-registration");
    assert.equal(calls, 1);
    assert.equal((await fetch(`${base}/result`)).status, 404);
    assert.equal(JSON.stringify([...ledger]).includes("synthetic-watch"), false);
    const other = (await post("session")).headers.get("set-cookie")!.split(";")[0];
    assert.equal((await post("exchange", other, { handoff: "synthetic-one" })).status, 409);
    failure = true;
    assert.equal((await post("exchange", cookie, { handoff: "synthetic-two" })).status, 410);
    assert.equal((await post("exchange", cookie, { handoff: "synthetic-two" })).status, 409);
    assert.equal(calls, 2);
    assert.equal((await fetch(`${base}/result`, { headers: { Cookie: cookie } })).status, 404);
  } finally {
    pool.query = originalQuery; globalThis.fetch = originalFetch;
    if (oldSecret === undefined) delete process.env.SELLCASE_EXTERNAL_SECRET; else process.env.SELLCASE_EXTERNAL_SECRET = oldSecret;
    if (oldKey === undefined) delete process.env.SELLCASE_TOKEN_ENCRYPTION_KEY; else process.env.SELLCASE_TOKEN_ENCRYPTION_KEY = oldKey;
    await new Promise<void>(r => server.close(() => r()));
  }
});
