// 不需要先 build。檢查放進 HTML 給 AI／搜尋引擎讀的文字：只留內容、一般訪客看不到、網站地圖有列到。
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { injectReadableHtml, readableHtml } from "../prerenderText.ts";

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("只留下文字、標題、連結與圖片說明", () => {
  const html = readableHtml(`<div class="a" style="opacity:0"><script>x()</script><style>.a{}</style><h1 class="b">課程 &amp; 老師</h1>
    <svg viewBox="0 0 1 1"><title>icon</title></svg><button onclick="x()">報名</button><a class="c" href="/course/ai-starter">幼幼班</a>
    <img src="/a.webp" alt="上課地點" class="d"/><img src="/b.webp" alt=""/><div></div></div>`);
  assert.equal(html.replace(/\s+/g, " "), '<div><h1>課程 &amp; 老師</h1> 報名 <a href="/course/ai-starter">幼幼班</a> <img loading="lazy" alt="上課地點" src="/a.webp"> </div>');
});

test("有 JavaScript 的瀏覽器在畫面出現前就藏起來，且內容裡的 $ 不會被改掉", () => {
  const out = injectReadableHtml('<html><head></head><body><div id="root"></div></body></html>', "NT$& $1,500");
  assert.ok(out.includes('<div id="root"><div id="page-text">NT$& $1,500</div></div>'));
  assert.ok(out.indexOf("#page-text{display:none}") < out.indexOf("<body>"));
  assert.throws(() => injectReadableHtml("<head></head>", "x"));
});

test("有文字版的頁面都有自己的標題，也都在網站地圖和 llms.txt", () => {
  const entry = read("src/entry-prerender.tsx"), config = read("vite.config.ts"), sitemap = read("public/sitemap.xml"), llms = read("public/llms.txt");
  const paths = [...entry.matchAll(/^  "(\/[^"]*)": \w+,/gm)].map(m => m[1]);
  assert.ok(paths.length >= 9 && paths.includes("/course/ai-starter") && paths.includes("/course/vibecoding"));
  for (const path of paths) {
    const url = `https://noncodingai.com${path === "/" ? "/" : `${path}/`}`;
    if (path !== "/") assert.ok(config.includes(`path: "${path}"`), `${path} 沒有自己的標題`);
    assert.ok(sitemap.includes(`<loc>${url}</loc>`), `${path} 不在 sitemap.xml`);
    assert.ok(llms.includes(`(${url})`), `${path} 不在 llms.txt`);
  }
});
