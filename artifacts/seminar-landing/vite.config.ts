import { build, defineConfig, type Plugin, type ResolvedConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";
import fs from "fs";
import { pathToFileURL } from "url";
import runtimeErrorOverlay from "@replit/vite-plugin-runtime-error-modal";
import { PHYSICAL_CLASSES_BANNER } from "./src/config/physicalClassesBanner";
import { injectReadableHtml, readableHtml } from "./prerenderText";

interface RouteMeta {
  path: string;
  title: string;
  description: string;
  ogImage?: string;
  /** Route-specific JSON-LD object(s). Omit when no schema.org type genuinely matches the page. */
  schema?: Record<string, unknown> | Record<string, unknown>[];
}

const SITE_URL = "https://noncodingai.com";
const DEFAULT_OG_IMAGE = `${SITE_URL}/og-image.jpg`;

const ORGANIZATION = {
  "@type": "Organization",
  name: "AI大學|AI University",
  url: SITE_URL,
};

// 每一筆都要在 .replit-artifact/artifact.toml 有對應的 rewrite（有無結尾斜線各一條），
// 否則正式站會退回首頁的 index.html，分享預覽就變成首頁的標題和圖。tests/share-rewrites.test.mjs 會檢查。
const ROUTE_META: RouteMeta[] = [
  {
    path: "/course/vibecoding",
    title: "AI 創業家｜Vibe Coding 無代碼寫程式 — AI大學|AI University",
    description: "AI 創業家課程：用 Vibe Coding 無代碼寫程式，從零打造網站、自動收款、LINE Bot 與 AI 客服。了解課程內容並免費報名 75 分鐘線上說明會。",
    // 與學院首頁課程卡同一張圖（src/config/academy.ts）。
    ogImage: "https://ictapro.b-cdn.net/ChatGPT%20Image%202026%E5%B9%B49%E6%9C%8816%E6%97%A5%20%E4%B8%8A%E5%8D%8802_05_01.png",
  },
  {
    path: "/course/ai-starter",
    title: "AI大學幼幼班｜一年級：帶你認識 AI — AI大學|AI University",
    description:
      "3 小時實體小班，認識 ChatGPT、Gemini、Claude 三大 AI，再用自己的照片做出一張 AI 人物三視圖帶回家。專為 AI 零基礎、50 歲以上的朋友設計，帶手機就好。",
    // 分享預覽用 JPG（由 images/ai-starter/banner.webp 轉出），部分通訊軟體不顯示 WebP。
    ogImage: `${SITE_URL}/og-ai-starter.jpg`,
  },
  {
    path: "/ai-employee-pack",
    title: "Grok Bot 員工包｜AI大學",
    description: "寫貼文、做圖、排程、回留言私訊（進階還會找客戶、做影片、投廣告），都交給你自己的 Grok Bot 員工。",
  },
  {
    path: "/ai-team",
    title: "你的行業需要哪些 AI 員工？｜AI大學|AI University",
    description: "說出你的行業和每天最花時間的事，看看哪些工作可以交給 AI 員工。",
  },
  {
    path: "/course/ai-literacy-instructor",
    title: "華人 AI 國際講師培訓班｜拿 AI 大學的教材，開你的第一堂 AI 課 — AI大學|AI University",
    description: "拿 AI 大學的教材，開你的第一堂 AI 課。六大模組帶你成為能教孩子與家長用 AI 的講師。",
  },
  {
    path: "/physical-classes",
    title: "AI 超級員工｜打造你的第一支 AI 數位軍團 — AI大學|AI University",
    description:
      "一人指揮 AI 大軍，從埋頭苦幹到帶隊開賺！免費參加 75 分鐘線上說明會，認識 Grok Bot AI 員工。正式課程可選線上直播或實體到場，小安老師親自陪跑，帶你建立 AI 員工工作流。",
    // 分享縮圖用 JPG：部分通訊軟體不顯示 WebP。
    ogImage: `${SITE_URL}${PHYSICAL_CLASSES_BANNER.src.replace(/\.webp$/, ".jpg")}`,
  },
  {
    path: "/physical-classes/register",
    title: "報名實體課｜升級 Vibe Coding 2.0 AI 創業家實作班 — AI大學|AI University",
    description:
      "查看 AI 創業家與 AI 影音實戰實體課開放梯次、剩餘名額與價格，登入或建立帳號後完成報名付款。已購課學員登入可享優惠價。",
  },
  {
    path: "/index2",
    title: "AI 創業家｜用 AI 打造第一個賺錢系統 — AI大學|AI University",
    description:
      "不用寫程式，學會用 AI 建立網站、串接自動化與收款流程，打造能實際營運的收入系統。",
    ogImage: `${SITE_URL}/images/hero-banner.jpg`,
  },
  {
    path: "/seminar",
    title: "免費 75 分鐘線上說明會｜AI 創業家 — 不用寫程式，用 AI 做出賺錢系統",
    description:
      "不用寫程式，以前要花上百萬的系統，現在用 AI 就能自己做出來。免費 75 分鐘線上說明會，帶你看懂形象網站、自動收款、LINE Bot、AI 客服怎麼用 AI 打造。",
    ogImage: `${SITE_URL}/og-image.jpg`,
    schema: {
      "@context": "https://schema.org",
      "@type": "Event",
      name: "AI 創業家 75 分鐘線上說明會",
      description:
        "免費 75 分鐘線上說明會：不用寫程式，用 AI 打造你的第一個賺錢系統。",
      eventAttendanceMode: "https://schema.org/OnlineEventAttendanceMode",
      organizer: ORGANIZATION,
      inLanguage: "zh-TW",
      isAccessibleForFree: true,
    },
  },
  {
    path: "/course/ai-video",
    title: "AI 影音實戰｜從零打造高質感商業影片 — AI大學|AI University",
    description:
      "用 AI 製作專業級商業影片！從腳本、配音、剪輯到上字幕，一條龍學會用 AI 工具產出高轉換率的廣告影片、社群短片與品牌故事。ANDY 小安老師手把手帶你實作。",
    ogImage: `${SITE_URL}/og-ai-video.jpg`,
    schema: {
      "@context": "https://schema.org",
      "@type": "Course",
      name: "AI 影音實戰｜從零打造高質感商業影片",
      description:
        "用 AI 製作專業級商業影片！從腳本、配音、剪輯到上字幕，一條龍學會用 AI 工具產出高轉換率的廣告影片、社群短片與品牌故事。ANDY 小安老師手把手帶你實作。",
      provider: ORGANIZATION,
      instructor: { "@type": "Person", name: "ANDY 小安老師" },
      inLanguage: "zh-TW",
      hasCourseInstance: {
        "@type": "CourseInstance",
        courseMode: "online",
        name: "AI 影音實戰線上課程",
      },
    },
  },
  {
    path: "/course/ai-video/checkout",
    title: "AI 影音實戰 — 立即報名｜AI大學|AI University",
    description: "完成報名，立即開始學習用 AI 製作高質感商業影片。",
    ogImage: `${SITE_URL}/og-ai-video.jpg`,
  },
  {
    path: "/global",
    title: "AI大學|AI University Global｜AI Business Builder — 國際版",
    description:
      "Build your AI-powered income system without writing code. Join AI大學|AI University and learn to launch a profitable online business in 90 minutes.",
    schema: {
      "@context": "https://schema.org",
      "@type": "Course",
      name: "AI大學|AI University Global｜AI Business Builder",
      description:
        "Build your AI-powered income system without writing code. Join AI大學|AI University and learn to launch a profitable online business.",
      provider: ORGANIZATION,
      instructor: { "@type": "Person", name: "ANDY" },
      inLanguage: "en",
      hasCourseInstance: {
        "@type": "CourseInstance",
        courseMode: "online",
        name: "Free Online Seminar",
      },
    },
  },
  {
    path: "/services",
    title: "服務項目｜AI 顧問與企業培訓 — AI大學|AI University",
    description: "提供企業 AI 導入顧問、客製化培訓、品牌 AI 系統建置。讓你的團隊用 AI 提升 10 倍效率。",
    schema: {
      "@context": "https://schema.org",
      "@type": "Service",
      serviceType: "AI 無代碼建站與自動化顧問服務",
      name: "Vicoding 開發服務",
      description: "提供企業 AI 導入顧問、客製化培訓、品牌 AI 系統建置，讓團隊用 AI 提升效率。",
      provider: ORGANIZATION,
      areaServed: "TW",
    },
  },
  {
    path: "/showcase",
    title: "學員作品集｜真實上線的網站成果 — AI大學|AI University",
    description: "看看 AI大學|AI University 的學員如何運用所學，不寫程式也能親手打造並上線專業網站。你也可以做到。",
  },
  {
    path: "/ai-upgrade",
    title: "AI 升級方案｜為你的事業裝上 AI 引擎 — AI大學|AI University",
    description: "幫你的網站、行銷、客服全面升級為 AI 驅動。一次完成自動化系統建置，立刻看到成效。",
    schema: {
      "@context": "https://schema.org",
      "@type": "Service",
      serviceType: "AI 業務升級導入服務",
      name: "AI 升級方案",
      description: "幫網站、行銷、客服全面升級為 AI 驅動，一次完成自動化系統建置。",
      provider: ORGANIZATION,
      areaServed: "TW",
    },
  },
  {
    path: "/buy",
    title: "立即購買｜AI 創業家 Vibe Coding 完整課程 — AI大學|AI University",
    description: "17 堂課用 Vibe Coding 無代碼寫程式，從零建立 AI 自動賺錢系統。立即解鎖完整課程，開始你的 AI 創業之路。",
  },
  {
    path: "/thank-you",
    title: "感謝你的報名｜AI大學|AI University",
    description: "報名完成！我們將盡快與你聯絡，期待在課程中見到你。",
  },
  {
    path: "/terms",
    title: "服務條款｜AI大學|AI University",
    description: "AI大學|AI University 服務條款與使用規範。",
  },
  {
    path: "/privacy",
    title: "隱私權政策｜AI大學|AI University",
    description: "AI大學|AI University 隱私權保護政策與個人資料處理說明。",
  },
  {
    path: "/globalmysg",
    title: "AI大學|AI University Malaysia & Singapore｜AI Business Builder",
    description:
      "Build your AI-powered income system without writing code. Join AI大學|AI University Malaysia & Singapore program and learn to launch a profitable online business in 90 minutes.",
  },
  {
    path: "/replit-credits",
    title: "Replit 額度領取教學｜AI大學|AI University",
    description: "手把手教你如何領取並使用 Replit 額度，加速你的 AI 無代碼開發流程。",
  },
];

const NOINDEX_ROUTES: string[] = [
  "/academy", // 舊學院入口轉回首頁，避免重複收錄
  "/physical-classes/thanks",
  "/physical-classes/thanks/vibecoding", // AI 創業家報名完成（共用直播間），網址需含 /physical-classes/thanks 給 Meta 自訂轉換
  "/seminar-thanks/ai-starter-kids", // AI 大學幼幼班實體說明會報名完成
  "/physical-classes/checkout",
  "/vsl", // 重播銷售頁保留 noindex
  "/checkout",
  "/checkout/success",
  "/webout",
  "/malaysia",
  "/capture",
  "/course/ai-video/checkout",
  "/global/checkout",
  "/seminar-offer", // 說明會限定方案收單頁，只靠連結進來
];

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function injectMeta(html: string, meta: RouteMeta): string {
  const title = escapeHtmlAttr(meta.title);
  const description = escapeHtmlAttr(meta.description);
  const ogImage = escapeHtmlAttr(meta.ogImage ?? DEFAULT_OG_IMAGE);
  const url = escapeHtmlAttr(`${SITE_URL}${meta.path.endsWith("/") ? meta.path : meta.path + "/"}`);

  let out = html;
  out = out.replace(/<title>[\s\S]*?<\/title>/, `<title>${title}</title>`);
  out = out.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/,
    `<meta name="description" content="${description}" />`,
  );
  out = out.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:title" content="${title}" />`,
  );
  out = out.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:description" content="${description}" />`,
  );
  out = out.replace(
    /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:image" content="${ogImage}" />`,
  );
  out = out.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/,
    `<meta name="twitter:title" content="${title}" />`,
  );
  out = out.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/,
    `<meta name="twitter:description" content="${description}" />`,
  );
  out = out.replace(
    /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/,
    `<meta name="twitter:image" content="${ogImage}" />`,
  );
  // For crawlers that do not run JavaScript; the inline script in index.html updates this same tag in browsers.
  out = out.replace(/\s*<link rel="canonical"[^>]*>/, "").replace("</title>", `</title>\n    <link rel="canonical" href="${url}" />`);
  if (/<meta\s+property="og:url"/.test(out)) {
    out = out.replace(
      /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/,
      `<meta property="og:url" content="${url}" />`,
    );
  } else {
    out = out.replace(
      /<meta\s+property="og:title"/,
      `<meta property="og:url" content="${url}" />\n    <meta property="og:title"`,
    );
  }

  // Strip the homepage-only JSON-LD (Course + FAQPage) that lives in the shared shell,
  // then inject this route's own schema (if any) so pages never ship mismatched structured data.
  out = out.replace(
    /\s*<script type="application\/ld\+json">[\s\S]*?<\/script>/g,
    "",
  );
  if (meta.schema) {
    const blocks = Array.isArray(meta.schema) ? meta.schema : [meta.schema];
    const scripts = blocks
      .map(
        (block) =>
          `<script type="application/ld+json">\n${JSON.stringify(block, null, 2)}\n</script>`,
      )
      .join("\n    ");
    out = out.replace("</head>", `    ${scripts}\n  </head>`);
  }

  return out;
}

