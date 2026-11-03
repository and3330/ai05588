import test, { after } from "node:test";
import assert from "node:assert/strict";
import { pool } from "@workspace/db";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createMcpServer } from "./mcp-tools";
import { articleAuditAction, articleSlug, cleanArticleText, publishArticleSchema, updateArticleSchema, listArticlesSchema } from "./mcp-articles";
after(() => pool.end());
test("article format is strict, optional, and audited without changing original bytes", () => {
  const raw = {title:"標題",slug:"test-html",content:" <p>原文</p> ",format:"html"};
  assert.equal(publishArticleSchema.parse(raw).content,raw.content);
  assert.equal(publishArticleSchema.parse(raw).format,"html");
  assert.ok(!publishArticleSchema.safeParse({...raw,format:"markdown"}).success);
  assert.equal(articleAuditAction("update_article",{id:1,format:"html",content:"abc"},"attempt"),
    "update_article:1:fields=content,format:sha256=ba7816bf8f01cfea");
});
test("audit actions allow only safe identifiers and hash original bytes", () => {
  const a = {slug: "test-slug", content: "abc"};
  for (const [outcome, id] of [["attempt", "pending"], ["failed", "none"]] as const) {
    assert.equal(articleAuditAction("publish_article", a, outcome), `publish_article:${id}:test-slug:sha256=ba7816bf8f01cfea`);
  }
  assert.equal(articleAuditAction("publish_article", a, "success", 12), "publish_article:12:test-slug:sha256=ba7816bf8f01cfea");
  assert.equal(articleAuditAction("publish_article", {slug: "BAD", content: 5}, "failed"), "publish_article:none:invalid:sha256=none");
  assert.equal(articleAuditAction("update_article", {id: 12, title: "秘密", published: false, content: "abc", unknown: "秘密", toString: "秘密"}, "attempt"),
    "update_article:12:fields=content,published,title:sha256=ba7816bf8f01cfea");
  for (const id of [-1, 0, 1.5, "12", null]) {
    assert.equal(articleAuditAction("update_article", {id}, "failed"), "update_article:invalid:fields=:sha256=none");
  }
  assert.equal(articleAuditAction("list_articles", a, "success"), "list_articles");
  assert.equal(publishArticleSchema.parse({...a, title: "test", content: " abc \n"}).content, " abc \n");
  assert.ok(!articleAuditAction("publish_article", {...a, content: "不能存進稽核的內文"}, "attempt").includes("不能存進稽核的內文"));
});

