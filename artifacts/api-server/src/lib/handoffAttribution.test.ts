import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import session from "express-session";
import { randomBytes } from "node:crypto";
import { pool } from "@workspace/db";
import handoffRouter from "../routes/sellcase-handoff";
import { sanitizeHandoffAttribution, HANDOFF_ATTRIBUTION_COLUMNS } from "./handoffAttribution";

test("attribution is cleaned: length, characters, personal data and Meta cookie formats", () => {
  const clean = sanitizeHandoffAttribution({
    utm_source: "  fb  ", utm_medium: "<script>", utm_campaign: "x".repeat(400), utm_content: "someone@example.com",
    utm_term: "雙12 課程", fbclid: "abc", fbc: "fb.1.1765800000000.abc", fbp: "fb.1.1765800000000.987654321", extra: "ignored",
  })!;
  assert.equal(clean.utm_source, "fb");
  assert.equal(clean.utm_medium, null);
  assert.equal(clean.utm_campaign!.length, 255);
  assert.equal(clean.utm_content, null);
  assert.equal(clean.utm_term, "雙12 課程");
  assert.equal(clean.fbclid, "abc");
  assert.equal(clean.fbc, "fb.1.1765800000000.abc");
  assert.equal(clean.fbp, "fb.1.1765800000000.987654321");
  assert.deepEqual(Object.keys(clean), [...HANDOFF_ATTRIBUTION_COLUMNS]);
  assert.equal(sanitizeHandoffAttribution({ fbclid: "a b", fbc: "javascript:alert(1)", fbp: "fb.1.x.1", utm_source: 7 }), null);
  assert.equal(sanitizeHandoffAttribution({ utm_source: "0912-345-678" }), null, "phone-shaped values are not campaign names");
  for (const bad of [null, "utm_source=fb", ["fb"], 1]) assert.equal(sanitizeHandoffAttribution(bad), null);
  assert.equal(sanitizeHandoffAttribution({ fbclid: "a".repeat(256) }), null);
});

test("mocked route: AI 員工 registration handoff stores utm/fbclid/fbc/fbp; bad attribution never breaks the exchange", async () => {
  const originalQuery = pool.query, originalFetch = globalThis.fetch;
  const oldSecret = process.env.SELLCASE_EXTERNAL_SECRET, oldKey = process.env.SELLCASE_TOKEN_ENCRYPTION_KEY;
  process.env.SELLCASE_EXTERNAL_SECRET = "fixture-only";
  process.env.SELLCASE_TOKEN_ENCRYPTION_KEY = randomBytes(32).toString("hex");
  const ledger = new Map<string, any>();
  let failAttributionWrite = false;
  (pool as any).query = async (sql: string, params: any[]) => {
    if (sql.includes("integration_rate_limits")) return { rows: [{ count: 1 }] };
    if (sql.includes("JOIN integration_settings")) return { rows: [{ webinar_id: "fixture-webinar", webinar_title: "課" }] };
    if (sql.startsWith("INSERT INTO sellcase_handoffs")) {
      if (ledger.has(params[0])) return { rowCount: 0 };
      ledger.set(params[0], { digest: params[0], owner_hash: params[1], state: "pending", expires_at: new Date(Date.now() + 60000) });
      return { rowCount: 1 };
    }
    if (sql.startsWith("UPDATE sellcase_handoffs SET utm_source=")) {
      // Simulates migration 0051 not applied yet.
      if (failAttributionWrite) throw Object.assign(new Error("column does not exist"), { code: "42703" });
      const row = ledger.get(params[0]);
      HANDOFF_ATTRIBUTION_COLUMNS.forEach((c, i) => { row[c] = params[i + 1]; });
      return { rowCount: 1 };
    }
    if (sql.startsWith("UPDATE sellcase_handoffs")) {
      Object.assign(ledger.get(params[0]), { state: sql.includes("'success'") ? "success" : "failed", encrypted_result: params[1] });
      return { rowCount: 1 };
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
    return new Response(JSON.stringify({ registrationId: "fixture-registration", webinarId: "fixture-webinar", selectedSession: null }));
  }) as typeof fetch;
  const post = (path: string, cookie: string, body: object) => fetch(`${base}/${path}?funnel=staff`, {
    method: "POST", headers: { Origin: "https://noncodingai.com", Cookie: cookie, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  try {
    const cookie = (await post("session", "", {})).headers.get("set-cookie")!.split(";")[0];
    const attribution = { utm_source: "fb", utm_content: "test", fbclid: "abc", fbc: "fb.1.1765800000000.abc", fbp: "fb.1.1765800000000.42" };
    const ok = await post("exchange", cookie, { handoff: "synthetic-attr-1", attribution });
    assert.equal(ok.status, 200);
    const row = [...ledger.values()].find(r => r.state === "success")!;
    assert.equal(row.utm_source, "fb");
    assert.equal(row.utm_content, "test");
    assert.equal(row.fbclid, "abc");
    assert.equal(row.fbc, "fb.1.1765800000000.abc");
    assert.equal(row.fbp, "fb.1.1765800000000.42");
    assert.equal(row.utm_medium, null);

    const garbage = await post("exchange", cookie, { handoff: "synthetic-attr-2", attribution: { utm_source: "<x>", fbclid: "a b" } });
    assert.equal(garbage.status, 200, "invalid attribution is ignored, not rejected");
    failAttributionWrite = true;
    const missingColumn = await post("exchange", cookie, { handoff: "synthetic-attr-3", attribution });
    assert.equal(missingColumn.status, 200, "registration still verified when the columns do not exist yet");
    assert.equal([...ledger.values()].filter(r => r.state === "success").length, 3);
  } finally {
    pool.query = originalQuery; globalThis.fetch = originalFetch;
    if (oldSecret === undefined) delete process.env.SELLCASE_EXTERNAL_SECRET; else process.env.SELLCASE_EXTERNAL_SECRET = oldSecret;
    if (oldKey === undefined) delete process.env.SELLCASE_TOKEN_ENCRYPTION_KEY; else process.env.SELLCASE_TOKEN_ENCRYPTION_KEY = oldKey;
    await new Promise<void>(r => server.close(() => r()));
  }
});