function injectNoindex(html: string): string {
  let out = html.replace(/\s*<link rel="canonical"[^>]*>/, "");
  out = out.replace(
    /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/,
    `<meta name="robots" content="noindex, nofollow" />`,
  );
  return out;
}

/**
 * Puts the words of the public pages into their HTML files (which pages: src/entry-prerender.tsx).
 * A page that cannot be rendered keeps its empty shell, exactly as before, so this can never stop a publish.
 */
async function writeReadablePages(outDirAbs: string, config: ResolvedConfig) {
  const tempDir = path.join(outDirAbs, "..", ".prerender");
  try {
    await build({
      configFile: false, root: config.root, base: config.base, mode: config.mode, logLevel: "error",
      plugins: [react()],
      resolve: { alias: config.resolve.alias, dedupe: ["react", "react-dom"] },
      build: { ssr: "src/entry-prerender.tsx", outDir: tempDir, emptyOutDir: true, copyPublicDir: false, rollupOptions: { output: { entryFileNames: "entry.mjs" } } },
    });
    const entry = (await import(`${pathToFileURL(path.join(tempDir, "entry.mjs")).href}?t=${Date.now()}`)) as typeof import("./src/entry-prerender");
    const done: string[] = [];
    for (const routePath of Object.keys(entry.PRERENDERED_PAGES)) {
      const target = path.join(outDirAbs, ...routePath.split("/").filter(Boolean), "index.html");
      try {
        const text = readableHtml(await entry.renderPage(routePath));
        fs.writeFileSync(target, injectReadableHtml(fs.readFileSync(target, "utf-8"), text), "utf-8");
        done.push(routePath);
      } catch (error) {
        console.error(`[prerender-text] ${routePath} keeps its empty shell:`, error);
      }
    }
    console.log(`[prerender-text] wrote the text of ${done.length} pages: ${done.join(" ")}`);
  } catch (error) {
    console.error("[prerender-text] skipped, pages keep their empty shells:", error);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

function prerenderRouteMetaPlugin(outDirAbs: string): Plugin {
  let config: ResolvedConfig;
  return {
    name: "prerender-route-meta",
    configResolved(resolved) { config = resolved; },
    // Both development and production use the academy's metadata as the shared shell.
    transformIndexHtml(html) {
      return injectMeta(html, {
        path: "/",
        title: "AI 大學｜全齡華人的 AI 商業教育學院",
        description: "探索 AI 創業家、AI 超級員工、AI 商業影音與 AI 入門課程，瀏覽學員作品與最新 AI 知識，找到適合自己的學習路線。",
        schema: {
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: "AI 大學｜全齡華人的 AI 商業教育學院",
          url: SITE_URL,
          publisher: ORGANIZATION,
        },
      });
    },
    async closeBundle() {
      const indexPath = path.join(outDirAbs, "index.html");
      if (!fs.existsSync(indexPath)) return;
      const indexHtml = fs.readFileSync(indexPath, "utf-8");
      for (const meta of ROUTE_META) {
        const routeDir = path.join(outDirAbs, ...meta.path.split("/").filter(Boolean));
        fs.mkdirSync(routeDir, { recursive: true });
        const target = path.join(routeDir, "index.html");
        fs.writeFileSync(target, injectMeta(indexHtml, meta), "utf-8");
      }
      const noindexHtml = injectNoindex(indexHtml);
      for (const routePath of NOINDEX_ROUTES) {
        const routeDir = path.join(outDirAbs, ...routePath.split("/").filter(Boolean));
        fs.mkdirSync(routeDir, { recursive: true });
        const target = path.join(routeDir, "index.html");
        fs.writeFileSync(target, noindexHtml, "utf-8");
      }
      console.log(
        `[prerender-route-meta] wrote ${ROUTE_META.length} per-route HTML files, ${NOINDEX_ROUTES.length} noindex shells`,
      );
      // Last, because every page above is copied from the home page's shell.
      await writeReadablePages(outDirAbs, config);
    },
  };
}

const rawPort = process.env.PORT || "3000";
const port = Number(rawPort);
const basePath = process.env.BASE_PATH || "/";
// Local preview only. DEV_API_PROXY sends /api to another server:
// - a real site (e.g. https://noncodingai.com) is read-only: anything that is not a GET is
//   refused, so a local preview can never write to it;
// - an API server on this machine (http://127.0.0.1:<port>) takes every method. It is told the
//   request came over https, because it only issues its session cookie on a secure connection.
// DEV_PORTAL_PROXY serves /student-portal from the portal's own dev server, so the public site
// and the portal share one origin locally the way they do when deployed.
const devApiProxy = process.env.DEV_API_PROXY;
const devPortalProxy = process.env.DEV_PORTAL_PROXY;
const devApiIsLocal = !!devApiProxy && /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?\/?$/.test(devApiProxy);
const devProxy = {
  ...(devApiProxy
    ? {
        "/api": devApiIsLocal
          ? // Host is left as the browser sent it: the API compares it with Origin to refuse cross-site writes.
            { target: devApiProxy, changeOrigin: false, headers: { "x-forwarded-proto": "https" } }
          : { target: devApiProxy, changeOrigin: true, bypass: (req: { method?: string }) => (req.method === "GET" ? undefined : false) },
      }
    : {}),
  ...(devPortalProxy ? { "/student-portal": { target: devPortalProxy, changeOrigin: true, ws: true } } : {}),
};

export default defineConfig({
  base: basePath,
  plugins: [
    react(),
    tailwindcss(),
    runtimeErrorOverlay(),
    prerenderRouteMetaPlugin(path.resolve(import.meta.dirname, "dist/public")),
    ...(process.env.NODE_ENV !== "production" &&
    process.env.REPL_ID !== undefined
      ? [
          await import("@replit/vite-plugin-cartographer").then((m) =>
            m.cartographer({
              root: path.resolve(import.meta.dirname, ".."),
            }),
          ),
          await import("@replit/vite-plugin-dev-banner").then((m) =>
            m.devBanner(),
          ),
        ]
      : []),
  ],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      "@assets": path.resolve(import.meta.dirname, "..", "..", "attached_assets"),
    },
    dedupe: ["react", "react-dom"],
  },
  root: path.resolve(import.meta.dirname),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true,
  },
  server: {
    port,
    host: "0.0.0.0",
    allowedHosts: true,
    proxy: Object.keys(devProxy).length ? devProxy : undefined,
    fs: {
      strict: true,
      deny: ["**/.*"],
    },
  },
  preview: {
    port,
    host: "0.0.0.0",
    allowedHosts: true,
  },
});
