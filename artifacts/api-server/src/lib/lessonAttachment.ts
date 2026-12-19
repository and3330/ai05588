/** Links are opened by the browser, never fetched server-side. */
export function lessonAttachmentError(content: { type: unknown; title: unknown; body: unknown }): string | null {
  if (content.type !== "attachment") return null;
  if (typeof content.title !== "string" || !content.title.trim() || content.title.length > 200) {
    return "請填寫附件名稱（最多 200 字）";
  }
  if (typeof content.body !== "string" || content.body.length > 4096) {
    return "請填寫有效的 HTTP 或 HTTPS 下載連結";
  }
  try {
    const url = new URL(content.body);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
      return "請填寫不含帳號密碼的 HTTP 或 HTTPS 下載連結";
    }
  } catch {
    return "請填寫有效的 HTTP 或 HTTPS 下載連結";
  }
  return null;
}