test("strict slug: lowercase single hyphens, length 3–100, digits unchanged", () => {
  for (const slug of ["abc", "test-mcp-publish-20261103", "123", "a".repeat(100)]) assert.equal(articleSlug.parse(slug), slug);
  for (const slug of ["AAa", "a b", "a/b", "-abc", "abc-", "a--b", "", "aa", "a".repeat(101), "中文"]) {
    assert.equal(articleSlug.safeParse(slug).success, false, slug);
  }
});
test("HTML removes active subtrees and all attributes; entities handled to fixed point", () => {
  for (const format of ["markdown", "html"] as const) {
  for (const payload of [
    '<script>alert(1)</script>', '<img src=x onerror="alert(1)">',
    '<a href="javascript:alert(1)">連結</a>',
    '&lt;script&gt;alert(1)&lt;/script&gt;',
    '&amp;lt;script&amp;gt;alert(1)&amp;lt;/script&amp;gt;',
    '&#x3c;script&#x3e;alert(1)&#x3c;/script&#x3e;',
    '<svg onload=alert(1)><text>惡意</text></svg>',
    '<style>惡意</style><iframe>惡意</iframe><object>惡意</object><embed>惡意</embed>',
    '<template><template>惡意</template>惡意</template><noscript>惡意</noscript><math>惡意</math>',
    '<img title=">" onerror="alert(1)">',
  ]) {
    const out = cleanArticleText("正常" + payload, format);
    assert.ok(out.startsWith("正常"));
    assert.doesNotMatch(out, /<|onerror|onload|javascript:|alert|惡意/i);
  }
  }
});
test("normal prose, comparisons, autolinks and generics survive extraction", () => {
  for (const format of ["markdown", "html"] as const) {
    for (const text of ["如果 a<b 那麼後面這段文字還在嗎", "x < y", "big data: 大數據", "保留 <!-- 未閉合的註解"]) {
      assert.equal(cleanArticleText(text, format), text);
    }
    assert.equal(cleanArticleText("請看 <https://noncodingai.com> 這個網址", format), "請看 https://noncodingai.com 這個網址");
    assert.equal(cleanArticleText("請看 <http://example.com> 網址", format), "請看 http://example.com 網址");
    assert.equal(cleanArticleText("data:text/html,evil data:image/png;base64,evil", format), "");
  }
  assert.equal(cleanArticleText("Python 的 List<int> 範例"), "Python 的 List<int> 範例");
  assert.equal(cleanArticleText("Map<String> 範例"), "Map<String> 範例");
  assert.equal(cleanArticleText("Python 的 List<int> 範例", "html"), "Python 的 List 範例");
});
test("plain text extraction preserves Markdown and rejects controls/protocol strings", () => {
  const md = "# 標題\n\n- **重點**\n[網址](https://example.com)";
  assert.equal(cleanArticleText(md), md);
  assert.equal(cleanArticleText("# Title\n\n    indented code\n\tmore code"), "# Title\n\n    indented code\n\tmore code");
  assert.equal(cleanArticleText("<p>第一段<br>第二行</p><div>第三段</div>"), "第一段\n第二行\n\n第三段");
  assert.equal(cleanArticleText("\0\t正常\u0007\n文字"), "正常\n文字");
  assert.doesNotMatch(cleanArticleText("javascript:alert(1) vbscript:evil data:text/plain,evil"), /javascript:|vbscript:|data:/);
  assert.equal(cleanArticleText("<script>nothing</script>"), "");
  assert.equal(cleanArticleText("A &amp; B &quot;C&quot;"), 'A & B "C"');
});
test("schemas reject unknown keys and invalid limits/types", () => {
  const valid = { title: "文章", content: "內容", slug: "abc" };
  assert.equal(publishArticleSchema.safeParse({ ...valid, published: false }).success, false);
  assert.equal(updateArticleSchema.safeParse({id: 1, unknown: 1}).success, false);
  assert.equal(publishArticleSchema.safeParse({...valid, content_format: "rich"}).success, false);
  for (const args of [{limit: 101}, {limit: 0}, {offset: -1}, {offset: 100001}, {unknown: true}]) {
    assert.equal(listArticlesSchema.safeParse(args).success, false);
  }
});
test("OAuth admin and sub_admin cannot discover or invoke article tools; admin-key metadata strict", async () => {
  for (const [clientId, role, allowed] of [["oauth-client", "admin", false], ["admin-key", "sub_admin", false], ["admin-key", "admin", true]] as const) {
    const server = createMcpServer({id: 1, role, clientId, scopes: ["orders:read", "articles:read", "articles:write"]});
    const client = new Client({name: "article-unit-tests", version: "1"});
    const [a,b] = InMemoryTransport.createLinkedPair();
    await server.connect(a);
    await client.connect(b);
    try {
      const result = await client.listTools();
      const articles = result.tools.filter(t => ["publish_article", "update_article", "list_articles"].includes(t.name));
      assert.equal(articles.length, allowed ? 3 : 0);
      if (allowed) for (const t of articles) {
        assert.equal(t.inputSchema.additionalProperties, false);
        assert.ok(Object.keys(t.inputSchema.properties ?? {}).length > 0);
      }
      else {
        const result = await client.callTool({name: "list_articles", arguments: {}});
        assert.equal(result.isError, true);
      }
    } finally { await client.close(); await server.close(); }
  }
});
