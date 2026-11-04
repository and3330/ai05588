import { test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { pool } from "@workspace/db";
import adminRouter, { requireAdmin } from "../routes/admin";
import { handleArticleImageUpload } from "../routes/article-image-upload-handler";
import articleRouter from "../routes/article-share";

test("development admin preview, CRUD format inheritance, validation and image authentication", async () => {
  assert.equal(process.env.NODE_ENV,"development");
  assert.equal((await pool.query("select current_database() as name")).rows[0].name,"heliumdb");
  const admin = (await pool.query("select id from users where role='admin' order by id limit 1")).rows[0];
  assert.ok(admin);
  // Test-only loopback app: existing admin identity, no auth changes to real app.
  const app = express();
  app.use((req,_res,next) => { (req as any).session = {userId: req.headers["x-test-admin"] ? admin.id : undefined}; next(); });
  app.post("/api/admin/announcements/images",requireAdmin,express.raw({type:()=>true,limit:"5mb"}),handleArticleImageUpload);
  app.use(express.json({limit:"50mb"}));
  app.use("/api",adminRouter);
  app.use(articleRouter);
  const server = app.listen(0,"127.0.0.1");
  await new Promise<void>(r=>server.once("listening",r));
  const base = `http://127.0.0.1:${(server.address() as any).port}`;
  const slug = `test-admin-rich-${Date.now()}`;
  let id: number | undefined;
  async function request(path: string, body: unknown, method="POST") {
    const response = await fetch(`${base}/api/admin/announcements${path}`,{method,headers:{"content-type":"application/json","x-test-admin":"yes"},body:JSON.stringify(body)});
    return {status:response.status,data:await response.json() as Record<string, any>};
  }
  try {
    assert.equal((await fetch(`${base}/api/admin/announcements/images`,{method:"POST"})).status,401);
    const preview = await request("/preview",{content:"<p>Hi</p><script>BAD</script>"});
    assert.equal(preview.status,200); assert.deepEqual(preview.data,{content:"<p>Hi</p>",changed:true});
    const large = await request("/preview",{content:`<p>${"中".repeat(49990)}</p>`});
    assert.equal(large.status,200,"50000 字元中文 HTML 不受預設小型 body limit 擋住");
    const invalidImage = await fetch(`${base}/api/admin/announcements/images`,{method:"POST",headers:{"content-type":"image/png","x-test-admin":"yes"},body:"<svg></svg>"});
    assert.equal(invalidImage.status,400);
    const created = await request("",{title:"Test",content:"<p>Hi</p><script>BAD</script>",contentFormat:"html",slug,published:false});
    assert.equal(created.status,200); id=created.data.id;
    assert.equal(created.data.contentFormat,"html"); assert.equal(created.data.content,"<p>Hi</p>");
    const updated = await request(`/${id}`,{content:"<h1>Changed</h1><img src=x onerror=BAD>"},"PUT");
    assert.equal(updated.status,200); assert.equal(updated.data.contentFormat,"html");
    assert.ok(updated.data.content.includes("<h2>Changed</h2>") && !updated.data.content.includes("onerror"));
    assert.equal((await request(`/${id}`,{contentFormat:"evil"},"PUT")).status,400);
    assert.equal((await request("/preview",{content:"<script>x</script>"})).status,400);
    // A knowledge draft without a manually entered URL can be made public in one save.
    await request(`/${id}`,{category:"knowledge",slug:null,shareable:false},"PUT");
    const shared = await request(`/${id}`,{shareable:true},"PUT");
    const generatedSlug = shared.data.slug;
    assert.match(generatedSlug,/^knowledge-[a-f0-9-]+$/);
    // Restore the cleanup slug even if a later assertion fails.
    try {
      assert.equal((await fetch(`${base}/articles/${generatedSlug}`)).status,404);
      assert.ok(!(await (await fetch(`${base}/articles`)).text()).includes(generatedSlug));
      await request(`/${id}`,{published:true},"PUT");
      assert.equal((await fetch(`${base}/articles/${generatedSlug}`)).status,200);
      assert.ok((await (await fetch(`${base}/articles`)).text()).includes(generatedSlug));
      assert.ok((await (await fetch(`${base}/articles/sitemap.xml`)).text()).includes(generatedSlug));
      await request(`/${id}`,{category:"announcement"},"PUT");
      assert.ok(!(await (await fetch(`${base}/articles`)).text()).includes(generatedSlug));
      await request(`/${id}`,{category:"knowledge",shareable:false},"PUT");
      assert.ok(!(await (await fetch(`${base}/articles`)).text()).includes(generatedSlug));
      assert.equal((await fetch(`${base}/articles/${generatedSlug}`)).status,404);
      const restored = await request(`/${id}`,{shareable:true},"PUT");
      assert.equal(restored.data.slug,generatedSlug);
    } finally {
      await request(`/${id}`,{slug,shareable:false,published:false},"PUT");
    }
  } finally {
    if (id) await pool.query("delete from announcements where id=$1 and slug=$2",[id,slug]);
    await new Promise<void>((r,e)=>server.close(err=>err?e(err):r()));
    await pool.end();
  }
});
