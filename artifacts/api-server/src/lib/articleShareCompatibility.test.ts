import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { transformSync } from "esbuild";
import * as htmlTools from "./articleHtml";

test("legacy text article output matches baseline byte for byte, including Vimeo and escaped text, no CSP", async () => {
  const original = execFileSync("git",["show","bc934935:artifacts/api-server/src/routes/article-share.ts"],{encoding:"utf8"});
  const current = readFileSync(new URL("../routes/article-share.ts",import.meta.url),"utf8");
  async function render(source: string, format = "text") {
    const handlers = new Map<string, Function>();
    const row = {title:"舊版相容",content:"文字 a<b\nhttps://example.com/?a=1&b=2\nhttps://vimeo.com/123456789",category:"knowledge",contentFormat:"text",createdAt:new Date("2026-01-01T00:00:00Z"),updatedAt:new Date("2026-01-01T00:00:00Z")};
    const query: any = {select:()=>query,from:()=>query,where:()=>query,limit:async()=>[row]};
    row.contentFormat = format;
    const mockRequire = (name: string) => {
      if (name === "express") return {Router:()=>({get:(path:string,fn:Function)=>handlers.set(path,fn)})};
      if (name === "@workspace/db") return {db:query};
      if (name === "@workspace/db/schema") return {announcementsTable:{}};
      if (name === "drizzle-orm") return {eq:()=>0,and:()=>0,desc:()=>0};
      if (name.includes("articleHtml")) return htmlTools;
      throw new Error("Unexpected import "+name);
    };
    const code = transformSync(source,{loader:"ts",format:"cjs"}).code;
    new Function("require","module","exports",code)(mockRequire,{exports:{}},{});
    let output = ""; const headers: Record<string,string> = {};
    const res: any = {status:()=>res,set:(k:string,v:string)=>{headers[k]=v;return res;},send:(s:string)=>{output=s;return res;}};
    await handlers.get("/articles/:slug")!({params:{slug:"legacy-test"}},res);
    return {output,headers};
  }
  const baseline = await render(original), actual = await render(current);
  assert.equal(actual.output,baseline.output);
  assert.ok(actual.output.includes("a&lt;b") && actual.output.includes("player.vimeo.com/video/123456789"));
  assert.equal(actual.headers["Content-Security-Policy"],undefined);
  const rich = await render(current,"html");
  const markup = rich.output.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g,"");
  assert.ok(!/<script\b/i.test(markup));
  assert.ok(!/\s+on[a-z]+\s*=/i.test(markup));
  assert.ok(!markup.includes('src="/logo.png"'));
});
