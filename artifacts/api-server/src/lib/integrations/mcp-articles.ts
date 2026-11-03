import { z } from "zod";
import { pool } from "@workspace/db";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { McpActor } from "./mcp-tools";
import { audit, hash, IntegrationError } from "./security";
import { validatedArticleHtml, articleContentRemoved } from "../articleHtml";

export const articleSlug = z.string().min(3).max(100)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "slug 格式不合法");
const format = z.enum(["markdown", "html"]);
const category = z.enum(["announcement", "knowledge"]);
const title = z.string().trim().min(1).max(200);
// Preserve caller bytes through SDK validation; trimming happens only at storage.
const content = z.string().refine(v => v.trim().length >= 1, "內文不可為空");
export const publishArticleSchema = z.object({
  title, content, slug: articleSlug, content_format: format.optional(), format: z.enum(["text","html"]).optional(),
  category: category.default("knowledge"), pinned: z.boolean().default(false),
}).strict();
export const updateArticleSchema = z.object({
  id: z.number().int().positive().max(2147483647),
  title: title.optional(), content: content.optional(), slug: articleSlug.optional(),
  content_format: format.optional(), category: category.optional(),
  format: z.enum(["text","html"]).optional(),
  pinned: z.boolean().optional(), published: z.boolean().optional(), shareable: z.boolean().optional(),
}).strict();
export const listArticlesSchema = z.object({
  limit: z.number().int().min(1).max(100).default(25),
  offset: z.number().int().min(0).max(100000).default(0), slug: articleSlug.optional(),
}).strict();

const entities: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  colon: ":", tab: "\t", newline: "\n", sol: "/", equals: "=",
  ndash: "–", mdash: "—", hellip: "…", copy: "©", reg: "®",
  lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", bull: "•",
};
function decodeEntities(s: string) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name: string) => {
    if (name[0] !== "#") return entities[name.toLowerCase()] ?? whole;
    const n = name[1].toLowerCase() === "x" ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
    return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : "";
  });
}
const unsafe = new Set(["script", "style", "iframe", "object", "embed", "template", "noscript", "svg", "math"]);
const blocks = new Set(["br", "p", "div", "li", "h1", "h2", "h3", "h4", "h5", "h6", "tr", "section", "article", "ul", "ol", "table", "hr"]);
const htmlElements = new Set(`html head body title base link meta style script noscript template slot
  address article aside footer header h1 h2 h3 h4 h5 h6 hgroup main nav section search
  blockquote div dl dt dd figure figcaption hr li menu ol p pre ul a abbr b bdi bdo
  br cite code data dfn em i kbd mark q rp rt ruby s samp small span strong sub sup
  time u var wbr area audio img map track video embed iframe object picture portal
  source canvas svg math del ins caption col colgroup table tbody td tfoot th thead tr
  button datalist fieldset form input label legend meter optgroup option output progress
  select textarea details dialog summary frame frameset marquee acronym applet basefont
  big center dir font noframes param strike tt`.split(/\s+/));
