import test from "node:test";
import assert from "node:assert/strict";
import {
  unsubscribeHeaders, unsubscribePage, unsubscribeToken, unsubscribeUrl,
  verifyUnsubscribeToken, withUnsubscribeLink,
} from "./newsletterUnsubscribe";

test("a token only verifies for the subscriber it was made for", () => {
  const token = unsubscribeToken(42);
  assert.equal(verifyUnsubscribeToken(token), 42);
  const [, mac] = token.split(".");
  assert.equal(verifyUnsubscribeToken(`43.${mac}`), null);
  assert.equal(verifyUnsubscribeToken(`42.${mac.slice(0, -1)}x`), null);
});

test("malformed tokens are refused", () => {
  for (const bad of [undefined, null, 42, "", "42", ".abc", "0.abc", "-1.abc", "1e3.abc", "42.", ["42.x"], "9".repeat(300)]) {
    assert.equal(verifyUnsubscribeToken(bad), null);
  }
});

test("a different server secret invalidates old tokens", () => {
  const prev = process.env.SESSION_SECRET;
  try {
    process.env.SESSION_SECRET = "secret-one";
    const token = unsubscribeToken(7);
    process.env.SESSION_SECRET = "secret-two";
    assert.equal(verifyUnsubscribeToken(token), null);
  } finally {
    if (prev === undefined) delete process.env.SESSION_SECRET; else process.env.SESSION_SECRET = prev;
  }
});

test("the link points at this site's public unsubscribe endpoint", () => {
  const prev = process.env.SITE_BASE_URL;
  try {
    process.env.SITE_BASE_URL = "https://example.test/";
    const url = unsubscribeUrl(5);
    assert.ok(url.startsWith("https://example.test/api/newsletter/unsubscribe?t=5."));
    assert.equal(verifyUnsubscribeToken(new URL(url).searchParams.get("t")), 5);
  } finally {
    if (prev === undefined) delete process.env.SITE_BASE_URL; else process.env.SITE_BASE_URL = prev;
  }
});

test("mail apps get the one-click headers", () => {
  assert.deepEqual(unsubscribeHeaders("https://x.test/u"), {
    "List-Unsubscribe": "<https://x.test/u>",
    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  });
});

test("the footer goes before </body>, or at the end when there is none", () => {
  const url = "https://x.test/u?t=1.abc";
  const full = withUnsubscribeLink("<html><body><p>hi</p></BODY></html>", url);
  assert.ok(full.indexOf(url) < full.indexOf("</BODY>"));
  assert.ok(full.includes("取消訂閱"));
  const bare = withUnsubscribeLink("<p>hi</p>", url);
  assert.ok(bare.startsWith("<p>hi</p>") && bare.includes(url));
});

test("a letter with its own placeholder gets the link there and no extra footer", () => {
  const url = "https://x.test/u?t=1.abc";
  const out = withUnsubscribeLink('<a href="{{unsubscribe_url}}">退訂</a> {{unsubscribe_url}}', url);
  assert.equal(out, `<a href="${url}">退訂</a> ${url}`);
});

test("the confirm page posts back the token; other pages carry none", () => {
  const token = unsubscribeToken(9);
  const confirm = unsubscribePage("confirm", token);
  assert.ok(confirm.includes(`action="/api/newsletter/unsubscribe?t=${encodeURIComponent(token)}"`));
  assert.ok(confirm.includes('method="post"'));
  assert.ok(!unsubscribePage("done").includes("<form"));
  assert.ok(!unsubscribePage("invalid").includes("<form"));
});
