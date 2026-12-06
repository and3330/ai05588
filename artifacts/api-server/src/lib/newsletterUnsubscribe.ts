import { createHmac, timingSafeEqual } from "node:crypto";
import { getBaseUrl } from "./base-url";

/**
 * Unsubscribe links for newsletters.
 *
 * Each recipient gets a link signed with the server secret, so the link works
 * without logging in and nobody can unsubscribe someone else by guessing an id.
 * No table or column is needed: the token is the subscriber id plus its HMAC.
 */

const CONTEXT = "newsletter-unsubscribe:v1:";
export const UNSUBSCRIBE_PLACEHOLDER = "{{unsubscribe_url}}";

function secret(): string {
  return process.env.SESSION_SECRET || "dev-only-fallback-secret";
}

function mac(id: number): string {
  return createHmac("sha256", secret()).update(`${CONTEXT}${id}`).digest("base64url");
}

export function unsubscribeToken(subscriberId: number): string {
  return `${subscriberId}.${mac(subscriberId)}`;
}

/** Subscriber id when the token is genuine, otherwise null. */
export function verifyUnsubscribeToken(token: unknown): number | null {
  if (typeof token !== "string" || token.length > 200) return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const idStr = token.slice(0, dot);
  if (!/^[1-9]\d{0,9}$/.test(idStr)) return null;
  const id = Number(idStr);
  const given = Buffer.from(token.slice(dot + 1));
  const expected = Buffer.from(mac(id));
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  return id;
}

export function unsubscribeUrl(subscriberId: number): string {
  return `${getBaseUrl()}/api/newsletter/unsubscribe?t=${unsubscribeToken(subscriberId)}`;
}

/** Headers that give mail apps their own "unsubscribe" button (RFC 8058 one-click). */
export function unsubscribeHeaders(url: string): Record<string, string> {
  return {
    "List-Unsubscribe": `<${url}>`,
    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  };
}

function footer(url: string): string {
  return `
<div style="margin:32px auto 0;padding:16px 12px;border-top:1px solid #e5e7eb;max-width:600px;font-family:Arial,'PingFang TC','Microsoft JhengHei',sans-serif;font-size:12px;line-height:1.7;color:#9ca3af;text-align:center;">
  您收到這封信，是因為您曾在 AI大學|AI University 報名、註冊或購買課程。<br/>
  不想再收到電子報？<a href="${url}" style="color:#7c3aed;text-decoration:underline;">按這裡取消訂閱</a><br/>
  <span style="font-size:11px;">Don't want these emails? <a href="${url}" style="color:#7c3aed;text-decoration:underline;">Unsubscribe</a></span>
</div>`;
}

/**
 * Put this recipient's unsubscribe link into the newsletter.
 * A letter that uses {{unsubscribe_url}} gets the link there; any other letter
 * gets a standard footer, placed before </body> when there is one.
 */
export function withUnsubscribeLink(html: string, url: string): string {
  if (html.includes(UNSUBSCRIBE_PLACEHOLDER)) return html.split(UNSUBSCRIBE_PLACEHOLDER).join(url);
  const close = html.toLowerCase().lastIndexOf("</body>");
  if (close === -1) return html + footer(url);
  return html.slice(0, close) + footer(url) + html.slice(close);
}

type PageState = "confirm" | "done" | "invalid";

/** The small page a reader lands on. Nothing from the request is echoed except a verified token. */
export function unsubscribePage(state: PageState, token = ""): string {
  const body = state === "confirm"
    ? `<h1>取消訂閱電子報</h1>
       <p>按下面的按鈕後，我們就不會再寄電子報給您。<br/>課程開通、付款與發票這類必要通知不受影響。</p>
       <form method="post" action="/api/newsletter/unsubscribe?t=${encodeURIComponent(token)}">
         <button type="submit">確認取消訂閱</button>
       </form>
       <p class="en">Press the button to stop receiving our newsletter.</p>`
    : state === "done"
      ? `<h1>已取消訂閱</h1>
         <p>我們不會再寄電子報給您。<br/>課程開通、付款與發票這類必要通知仍會照常寄送。</p>
         <p>如果是不小心按到，請透過 <a href="https://lin.ee/xTi1XBz">官方 LINE</a> 告訴我們，我們幫您恢復。</p>
         <p class="en">You have been unsubscribed.</p>`
      : `<h1>這個連結無法使用</h1>
         <p>連結可能不完整。請從信件裡重新點一次，或透過 <a href="https://lin.ee/xTi1XBz">官方 LINE</a> 告訴我們要取消訂閱。</p>
         <p class="en">This unsubscribe link is not valid.</p>`;
  return `<!doctype html>
<html lang="zh-Hant"><head><meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<meta name="robots" content="noindex,nofollow"/>
<title>取消訂閱｜AI大學</title>
<style>
body{margin:0;background:#f9fafb;font-family:-apple-system,"PingFang TC","Microsoft JhengHei",Arial,sans-serif;color:#111827}
main{max-width:440px;margin:12vh auto 0;padding:32px 24px;background:#fff;border:1px solid #e5e7eb;border-radius:12px;text-align:center}
h1{font-size:22px;margin:0 0 16px}p{font-size:15px;line-height:1.8;color:#4b5563;margin:0 0 16px}
button{font-size:16px;padding:12px 28px;border:0;border-radius:8px;background:#7c3aed;color:#fff;cursor:pointer}
a{color:#7c3aed}.en{font-size:12px;color:#9ca3af;margin-top:20px}
</style></head><body><main>${body}</main></body></html>`;
}
