import { test } from "node:test";
import assert from "node:assert/strict";
import { sanitizeArticleHtml as clean, articleHtmlToText, validatedArticleHtml, articleContentRemoved } from "./articleHtml";
test("substantive removal ignores serialization and enforced link rel",()=>{
  assert.equal(articleContentRemoved('<img src="https://x">'),false);
  assert.equal(articleContentRemoved("<a target='_blank' href='https://x' rel='noopener'>X</a>"),false);
  for (const raw of ['<script>x</script>','<img src="https://x" onerror="x">','<iframe src="https://evil.com/embed/x"></iframe>']) assert.equal(articleContentRemoved(raw),true);
});
test("HTML whitelist removes active payloads and unsafe URLs", () => {
  for (const attack of [
    '<script>BAD</script>','<ScRiPt>BAD</ScRiPt>','<svg onload="BAD"><script>BAD</script></svg>',
    '<style>BAD</style>','<math>BAD</math>','<form>BAD<input></form>',
    '<base href="https://evil.com"><meta http-equiv="refresh" content="BAD">',
    '<!--BAD--><![CDATA[<script>BAD</script>]]>',
  ]) assert.ok(!clean(`<p>正常</p>${attack}`).includes("BAD"), attack);
  for (const href of ["javascript:alert(1)", "JaVaScRiPt:alert(1)", "&#106;avascript:alert(1)", "java\tscript:alert(1)", " javascript:alert(1)", "data:text/html,x", "vbscript:foo", "//evil.com", "/relative"]) {
    assert.ok(!clean(`<a href="${href}">文字</a>`).includes("href="), href);
  }
  assert.equal(clean('<IMG SRC=x OnErRoR=alert(1) style="expression(x)">'), "<img />");
  const image = clean('<img src="https://example.com/x.png" width="42" height="50%" class="bad" id="bad" style="expression(x)" srcset="bad" onerror="bad">');
  assert.equal(image,'<img src="https://example.com/x.png" width="42" />');
  assert.equal(clean('<p>A\r\nB</p>'),'<p>A\nB</p>');
});
test("iframe host/path checks and idempotence", () => {
  for (const src of ["https://evil.com/embed/a","https://youtube.com.evil.com/embed/a","http://youtube.com/embed/a","https://youtube.com/watch?v=a","//youtube.com/embed/a","https://x@youtube.com/embed/a"]) assert.equal(clean(`<iframe src="${src}"></iframe>`),"");
  for (const host of ["www.youtube.com","youtube.com","www.youtube-nocookie.com","iframe.mediadelivery.net","player.mediadelivery.net"]) {
    const html = clean(`<h1>T</h1><iframe src="https://${host}/embed/a" allow="autoplay; evil; fullscreen"></iframe><a href="https://example.com" target="foo">x</a>`);
    assert.ok(html.includes("<h2>T</h2>") && html.includes("<iframe"));
    assert.ok(html.includes('rel="noopener noreferrer nofollow"'));
    assert.ok(!html.includes("evil"));
    assert.equal(clean(html), html);
  }
});
test("Bunny 舊播放器網域改寫成新網域，只換主機", () => {
  assert.equal(
    clean('<iframe src="https://iframe.mediadelivery.net/embed/123/abc-def?autoplay=true&amp;token=FAKE&amp;expires=1"></iframe>'),
    '<iframe src="https://player.mediadelivery.net/embed/123/abc-def?autoplay=true&amp;token=FAKE&amp;expires=1"></iframe>',
  );
  const kept = '<iframe src="https://player.mediadelivery.net/embed/123/abc-def?t=5"></iframe>';
  assert.equal(clean(kept), kept);
  const rewritten = clean('<iframe src="https://iframe.mediadelivery.net/embed/123/abc"></iframe>');
  assert.equal(clean(rewritten), rewritten);
  const youtube = '<iframe src="https://www.youtube-nocookie.com/embed/a"></iframe>';
  assert.equal(clean(youtube), youtube);
  for (const src of [
    "https://evil.com/embed/123/abc","https://iframe.mediadelivery.net.evil.com/embed/123/abc","https://player.mediadelivery.net.evil.com/embed/123/abc",
    "https://video.mediadelivery.net/embed/123/abc","https://evil.com/https://iframe.mediadelivery.net/embed/123/abc",
    "http://iframe.mediadelivery.net/embed/123/abc","https://iframe.mediadelivery.net/play/123/abc","https://iframe.mediadelivery.net:8443/embed/123/abc","https://x@iframe.mediadelivery.net/embed/123/abc",
  ]) assert.equal(clean(`<iframe src="${src}"></iframe>`), "", src);
  // 換網域不算「內容被移除」
  assert.equal(articleContentRemoved('<iframe src="https://iframe.mediadelivery.net/embed/123/abc"></iframe>'), false);
  assert.equal(articleContentRemoved('<iframe src="https://player.mediadelivery.net/embed/123/abc"></iframe>'), false);
});
test("summaries decode once and empty/oversized content rejected", () => {
  assert.equal(articleHtmlToText("<p>A &amp; B &amp;amp; C</p>"), "A & B &amp; C");
  assert.throws(() => validatedArticleHtml("<script>x</script>"));
  assert.throws(() => validatedArticleHtml("字".repeat(50001)));
  assert.equal(validatedArticleHtml('<img src="https://example.com/a.png">'),'<img src="https://example.com/a.png" />');
  const x = clean('<scr<script>ipt>alert(1)</scr<script>ipt><p style="color:red">ok</p>');
  assert.equal(clean(x),x);
  assert.ok(!x.includes("<script") && !x.includes("style="));
});