type ContentFormat = "markdown" | "html";
// Text extraction only, NOT an HTML renderer/sanitizer. All consumers must escape.
// Quote-aware tag scanning discards attributes and suppresses unsafe subtrees.
function stripTags(s: string, format: ContentFormat) {
  const tags = /<!--[\s\S]*?-->|<![A-Z][^>]*>|<\/?([a-z][a-z0-9:-]*)\b(?:[^"'<>]|"[^"]*"|'[^']*')*>/gi;
  let out = "", cursor = 0;
  const stack: string[] = [];
  for (const match of s.matchAll(tags)) {
    if (!stack.length) out += s.slice(cursor, match.index);
    const name = (match[1] ?? "").toLowerCase();
    if (format === "markdown" && name && !htmlElements.has(name) && !unsafe.has(name)) {
      if (!stack.length) out += match[0];
      cursor = match.index! + match[0].length;
      continue;
    }
    const closing = /^<\//.test(match[0]);
    if (unsafe.has(name)) {
      if (closing) {
        const index = stack.lastIndexOf(name);
        if (index >= 0) stack.splice(index);
      } else if (!/\/>$/.test(match[0])) stack.push(name);
    }
    if (!stack.length && blocks.has(name)) out += "\n";
    cursor = match.index! + match[0].length;
  }
  if (!stack.length) out += s.slice(cursor);
  return out;
}
export function cleanArticleText(raw: string, format: ContentFormat = "markdown"): string {
  let text = raw.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/g, "");
  // Every changing pass removes tags or shortens entities; fixed point handles nested encoding.
  for (;;) {
    const next = stripTags(decodeEntities(text).replace(/<(https?:\/\/[^\s<>]+)>/gi, "$1"), format)
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/g, "")
      .replace(/(?:javascript|vbscript):[^\s<>"']*|data:[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]+[^\s<>"']*/gi, "");
    if (next === text) break;
    text = next;
  }
  return text.replace(/\n(?:[ \t]*\n){2,}/g, "\n\n").trim();
}
function cleaned(raw: string, max: number, format: ContentFormat = "markdown") {
  const value = cleanArticleText(raw, format);
  if (!value || value.length > max) throw new IntegrationError(400, "清理後的標題或內文為空，或超過長度限制");
  return value;
}
const columns = "id,title,slug,category,pinned,published,shareable,created_at,updated_at,content_format AS format";
function storedArticleContent(raw: string, target: string, legacy?: ContentFormat) {
  if (target === "html") {
    if (legacy !== undefined) throw new IntegrationError(400, "html 不可同時帶 content_format");
    try { return validatedArticleHtml(raw); } catch (e) { throw new IntegrationError(400,(e as Error).message); }
  }
  if (raw.trim().length > 20000) throw new IntegrationError(400,"內文長度須為 1–20000");
  return cleaned(raw,20000,legacy ?? "markdown");
}
export function articleAuditAction(name: string, raw: unknown, outcome: "attempt" | "success" | "failed", articleId?: number): string {
  if (name === "list_articles") return name;
  const a = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  const digest = typeof a.content === "string" ? hash(a.content).slice(0, 16) : "none";
  if (name === "publish_article") {
    const id = articleId ?? (outcome === "attempt" ? "pending" : "none");
    return `${name}:${id}:${articleSlug.safeParse(a.slug).success ? a.slug : "invalid"}:sha256=${digest}`;
  }
  const id = articleId ?? (typeof a.id === "number" && Number.isSafeInteger(a.id) && a.id > 0 ? a.id : "invalid");
  const fields = Object.keys(a).filter(k => k !== "id" && Object.hasOwn(updateArticleSchema.shape, k)).sort().join(",");
  return `${name}:${id}:fields=${fields}:sha256=${digest}`;
}
function publicUrl(row: { published: boolean; shareable: boolean; slug: string | null }) {
  return row.published && row.shareable && row.slug
    ? `https://noncodingai.com/articles/${encodeURIComponent(row.slug)}` : null;
}
function isUniqueError(error: unknown): boolean {
  let e = error;
  const seen = new Set();
  while (e && typeof e === "object" && !seen.has(e)) {
    seen.add(e);
    if ("code" in e && e.code === "23505") return true;
    e = "cause" in e ? e.cause : undefined;
  }
  return false;
}
async function writeArticle(user: McpActor, name: string, input: Record<string, unknown>) {
  const conn = await pool.connect();
  try {
    await conn.query("BEGIN");
    let row;
    let storedContent: string | null = null;
    if (name === "publish_article") {
      const a = publishArticleSchema.parse(input);
      storedContent = storedArticleContent(a.content, a.format ?? "text", a.content_format);
      const result = await conn.query(`INSERT INTO announcements(title,content,slug,category,pinned,published,shareable,content_format)
        VALUES($1,$2,$3,$4,$5,true,true,$6) ON CONFLICT (slug) DO NOTHING RETURNING ${columns}`,
      [cleaned(a.title, 200), storedContent, a.slug, a.category, a.pinned, a.format ?? "text"]);
      row = result.rows[0];
      if (!row) throw new IntegrationError(409, "slug 已存在");
    } else {
      const a = updateArticleSchema.parse(input);
      const currentRow = (await conn.query("SELECT content,content_format FROM announcements WHERE id=$1 FOR UPDATE",[a.id])).rows[0];
      if (!currentRow) throw new IntegrationError(404,"找不到文章");
      const targetFormat = a.format ?? currentRow.content_format;
      if (a.format && a.format !== currentRow.content_format && a.content === undefined) throw new IntegrationError(400,"變更 format 時必須同時提供 content");
      if (targetFormat === "html" && a.content_format !== undefined) throw new IntegrationError(400,"html 不可同時帶 content_format");
      if (Object.keys(a).length <= 1) throw new IntegrationError(400, "至少提供一個更新欄位");
      const entries = Object.entries(a).filter(([key]) => key !== "id" && key !== "content_format");
      // content_format alone is a valid option; re-clean the stored plain text without adding a column.
      if (a.content_format && a.content === undefined) {
        const current = await conn.query("SELECT content FROM announcements WHERE id=$1 FOR UPDATE", [a.id]);
        if (!current.rows[0]) throw new IntegrationError(404, "找不到文章");
        entries.push(["content", current.rows[0].content]);
      }
      const args = entries.map(([key, value]) => key === "title" ? cleaned(value as string,200) : key === "content"
        ? storedArticleContent(value as string,targetFormat,a.content_format) : value);
      const setters = entries.map(([key], i) => `${key === "format" ? "content_format" : key}=$${i + 1}`);
      const contentIndex = entries.findIndex(([key]) => key === "content");
      if (contentIndex >= 0) storedContent = args[contentIndex] as string;
      // Column names come ONLY from the strict schema above, never arbitrary input.
      const result = await conn.query(`UPDATE announcements SET ${[...setters, "updated_at=now()"].join(",")}
        WHERE id=$${args.length + 1} RETURNING ${columns}`, [...args, a.id]);
      row = result.rows[0];
      if (!row) throw new IntegrationError(404, "找不到文章");
    }
    await conn.query("INSERT INTO integration_audit(user_id,client_id,action,outcome) VALUES($1,$2,$3,'success')", [user.id, user.clientId, articleAuditAction(name, input, "success", row.id)]);
    await conn.query("COMMIT");
    const rawHash = typeof input.content === "string" ? hash(input.content) : null;
    const storedHash = storedContent === null ? null : hash(storedContent);
    const hashes = { content_removed_by_sanitizer: row.format === "html" && typeof input.content === "string" ? articleContentRemoved(input.content) : null, content_sha256: rawHash, stored_content_sha256: storedHash,
      content_changed_by_cleaning: rawHash === null ? null : rawHash !== storedHash };
    if (name === "publish_article") return { id: row.id, slug: row.slug, published: row.published, shareable: row.shareable, public_url: publicUrl(row), ...hashes };
    const { created_at: _created, ...data } = row;
    return { ...data, public_url: publicUrl(row), ...hashes };
  } catch (e) {
    await conn.query("ROLLBACK");
    if (isUniqueError(e)) throw new IntegrationError(409, "slug 已存在");
    throw e;
  } finally { conn.release(); }
}

export function registerArticleTools(server: McpServer, user: McpActor) {
  if (user.clientId !== "admin-key" || user.role !== "admin") return;
  function register(name: string, schema: z.AnyZodObject, write: boolean) {
    // SDK validates before invoking the handler. Decorate this per-server schema instance
    // so rejected inputs ALSO receive attempt/failed; retain its strict JSON schema metadata.
    const local = schema.extend({}).strict();
    const parse = local.safeParseAsync.bind(local);
    local.safeParseAsync = async (data, params) => {
      await audit(user.id, user.clientId, articleAuditAction(name, data, "attempt"), "attempt");
      const result = await parse(data, params);
      if (!result.success) await audit(user.id, user.clientId, articleAuditAction(name, data, "failed"), "failed");
      return result;
    };
    server.registerTool(name, {
      description: "除馬丁（行銷副總）外禁止呼叫；只發老闆審過的文稿，並先記核准紀錄。" +
        (write ? `管理金鑰專用：${name === "publish_article" ? "發布" : "更新"}text／html 文章；不回傳內文或使用者資料。` : "管理金鑰專用：分頁查詢文章，不含內文或使用者資料。"),
      inputSchema: local,
      annotations: { readOnlyHint: !write, destructiveHint: false, idempotentHint: !write, openWorldHint: false },
    }, async (args) => {
      try {
        let data;
        if (write) data = await writeArticle(user, name, args);
        else {
          const a = listArticlesSchema.parse(args);
          data = (await pool.query(`SELECT ${columns} FROM announcements
            WHERE ($1::text IS NULL OR slug=$1) ORDER BY id DESC LIMIT $2 OFFSET $3`, [a.slug ?? null, a.limit, a.offset])).rows.map(row => ({
              ...row, content_sha256: null, stored_content_sha256: null, content_changed_by_cleaning: null,
            }));
          await audit(user.id, user.clientId, name, "success");
        }
        return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
      } catch (e) {
        await audit(user.id, user.clientId, articleAuditAction(name, args, "failed"), "failed");
        return { isError: true, content: [{ type: "text" as const, text: JSON.stringify({
          status: e instanceof IntegrationError ? e.status : 500,
          message: e instanceof IntegrationError ? e.message : "文章操作失敗",
        }) }] };
      }
    });
  }
  register("publish_article", publishArticleSchema, true);
  register("update_article", updateArticleSchema, true);
  register("list_articles", listArticlesSchema, false);
}
