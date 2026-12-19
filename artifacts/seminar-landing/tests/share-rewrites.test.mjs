// 不需要先 build。檢查每個有自己分享預覽（或 noindex）的網址，正式站都會送出它自己的 HTML，而不是退回首頁那份。
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const config = read("vite.config.ts");
const section = (from, to) => config.slice(config.indexOf(from), config.indexOf(to));
const metaPaths = [...section("const ROUTE_META", "const NOINDEX_ROUTES").matchAll(/^\s{4}path: "([^"]+)"/gm)].map(m => m[1]);
const noindexPaths = [...section("const NOINDEX_ROUTES", "function escapeHtmlAttr").matchAll(/"(\/[^"]*)"/g)].map(m => m[1]);
const rewrites = [...read(".replit-artifact/artifact.toml").matchAll(/from = "([^"]+)"\s+to = "([^"]+)"/g)].map(m => ({ from: m[1], to: m[2] }));

test("每個有專屬 HTML 的網址都有 rewrite，而且排在萬用規則前面", () => {
  assert.ok(metaPaths.length >= 20 && noindexPaths.length >= 5, "讀不到路由清單，vite.config.ts 的格式可能變了");
  const catchAll = rewrites.findIndex(r => r.from === "/*");
  assert.ok(catchAll >= 0, "找不到萬用規則");
  for (const path of [...metaPaths, ...noindexPaths]) {
    for (const from of [path, `${path}/`]) {
      const index = rewrites.findIndex(r => r.from === from);
      assert.ok(index >= 0, `${from} 沒有 rewrite，分享預覽會變成首頁的`);
      assert.ok(index < catchAll, `${from} 的 rewrite 排在萬用規則後面，不會生效`);
      assert.equal(rewrites[index].to, `${path}/index.html`);
    }
  }
});

test("課程頁的分享預覽有自己的標題和圖", () => {
  const block = path => config.slice(config.indexOf(`path: "${path}"`), config.indexOf("},", config.indexOf(`path: "${path}"`)));
  assert.match(block("/course/vibecoding"), /AI 創業家/);
  assert.match(block("/course/vibecoding"), /ogImage:/);
  assert.match(block("/course/ai-starter"), /幼幼班/);
  assert.match(block("/course/ai-starter"), /og-ai-starter\.jpg/);
  assert.ok(readFileSync(new URL("../public/og-ai-starter.jpg", import.meta.url)).length > 10_000);
});
