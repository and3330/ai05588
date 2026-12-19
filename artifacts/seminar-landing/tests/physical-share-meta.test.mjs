// Run after pnpm --filter @workspace/seminar-landing build.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const readBuilt = path => readFileSync(new URL(`../dist/public/${path}`, import.meta.url), "utf8");
const meta = (html, attribute, name) => {
  const matches = [...html.matchAll(new RegExp(`<meta\\s+${attribute}="${name}"\\s+content="([^"]*)"`, "g"))];
  assert.equal(matches.length, 1, `exactly one ${name}`);
  return matches[0][1];
};

test("主理人分享 HTML 不需執行 JavaScript 即有正確圖片與線上說明會文案", () => {
  const html = readBuilt("physical-classes/index.html");
  const bannerConfig = readFileSync(new URL("../src/config/physicalClassesBanner.ts", import.meta.url), "utf8");
  const banner = bannerConfig.match(/^\s*src:\s*"([^"]+)"/m)?.[1];
  assert.equal(banner, "/images/ai-super-staff-banner.webp");
  const shareImage = "https://noncodingai.com/images/ai-super-staff-banner.jpg";
  assert.equal(meta(html, "property", "og:image"), shareImage);
  assert.equal(meta(html, "name", "twitter:image"), shareImage);
  assert.match(meta(html, "property", "og:title"), /AI 超級員工/);
  const description = meta(html, "property", "og:description");
  assert.match(description, /免費參加 75 分鐘線上說明會/);
  assert.match(description, /線上直播或實體到場/);
  assert.doesNotMatch(description, /Zoom 中文直播/);
  assert.equal(meta(html, "name", "description"), description);
  assert.equal(meta(html, "name", "twitter:description"), description);
  assert.equal(meta(html, "property", "og:url"), "https://noncodingai.com/physical-classes/");
});

test("首頁分享維持 AI 大學與原本圖片", () => {
  const html = readBuilt("index.html");
  assert.match(meta(html, "property", "og:title"), /AI 大學/);
  assert.equal(meta(html, "property", "og:image"), "https://noncodingai.com/og-image.jpg");
});

test("AI 創業家課程與說明會分享摘要統一 75 分鐘", () => {
  for (const path of ["course/vibecoding/index.html", "seminar/index.html"]) {
    const html = readBuilt(path);
    assert.match(meta(html, "property", "og:title"), /AI 創業家/);
    assert.match(meta(html, "property", "og:description"), /75 分鐘線上說明會/);
    assert.doesNotMatch(html, /50\s*分鐘/);
  }
});
