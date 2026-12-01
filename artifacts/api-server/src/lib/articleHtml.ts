import sanitize from "sanitize-html";

const blocked = ["script", "style", "svg", "math", "object", "embed", "form", "input", "textarea", "select", "button", "template", "noscript", "meta", "link", "base"];
/** Comparison only: NEVER render this unfiltered serialization. */
function normalizeForComparison(raw: string) {
  return sanitize(raw.replace(/\r\n?/g, "\n"), {
    allowedTags: false, allowedAttributes: false, allowedSchemes: false,
    allowProtocolRelative: true, allowVulnerableTags: true,
    transformTags: { "*": (tagName, attrs) => {
      if (tagName === "iframe" && attrs.src) attrs.src = bunnyPlayerSrc(attrs.src);
      if (tagName === "a" && attrs.target) {
        attrs.target = "_blank"; attrs.rel = "noopener noreferrer nofollow";
      }
      return {tagName, attribs:Object.fromEntries(Object.entries(attrs).sort(([a],[b])=>a.localeCompare(b)))};
    }},
  }).trim();
}
export function articleContentRemoved(raw: string): boolean {
  return normalizeForComparison(raw) !== normalizeForComparison(sanitizeArticleHtml(raw));
}
function safeUrl(value: string, schemes: string[]) {
  if (/[\s\u0000-\u001f\u007f]/.test(value)) return false;
  try {
    const u = new URL(value);
    return schemes.includes(u.protocol) && !u.username && !u.password;
  } catch { return false; }
}
function video(value: string) {
  if (!safeUrl(value, ["https:"])) return false;
  const u = new URL(value);
  return !u.port && ["www.youtube.com", "youtube.com", "www.youtube-nocookie.com", "iframe.mediadelivery.net", "player.mediadelivery.net"].includes(u.hostname) && /^\/embed\/[^/]+/.test(u.pathname);
}
/** Bunny 舊播放器網域 2027/2/28 停用：已通過白名單的舊網域 src 只換主機，路徑與 query 照舊。 */
function bunnyPlayerSrc(value: string) {
  return video(value) ? value.replace(/^https:\/\/iframe\.mediadelivery\.net(?=\/)/i, "https://player.mediadelivery.net") : value;
}
export function sanitizeArticleHtml(raw: string): string {
  return sanitize(raw.replace(/\r\n?/g, "\n"), {
    allowedTags: ["p","br","h2","h3","h4","strong","b","em","i","u","s","blockquote","ul","ol","li","a","img","figure","figcaption","hr","code","pre","iframe"],
    allowedAttributes: { a: ["href","title","target","rel"], img: ["src","alt","title","width","height"], iframe: ["src","width","height","title","allow","allowfullscreen","frameborder"] },
    nonTextTags: blocked,
    allowedSchemes: ["https","http","mailto"],
    allowProtocolRelative: false,
    transformTags: {
      h1: "h2",
      a: (_tag, a) => {
        if (!safeUrl(a.href || "", ["https:","http:","mailto:"])) delete a.href;
        if (a.target) { a.target = "_blank"; a.rel = "noopener noreferrer nofollow"; }
        return { tagName: "a", attribs: a };
      },
      img: (_tag, a) => {
        if (!safeUrl(a.src || "", ["https:"])) delete a.src;
        for (const key of ["width","height"]) if (a[key] && !/^\d+$/.test(a[key])) delete a[key];
        return { tagName: "img", attribs: a };
      },
      iframe: (_tag, a) => {
        if (!video(a.src || "")) delete a.src;
        else a.src = bunnyPlayerSrc(a.src);
        if (a.allow) a.allow = a.allow.split(/[;\s]+/).filter(x => ["accelerometer","autoplay","clipboard-write","encrypted-media","gyroscope","picture-in-picture","fullscreen"].includes(x)).join("; ");
        return { tagName: "iframe", attribs: a };
      },
    },
    exclusiveFilter: frame => frame.tag === "iframe" && !frame.attribs.src,
  }).trim();
}
export function articleHtmlToText(raw: string): string {
  let plain = "";
  sanitize(sanitizeArticleHtml(raw), {
    allowedTags: [], allowedAttributes: {}, textFilter: text => { plain += text; return text; },
  });
  // textFilter sees escaped text; decode exactly once, never re-interpret markup.
  return plain.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (all, e: string) => {
    if (e[0] === "#") return String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2),16) : parseInt(e.slice(1),10));
    return ({amp:"&",lt:"<",gt:">",quot:'"',apos:"'",nbsp:" "} as Record<string,string>)[e.toLowerCase()] ?? all;
  }).replace(/\s+/g," ").trim();
}
export function validatedArticleHtml(raw: string) {
  const html = sanitizeArticleHtml(raw);
  if (html.length > 50000 || (!articleHtmlToText(html) && !/<(?:img[^>]+src|iframe[^>]+src)=/.test(html))) throw new Error("HTML 淨化後不可為空，且不得超過 50000 字元");
  return html;
}
export const articleCsp = "default-src 'self'; img-src https: data:; frame-src https://www.youtube.com https://youtube.com https://www.youtube-nocookie.com https://iframe.mediadelivery.net https://player.mediadelivery.net https://player.vimeo.com; script-src 'none'; style-src 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'";
