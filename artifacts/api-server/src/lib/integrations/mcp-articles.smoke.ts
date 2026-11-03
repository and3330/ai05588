/**
 * Explicit development-only smoke run:
 * NODE_ENV=development pnpm --filter @workspace/api-server exec tsx src/lib/integrations/mcp-articles.smoke.ts
 * Uses the existing key by environment reference only. No user/key/config creation.
 * Starts an ephemeral loopback server without index.ts startup seeds or workers.
 */
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { pool } from "@workspace/db";
import app from "../../app";
import { hash } from "./security";

const slug = "test-mcp-publish-20261103";
const actions = ["publish_article", "update_article", "list_articles"];
const report: Record<string, unknown> = {};
let articleId: number | undefined;
const created: {id: number; slug: string}[] = [];
let server: ReturnType<typeof app.listen> | undefined;
let failed = false;
let checkPublic = async (_expected: number, _title?: string, _slug = slug) => "";
try {
  assert.equal(process.env.NODE_ENV, "development");
  assert.notEqual(process.env.REPLIT_DEPLOYMENT, "1");
  assert.equal((await pool.query("SELECT current_database() AS name")).rows[0].name, "heliumdb", "Only the known development DB is allowed");
  const admin = (await pool.query("SELECT id FROM users WHERE role='admin' ORDER BY id LIMIT 1")).rows[0];
  if (!admin) {
    report.blocked = "No existing admin; no users modified. Run unit tests only.";
  } else {
    assert.ok(process.env.MCP_ADMIN_API_KEY, "Existing MCP key required");
    assert.ok(process.env.REPLIT_DEV_DOMAIN, "Development URL required");
    assert.equal((await pool.query("SELECT id FROM announcements WHERE slug=ANY($1::text[])", [[slug, `${slug}-b`, `${slug}-markdown`]])).rowCount, 0, "Test slug already exists; refusing to alter it");
    // Assignment lives only for this short-lived test process, never in config/Secrets.
    process.env.MCP_ADMIN_USER_ID = String(admin.id);
    const start = (await pool.query("SELECT coalesce(max(id),0) AS id FROM integration_audit")).rows[0].id;
    server = app.listen(0, "127.0.0.1");
    await new Promise<void>(resolve => server!.once("listening", resolve));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const dev = `https://${process.env.REPLIT_DEV_DOMAIN}`;
    let seq = 0, calls = 0;
    const rpc = async (method: string, params: unknown, target = base, auth: "admin" | "wrong" | "none" = "admin") => {
      const response = await fetch(`${target}/mcp`, {
        method: "POST", headers: {
          "content-type": "application/json", accept: "application/json, text/event-stream",
          ...(auth === "none" ? {} : { authorization: `Bearer ${auth === "admin" ? process.env.MCP_ADMIN_API_KEY : "invalid-test-key"}` }),
        },
        body: JSON.stringify({jsonrpc: "2.0", id: ++seq, method, params}),
      });
      return { http: response.status, json: await response.json() as any };
    };
    const call = async (name: string, args: unknown, expectedError = false) => {
      calls++;
      const response = await rpc("tools/call", {name, arguments: args});
      assert.equal(response.http, 200);
      const result = response.json.result;
      assert.equal(Boolean(result?.isError || response.json.error), expectedError);
      return {http: response.http, result, data: expectedError ? result?.content?.[0]?.text ?? response.json.error?.message : JSON.parse(result.content[0].text)};
    };
    checkPublic = async (expected, expectedTitle, publicSlug = slug) => {
      const response = await fetch(`${dev}/articles/${publicSlug}?check=${Date.now()}`, {
        headers: {"cache-control": "no-cache"}, redirect: "manual",
      });
      const html = await response.text();
      assert.equal(response.status, expected);
      if (expectedTitle) assert.ok(html.includes(expectedTitle));
      if (expected === 404) assert.ok(!html.includes("這是 MCP 發布測試內文"));
      return html;
    };
    assert.equal((await rpc("initialize", {protocolVersion: "2025-03-26", capabilities: {}, clientInfo: {name: "article-smoke", version: "1"}})).http, 200);
    const listed = await rpc("tools/list", {});
    assert.equal(listed.json.result.tools.length,16);
    for (const name of actions) assert.ok(listed.json.result.tools.some((t: {name: string}) => t.name === name));
    report.a = {http: listed.http, visible: actions};
    const rich = await call("publish_article", {slug:`${slug}-rich`,title:"HTML 測試",format:"html",content:"<p>乾淨內容</p>"});
    created.push({id:rich.data.id,slug:`${slug}-rich`});
    assert.equal(rich.data.content_changed_by_cleaning,false);
    assert.equal(rich.data.stored_content_sha256,hash("<p>乾淨內容</p>"));
    const changed = await call("update_article",{id:rich.data.id,content:"<p>乾淨內容</p><script>BAD</script>"});
    assert.equal(changed.data.format,"html");
    assert.equal(changed.data.content_changed_by_cleaning,true);
    assert.equal(changed.data.content_removed_by_sanitizer,true);
    const imageOnly = await call("update_article",{id:rich.data.id,content:'<img src="https://x">'});
    assert.equal(imageOnly.data.content_changed_by_cleaning,true);
    assert.equal(imageOnly.data.content_removed_by_sanitizer,false);
    assert.equal(changed.data.stored_content_sha256,hash("<p>乾淨內容</p>"));
    const noContent = await call("update_article",{id:rich.data.id,format:"text"},true);
    assert.equal(JSON.parse(noContent.data).status,400);
    const ambiguous = await call("update_article",{id:rich.data.id,content:"<p>x</p>",format:"html",content_format:"html"},true);
    assert.equal(JSON.parse(ambiguous.data).status,400);
    const richList = await call("list_articles",{slug:`${slug}-rich`});
    assert.equal(richList.data[0].format,"html");
    report.rich = {hashes:true,inheritedFormat:true,formatChangeWithoutContent:400,ambiguous:400,listFormat:"html"};
    const input = {slug, title: "MCP 發布測試", content_format: "html",
      content: ' 這是 MCP 發布測試內文<script>untrustedArticleScript()</script><img src=x onerror="untrustedArticleError()"> \n'};
    const published = await call("publish_article", input);
    articleId = published.data.id;
    created.push({id: published.data.id, slug});
    assert.equal(published.data.public_url, `https://noncodingai.com/articles/${slug}`);
    report.b = {http: published.http, ...published.data};
    const html = await checkPublic(200, "這是 MCP 發布測試內文");
    assert.ok(!html.includes("untrustedArticleScript") && !html.includes("untrustedArticleError"));
    const stored = (await pool.query("SELECT content FROM announcements WHERE id=$1", [articleId])).rows[0].content;
    assert.equal(stored, "這是 MCP 發布測試內文");
    assert.equal(published.data.content_sha256, hash(input.content));
    assert.equal(published.data.stored_content_sha256, hash(stored));
    assert.equal(published.data.content_changed_by_cleaning, true);
    report.c = {http: 200, contentVisible: true, injectedScriptAndOnerrorAbsent: true,
      existingPageScriptTags: (html.match(/<script\b/gi) ?? []).length,
      existingPageOnerrorAttributes: (html.match(/\bonerror=/gi) ?? []).length};
    const before = (await pool.query("SELECT title,content FROM announcements WHERE id=$1", [articleId])).rows[0];
    const duplicate = await call("publish_article", {...input, title: "不能覆蓋"}, true);
    assert.match(duplicate.data, /slug 已存在/);
    assert.deepEqual((await pool.query("SELECT title,content FROM announcements WHERE id=$1", [articleId])).rows[0], before);
    report.d = {http: duplicate.http, error: duplicate.data, originalUnchanged: true};
    report.e = [];
    for (const bad of ["Invalid-Slug", "invalid slug", "invalid/slug"]) {
      const r = await call("publish_article", {...input, slug: bad}, true);
      (report.e as unknown[]).push({http: r.http, error: r.data});
    }
    const unauth = await rpc("tools/list", {}, dev, "none");
    const wrong = await rpc("tools/list", {}, dev, "wrong");
    assert.equal(unauth.http, 401); assert.equal(wrong.http, 401);
    report.f = {noKey: unauth.http, wrongKey: wrong.http};
    report.g = "In-memory OAuth/sub_admin deny tests run in mcp-articles.test.ts";
    const all = await call("list_articles", {limit: 100});
    assert.ok(all.data.some((a: {id: number}) => a.id === articleId));
    const exact = await call("list_articles", {slug});
    assert.equal(exact.data.length, 1); assert.equal(exact.data[0].id, articleId);
    assert.ok(!("content" in exact.data[0]));
    for (const key of ["content_sha256", "stored_content_sha256", "content_changed_by_cleaning"]) assert.equal(exact.data[0][key], null);
    report.h = {http: 200, listed: true, exactMatch: true, noContent: true};
    const updateContent = " 更新後的測試內文 \n";
    const updated = await call("update_article", {id: articleId, title: "MCP 發布測試（已修改）", content: updateContent});
    assert.equal(updated.data.content_sha256, hash(updateContent));
    assert.equal(updated.data.stored_content_sha256, hash(updateContent.trim()));
    assert.equal(updated.data.content_changed_by_cleaning, true);
    await checkPublic(200, "MCP 發布測試（已修改）");
    report.i = {http: updated.http, publicHttp: 200};
    const second = await call("publish_article", {...input, slug: `${slug}-b`});
    created.push({id: second.data.id, slug: `${slug}-b`});
    {
      const wholeBefore = (await pool.query("SELECT * FROM announcements WHERE id=$1", [articleId])).rows[0];
      const conflict = await call("update_article", {id: articleId, slug: `${slug}-b`, title: "不能部分更新"}, true);
      assert.match(conflict.data, /slug 已存在/);
      assert.deepEqual((await pool.query("SELECT * FROM announcements WHERE id=$1", [articleId])).rows[0], wholeBefore);
      (report.i as Record<string,unknown>).slugConflict = conflict.data;
      (report.i as Record<string,unknown>).wholeRowUnchanged = true;
    }
    const markdown = await call("publish_article", {slug: `${slug}-markdown`, title: "Python 的 List<int> 範例",
      content_format: "markdown", content: "如果 a<b 那麼後面這段文字還在嗎\n請看 <https://noncodingai.com> 這個網址"});
    created.push({id: markdown.data.id, slug: `${slug}-markdown`});
    const mdHtml = await checkPublic(200, "如果 a&lt;b 那麼後面這段文字還在嗎", `${slug}-markdown`);
    assert.ok(mdHtml.includes('href="https://noncodingai.com"'));
    assert.ok(mdHtml.includes("這個網址") && mdHtml.includes("List&lt;int&gt;"));
    report.markdown = {http: 200, id: markdown.data.id, completeText: true, clickableUrl: true, titleGenericPreserved: true};
    // Extra security checks: strict input, empty cleaned text, empty update and missing id.
    for (const [name, args] of [
      ["publish_article", {...input, slug: `${slug}-other`, ignored: true}],
      ["publish_article", {...input, content: "<script>only script</script>"}],
      ["update_article", {id: articleId}],
      ["update_article", {id: 2147483647, title: "不存在"}],
    ] as const) await call(name, args, true);
    const hidden = await call("update_article", {id: articleId, published: false});
    assert.equal(hidden.data.public_url, null);
    for (const key of ["content_sha256", "stored_content_sha256", "content_changed_by_cleaning"]) assert.equal(hidden.data[key], null);
    await checkPublic(404);
    report.j = {http: hidden.http, publicHttp: 404};
    const counts = (await pool.query(`SELECT action,outcome,count(*)::int AS count FROM integration_audit
      WHERE id>$1 AND user_id=$2 AND client_id='admin-key' AND split_part(action,':',1)=ANY($3::text[])
      GROUP BY action,outcome ORDER BY action,outcome`, [start, admin.id, actions])).rows;
    assert.equal(counts.filter(x => x.outcome === "attempt").reduce((sum,x) => sum+x.count,0), calls);
    assert.equal(counts.filter(x => x.outcome !== "attempt").reduce((sum,x) => sum+x.count,0), calls);
    report.k = counts;
    const digest = published.data.content_sha256.slice(0, 16);
    const has = (action: string, outcome: string) => assert.ok(counts.some(r => r.action === action && r.outcome === outcome), `${action} ${outcome}`);
    has(`publish_article:pending:${slug}:sha256=${digest}`, "attempt");
    has(`publish_article:${articleId}:${slug}:sha256=${digest}`, "success");
    has(`publish_article:none:${slug}:sha256=${digest}`, "failed");
    for (const outcome of ["attempt", "success"]) {
      has(`update_article:${articleId}:fields=content,title:sha256=${hash(updateContent).slice(0, 16)}`, outcome);
      has(`update_article:${articleId}:fields=published:sha256=none`, outcome);
    }
    for (const r of counts) for (const secretText of ["這是 MCP", "更新後的測試內文", "untrustedArticle", "不能覆蓋"]) assert.ok(!r.action.includes(secretText));
    report.auditHashes = {rawWhitespacePreserved: true, matchingAttemptAndOutcome: true, noBodyInAudit: true};
  }
} catch (e) {
  failed = true;
  // Never dump responses, environment, requests or error objects that might contain secrets.
  report.failure = e instanceof assert.AssertionError ? {type: "assertion", message: e.message} : {type: "unexpected", message: "Smoke check failed; inspect assertion/phase without logging credentials"};
} finally {
  report.l = [];
  for (const item of created) {
    const deleted = await pool.query("DELETE FROM announcements WHERE id=$1 AND slug=$2 RETURNING id", [item.id, item.slug]);
    assert.equal(deleted.rowCount, 1);
    await checkPublic(404, undefined, item.slug);
    (report.l as unknown[]).push({...item, deleted: true, publicHttp: 404});
  }
  if (server) await new Promise<void>((resolve, reject) => server!.close(e => e ? reject(e) : resolve()));
  await pool.end();
  console.log(JSON.stringify(report, null, 2));
  // app imports a session-store maintenance timer; this standalone harness owns its process.
  process.exit(failed ? 1 : 0);
}
