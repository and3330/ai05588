/** Turns a rendered page into plain, readable HTML for crawlers: words, headings, links and image descriptions only. */

const DROPPED = "script|style|svg|iframe|video|audio|noscript|template|canvas|select|textarea|object";
/** Replaced by a space: they only hold text, or cannot work without JavaScript. */
const UNWRAPPED = "button|form|label|input|link|meta|source|picture";

export function readableHtml(rendered: string): string {
  let html = rendered
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(new RegExp(`<(${DROPPED})\\b[^>]*>[\\s\\S]*?</\\1>`, "gi"), "")
    .replace(new RegExp(`</?(?:${UNWRAPPED})\\b[^>]*>`, "gi"), " ")
    // Keep where links go and what pictures show; drop classes, inline styles, handlers and the rest.
    .replace(/<([a-z][a-z0-9]*)\b((?:\s+[^\s=>\/]+(?:="[^"]*")?)*)\s*\/?>/gi, (_tag, name: string, attributes: string) => {
      const read = (key: string) => new RegExp(`\\s${key}="([^"]*)"`, "i").exec(attributes)?.[1];
      if (name === "a") { const href = read("href"); return href && !/^(javascript|data):/i.test(href) ? `<a href="${href}">` : "<a>"; }
      if (name === "img") {
        const alt = read("alt"), src = read("src");
        // Lazy, so a browser never downloads a picture for this hidden copy.
        return alt && src && !src.startsWith("data:") ? `<img loading="lazy" alt="${alt}" src="${src}">` : "";
      }
      return `<${name}>`;
    });
  for (let before = ""; before !== html;) {
    before = html;
    html = html.replace(/<([a-z][a-z0-9]*)>\s*<\/\1>/gi, " ");
  }
  return html.replace(/\s{2,}/g, " ").trim();
}

/**
 * Browsers that run JavaScript never show the copy: it is hidden before it is painted, and React
 * replaces it as soon as the page starts. Everything else reads it as the page.
 */
export function injectReadableHtml(shell: string, readable: string): string {
  const root = '<div id="root"></div>';
  if (!shell.includes(root)) throw new Error("index.html has no empty #root");
  const hide = '<script>document.documentElement.classList.add("js");</script><style>.js #page-text{display:none}</style>';
  return shell.replace("</head>", () => `    ${hide}\n  </head>`).replace(root, () => `<div id="root"><div id="page-text">${readable}</div></div>`);
}
