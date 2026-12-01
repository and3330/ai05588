export type ContentFormat = "text" | "html";

export function isAllowedEmbed(src: string | null | undefined): boolean {
  if (!src) return false;
  try {
    const u = new URL(src);
    return u.protocol === "https:" && !u.username && !u.password && !u.port &&
      ["www.youtube.com","youtube.com","www.youtube-nocookie.com","iframe.mediadelivery.net","player.mediadelivery.net"].includes(u.hostname) && /^\/embed\/[^/]+/.test(u.pathname);
  } catch { return false; }
}

/** Converts a YouTube / Bunny Stream URL into an allowed embed URL, or null. */
export function toEmbedUrl(input: string): string | null {
  const url = input.trim();
  if (isAllowedEmbed(url)) {
    const u = new URL(url);
    if (u.hostname === "iframe.mediadelivery.net") return `https://player.mediadelivery.net${u.pathname}${u.search}`;
    return u.hostname.includes("youtube") ? `https://www.youtube-nocookie.com${u.pathname}${u.search}` : url;
  }
  const yt =
    url.match(/(?:youtube\.com\/watch\?(?:.*&)?v=|youtu\.be\/|youtube\.com\/(?:embed|shorts|live)\/|youtube-nocookie\.com\/embed\/)([\w-]{11})/);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`;
  const bunny = url.match(/(?:iframe|player)\.mediadelivery\.net\/(?:play|embed)\/(\d+)\/([\w-]+)/);
  if (bunny) return `https://player.mediadelivery.net/embed/${bunny[1]}/${bunny[2]}`;
  return null;
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function linkify(escaped: string): string {
  return escaped.replace(/(https?:\/\/[^\s<]+)/g, (m) => `<a href="${m}" target="_blank" rel="noopener noreferrer">${m}</a>`);
}

/** Plain text -> HTML: escape, split blank-line paragraphs, single newlines -> <br>, URLs -> links. */
export function textToHtml(text: string): string {
  const blocks = text.replace(/\r\n/g, "\n").split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  if (blocks.length === 0) return "";
  return blocks.map((b) => `<p>${linkify(escapeHtml(b)).replace(/\n/g, "<br>")}</p>`).join("\n");
}

/** HTML -> plain text (lossy). Embeds become their URL so nothing silently vanishes. */
export function htmlToText(html: string): string {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, "text/html");
  const root = doc.body.firstElementChild as HTMLElement | null;
  if (!root) return "";
  root.querySelectorAll("iframe").forEach((f) => f.replaceWith(doc.createTextNode(`\n${f.getAttribute("src") || ""}\n`)));
  root.querySelectorAll("img").forEach((i) => i.replaceWith(doc.createTextNode(`\n${i.getAttribute("src") || ""}\n`)));
  root.querySelectorAll("a").forEach((a) => {
    const href = a.getAttribute("href") || "";
    const label = a.textContent || "";
    a.replaceWith(doc.createTextNode(label && label !== href ? `${label} (${href})` : href));
  });
  root.querySelectorAll("br").forEach((b) => b.replaceWith(doc.createTextNode("\n")));
  root.querySelectorAll("li").forEach((li) => li.prepend(doc.createTextNode("- ")));
  const blocks = root.querySelectorAll("p,h1,h2,h3,h4,li,blockquote,div");
  blocks.forEach((b) => b.append(doc.createTextNode("\n\n")));
  return (root.textContent || "").replace(/\n{3,}/g, "\n\n").trim();
}

export function stripHtmlPreview(html: string): string {
  return html.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
}

/** Shared prose styles for sanitized announcement HTML (student view + admin preview). */
export const RICH_PROSE_CLASS = [
  "announcement-rich text-foreground leading-relaxed",
  "[&_h2]:text-xl [&_h2]:font-bold [&_h2]:mt-6 [&_h2]:mb-3",
  "[&_h3]:text-lg [&_h3]:font-bold [&_h3]:mt-5 [&_h3]:mb-2",
  "[&_p]:my-3 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:my-3 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:my-3 [&_li]:my-1",
  "[&_blockquote]:border-l-4 [&_blockquote]:border-primary/40 [&_blockquote]:pl-4 [&_blockquote]:text-muted-foreground [&_blockquote]:my-4",
  "[&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2 [&_a]:break-all",
  "[&_img]:max-w-full [&_img]:h-auto [&_img]:rounded-xl [&_img]:my-4 [&_img]:border [&_img]:border-border",
  "[&_iframe]:w-full [&_iframe]:aspect-video [&_iframe]:h-auto [&_iframe]:rounded-xl [&_iframe]:my-4 [&_iframe]:border [&_iframe]:border-border",
].join(" ");
