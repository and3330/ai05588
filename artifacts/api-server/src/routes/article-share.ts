import { Router, type IRouter, type Request, type Response } from "express";
import { db } from "@workspace/db";
import { announcementsTable } from "@workspace/db/schema";
import { articleCsp, articleHtmlToText, sanitizeArticleHtml } from "../lib/articleHtml";
import { eq, and, desc } from "drizzle-orm";

const router: IRouter = Router();

const SITE_URL = "https://noncodingai.com";
const DEFAULT_OG_IMAGE = `${SITE_URL}/og-image.jpg`;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildDescription(content: string): string {
  const plain = content
    .replace(/https?:\/\/[^\s<]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (plain.length <= 150) return plain;
  return plain.slice(0, 150).trimEnd() + "…";
}

function getVimeoId(url: string): string | null {
  const m = url.match(
    /(?:vimeo\.com\/(?:video\/)?|player\.vimeo\.com\/video\/)(\d+)/,
  );
  return m ? m[1] : null;
}

function renderContent(content: string): string {
  const parts = content.split(/(https?:\/\/[^\s<]+)/g);
  const isUrl = (s: string) => /^https?:\/\//.test(s);
  return parts
    .map((part) => {
      if (!isUrl(part)) {
        return escapeHtml(part).replace(/\n/g, "<br>");
      }
      const vimeoId = getVimeoId(part);
      if (vimeoId) {
        return `<div class="video"><div class="video-inner"><iframe src="https://player.vimeo.com/video/${escapeHtml(
          vimeoId,
        )}?badge=0&autopause=0&player_id=0&app_id=58479" frameborder="0" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowfullscreen title="Vimeo video"></iframe></div></div>`;
      }
      const safe = escapeHtml(part);
      return `<a href="${safe}" target="_blank" rel="noopener noreferrer">${safe}</a>`;
    })
    .join("");
}

function formatDate(date: Date): string {
  try {
    return date.toLocaleDateString("zh-TW", {
      year: "numeric",
      month: "long",
      day: "numeric",
      timeZone: "Asia/Taipei",
    });
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

function articleSchema(opts: {
  headline: string;
  description: string;
  url: string;
  image: string;
  datePublished: Date;
  dateModified: Date;
}): string {
  const data = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: opts.headline,
    description: opts.description,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": opts.url,
    },
    datePublished: opts.datePublished.toISOString(),
    dateModified: opts.dateModified.toISOString(),
    image: [opts.image],
    author: {
      "@type": "Organization",
      name: "AI大學|AI University",
      url: SITE_URL,
    },
    publisher: {
      "@type": "Organization",
      name: "AI大學|AI University",
      url: SITE_URL,
      logo: {
        "@type": "ImageObject",
        url: `${SITE_URL}/logo.png`,
      },
    },
  };
  const json = JSON.stringify(data, null, 2).replace(/<\/script/gi, "<\\/script");
  return `<script type="application/ld+json">\n${json}\n</script>`;
}

function metaHead(opts: {
  title: string;
  description: string;
  url: string;
  image: string;
}): string {
  const title = escapeHtml(opts.title);
  const description = escapeHtml(opts.description);
  const url = escapeHtml(opts.url);
  const image = escapeHtml(opts.image);
  return `<meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${title}</title>
    <meta name="description" content="${description}" />
    <link rel="canonical" href="${url}" />
    <meta property="og:type" content="article" />
    <meta property="og:site_name" content="AI大學|AI University" />
    <meta property="og:locale" content="zh_TW" />
    <meta property="og:url" content="${url}" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:image" content="${image}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${title}" />
    <meta name="twitter:description" content="${description}" />
    <meta name="twitter:image" content="${image}" />`;
}

const PAGE_STYLE = `
    :root { color-scheme: light; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang TC", "Microsoft JhengHei", Roboto, Helvetica, Arial, sans-serif; color: #1f2937; background: linear-gradient(to bottom, #ffffff, #faf5ff); line-height: 1.7; }
    a { color: #7c3aed; }
    header.site { border-bottom: 1px solid #f3e8ff; background: rgba(255,255,255,0.85); backdrop-filter: blur(6px); }
    .bar { max-width: 768px; margin: 0 auto; padding: 16px; display: flex; align-items: center; justify-content: space-between; }
    .brand { display: flex; align-items: center; gap: 8px; font-weight: 700; color: #6d28d9; text-decoration: none; font-size: 18px; }
    .brand img { width: 32px; height: 32px; border-radius: 8px; }
    main { max-width: 768px; margin: 0 auto; padding: 32px 16px; }
    .badge { display: inline-flex; align-items: center; gap: 6px; padding: 4px 12px; border-radius: 999px; background: #f3e8ff; color: #6d28d9; font-size: 14px; font-weight: 500; }
    h1 { font-size: 32px; line-height: 1.25; margin: 16px 0 12px; color: #111827; }
    .meta { color: #9ca3af; font-size: 14px; margin-bottom: 24px; }
    .card { background: #fff; border: 1px solid #f3e8ff; border-radius: 16px; box-shadow: 0 1px 2px rgba(0,0,0,0.04); padding: 28px; white-space: pre-wrap; word-break: break-word; font-size: 15px; color: #374151; }
    .card a { text-decoration: underline; text-underline-offset: 2px; word-break: break-all; }
    .video { margin: 16px 0; border-radius: 12px; overflow: hidden; border: 1px solid #f3e8ff; }
    .video-inner { position: relative; width: 100%; padding-bottom: 56.25%; }
    .video-inner iframe { position: absolute; inset: 0; width: 100%; height: 100%; }
    .cta { margin-top: 40px; background: linear-gradient(to bottom right, #7c3aed, #2563eb); border-radius: 16px; padding: 28px; color: #fff; }
    .cta h3 { margin: 0 0 8px; font-size: 20px; }
    .cta p { margin: 0 0 20px; color: rgba(255,255,255,0.85); }
    .cta-buttons { display: flex; flex-wrap: wrap; gap: 12px; }
    .btn { display: inline-flex; align-items: center; gap: 8px; padding: 10px 20px; border-radius: 12px; font-weight: 700; font-size: 14px; text-decoration: none; }
    .btn-primary { background: #fff; color: #6d28d9; }
    .btn-ghost { background: rgba(255,255,255,0.15); border: 1px solid rgba(255,255,255,0.3); color: #fff; }
    footer { border-top: 1px solid #f3e8ff; padding: 32px 16px; text-align: center; color: #9ca3af; font-size: 14px; }
`;

function siteHeader(htmlArticle = false): string {
  if (htmlArticle) return `<header class="site"><div class="bar"><a class="brand" href="/">AI大學|AI University</a><a href="/">了解課程 →</a></div></header>`;
  return `<header class="site"><div class="bar">
    <a class="brand" href="/"><img src="/logo.png" alt="AI大學|AI University" onerror="this.style.display='none'"/>AI大學|AI University</a>
    <a href="/" style="color:#7c3aed;font-weight:500;font-size:14px;text-decoration:none;">了解課程 →</a>
  </div></header>`;
}

function ctaBlock(): string {
  return `<section class="cta">
    <h3>想了解更多 AI 的實作方式嗎？</h3>
    <p>歡迎報名我們的 AI 創業家課程，探索 AI 更多的運用。讓 AI 成為你的超級員工，為你帶來不間斷的被動收入。</p>
    <div class="cta-buttons">
      <a class="btn btn-primary" href="/">了解課程詳情 →</a>
      <a class="btn btn-ghost" href="/checkout">立即報名 →</a>
    </div>
  </section>`;
}

function notFoundPage(slug: string): string {
  const url = `${SITE_URL}/articles/${encodeURIComponent(slug)}`;
  return `<!DOCTYPE html>
<html lang="zh-Hant">
  <head>
    ${metaHead({
      title: "找不到此文章 — AI大學|AI University",
      description: "文章可能已被移除或連結無效。歡迎前往 AI大學|AI University了解更多。",
      url,
      image: DEFAULT_OG_IMAGE,
    })}
    <style>${PAGE_STYLE}</style>
  </head>
  <body>
    ${siteHeader()}
    <main>
      <div class="card" style="text-align:center;">
        <h1>找不到此文章</h1>
        <p style="color:#6b7280;">文章可能已被移除或連結無效。</p>
        <p><a class="btn btn-primary" style="background:#7c3aed;color:#fff;" href="/">前往首頁 →</a></p>
      </div>
    </main>
    <footer>© ${new Date().getFullYear()} AI大學|AI University. All rights reserved.</footer>
  </body>
</html>`;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

router.get("/articles/sitemap.xml", async (_req: Request, res: Response) => {
  try {
    const rows = await db
      .select({
        slug: announcementsTable.slug,
        createdAt: announcementsTable.createdAt,
      })
      .from(announcementsTable)
      .where(
        and(
          eq(announcementsTable.published, true),
          eq(announcementsTable.shareable, true),
        ),
      );

    const urls = rows
      .filter((row): row is typeof row & { slug: string } => !!row.slug)
      .map((row) => {
        const loc = `${SITE_URL}/articles/${encodeURIComponent(row.slug)}`;
        const lastmod = new Date(row.createdAt).toISOString().slice(0, 10);
        return `  <url>\n    <loc>${escapeXml(loc)}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.6</priority>\n  </url>`;
      })
      .join("\n");

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`;

    res
      .status(200)
      .set("Content-Type", "application/xml; charset=utf-8")
      .set("Cache-Control", "public, max-age=0, s-maxage=1800")
      .send(xml);
  } catch (err) {
    console.error("Article sitemap error:", err);
    res
      .status(500)
      .set("Content-Type", "application/xml; charset=utf-8")
      .send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>`);
  }
});

router.get("/articles", async (_req: Request, res: Response) => {
  try {
    const rows = await db
      .select({
        title: announcementsTable.title,
        slug: announcementsTable.slug,
        category: announcementsTable.category,
        content: announcementsTable.content,
        contentFormat: announcementsTable.contentFormat,
        createdAt: announcementsTable.createdAt,
      })
      .from(announcementsTable)
      .where(
        and(
          eq(announcementsTable.published, true),
          eq(announcementsTable.shareable, true),
        ),
      )
      .orderBy(desc(announcementsTable.createdAt));

    const url = `${SITE_URL}/articles`;
    const listItems = rows
      .filter((row): row is typeof row & { slug: string } => !!row.slug)
      .map((row) => {
        const categoryLabel = row.category === "knowledge" ? "知識文章" : "最新公告";
        const href = `/articles/${encodeURIComponent(row.slug)}`;
        return `<a class="article-item" href="${href}">
          <span class="badge">${escapeHtml(categoryLabel)}</span>
          <h2>${escapeHtml(row.title)}</h2>
          <p class="excerpt">${escapeHtml(buildDescription(row.contentFormat === "html" ? articleHtmlToText(row.content) : row.content))}</p>
          <span class="meta">${escapeHtml(formatDate(new Date(row.createdAt)))}</span>
        </a>`;
      })
      .join("\n");

    const html = `<!DOCTYPE html>
<html lang="zh-Hant">
  <head>
    ${metaHead({
      title: "文章列表｜AI大學|AI University",
      description: "瀏覽 AI大學|AI University發布的最新公告與知識文章，掌握 AI 創業與無代碼開發的最新資訊。",
      url,
      image: DEFAULT_OG_IMAGE,
    })}
    <style>${PAGE_STYLE}
    .article-list { display: flex; flex-direction: column; gap: 16px; }
    .article-item { display: block; text-decoration: none; color: inherit; background: #fff; border: 1px solid #f3e8ff; border-radius: 16px; padding: 20px 24px; transition: box-shadow 0.15s; }
    .article-item:hover { box-shadow: 0 4px 16px rgba(124,58,237,0.12); }
    .article-item h2 { margin: 8px 0; font-size: 20px; color: #111827; }
    .article-item .excerpt { margin: 0 0 8px; color: #4b5563; font-size: 14px; }
    .article-item .meta { color: #9ca3af; font-size: 13px; }
    </style>
  </head>
  <body>
    ${siteHeader()}
    <main>
      <h1>文章列表</h1>
      <div class="article-list">
        ${rows.length > 0 ? listItems : `<p style="color:#6b7280;">目前尚無公開文章。</p>`}
      </div>
      ${ctaBlock()}
    </main>
    <footer>© ${new Date().getFullYear()} AI大學|AI University. All rights reserved.</footer>
  </body>
</html>`;

    res
      .status(200)
      .set("Content-Type", "text/html; charset=utf-8")
      .set("Cache-Control", "public, max-age=0, s-maxage=300")
      .send(html);
  } catch (err) {
    console.error("Article archive page error:", err);
    res.redirect(302, "/");
  }
});

router.get("/articles/:slug", async (req: Request, res: Response) => {
  const slug = String(req.params.slug);
  try {
    const [article] = await db
      .select({
        title: announcementsTable.title,
        content: announcementsTable.content,
        contentFormat: announcementsTable.contentFormat,
        category: announcementsTable.category,
        createdAt: announcementsTable.createdAt,
        updatedAt: announcementsTable.updatedAt,
      })
      .from(announcementsTable)
      .where(
        and(
          eq(announcementsTable.slug, slug),
          eq(announcementsTable.published, true),
          eq(announcementsTable.shareable, true),
        ),
      )
      .limit(1);

    if (!article) {
      res
        .status(404)
        .set("Content-Type", "text/html; charset=utf-8")
        .send(notFoundPage(slug));
      return;
    }

    const url = `${SITE_URL}/articles/${encodeURIComponent(slug)}`;
    const isHtml = article.contentFormat === "html";
    const description = buildDescription(isHtml ? articleHtmlToText(article.content) : article.content);
    if (isHtml) res.set("Content-Security-Policy", articleCsp);
    const categoryLabel =
      article.category === "knowledge" ? "知識文章" : "最新公告";

    const html = `<!DOCTYPE html>
<html lang="zh-Hant">
  <head>
    ${metaHead({
      title: `${article.title} — AI大學|AI University`,
      description,
      url,
      image: DEFAULT_OG_IMAGE,
    })}
    ${articleSchema({
      headline: article.title,
      description,
      url,
      image: DEFAULT_OG_IMAGE,
      datePublished: new Date(article.createdAt),
      dateModified: new Date(article.updatedAt ?? article.createdAt),
    })}
    <style>${PAGE_STYLE}${isHtml ? `
    .article-html { white-space:normal; }
    .article-html pre { white-space:pre-wrap; word-break:break-word; overflow-wrap:anywhere; overflow-x:auto; max-width:100%; }
    .article-html img { max-width:100%; height:auto; border-radius:12px; }
    .article-html iframe { width:100%; aspect-ratio:16/9; height:auto; border:0; }
    .article-html h2,.article-html h3 { margin:1.2em 0 .5em; line-height:1.4; }
    .article-html ul,.article-html ol { padding-left:1.5em; }
    .article-html blockquote { border-left:4px solid #7c3aed; margin:1em 0; padding-left:1em; }
    ` : ""}</style>
  </head>
  <body>
    ${siteHeader(isHtml)}
    <main>
      <span class="badge">${escapeHtml(categoryLabel)}</span>
      <h1>${escapeHtml(article.title)}</h1>
      <div class="meta">${escapeHtml(formatDate(new Date(article.createdAt)))} · AI大學|AI University</div>
      <article class="card${isHtml ? " article-html" : ""}">${isHtml ? sanitizeArticleHtml(article.content) : renderContent(article.content)}</article>
      ${ctaBlock()}
    </main>
    <footer>© ${new Date().getFullYear()} AI大學|AI University. All rights reserved.</footer>
  </body>
</html>`;

    res
      .status(200)
      .set("Content-Type", "text/html; charset=utf-8")
      .set("Cache-Control", "public, max-age=0, s-maxage=300")
      .send(html);
  } catch (err) {
    console.error("Article share page error:", err);
    res
      .status(500)
      .set("Content-Type", "text/html; charset=utf-8")
      .send(notFoundPage(slug));
  }
});

export default router;
