import { lookup } from "dns/promises";
import { isIP } from "net";

const FETCH_TIMEOUT_MS = 10000;
const MAX_HTML_BYTES = 2_000_000;
const MAX_REDIRECTS = 5;

export type SeoStatus = "pass" | "warn" | "fail";

export interface SeoItem {
  key: string;
  label: string;
  status: SeoStatus;
  detail: string;
  suggestion: string;
}

export interface SeoReport {
  url: string;
  finalUrl: string;
  fetchedOk: boolean;
  checkedAt: string;
  score: number;
  passCount: number;
  totalCount: number;
  items: SeoItem[];
  markdown: string;
}

function isBlockedHostname(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (!h) return true;
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local")) return true;
  if (h === "metadata" || h.endsWith(".internal")) return true;
  return false;
}

function ipv4ToInt(ip: string): number | null {
  const m = ip.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return null;
  const parts = m.slice(1).map(Number);
  if (parts.some((p) => p > 255)) return null;
  return ((parts[0] << 24) >>> 0) + (parts[1] << 16) + (parts[2] << 8) + parts[3];
}

function isPrivateIpv4(ip: string): boolean {
  const n = ipv4ToInt(ip);
  if (n === null) return true;
  const inRange = (base: string, bits: number) => {
    const b = ipv4ToInt(base);
    if (b === null) return false;
    const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
    return (n & mask) === (b & mask);
  };
  return (
    inRange("0.0.0.0", 8) ||
    inRange("10.0.0.0", 8) ||
    inRange("100.64.0.0", 10) ||
    inRange("127.0.0.0", 8) ||
    inRange("169.254.0.0", 16) ||
    inRange("172.16.0.0", 12) ||
    inRange("192.0.0.0", 24) ||
    inRange("192.0.2.0", 24) ||
    inRange("192.88.99.0", 24) ||
    inRange("192.168.0.0", 16) ||
    inRange("198.18.0.0", 15) ||
    inRange("198.51.100.0", 24) ||
    inRange("203.0.113.0", 24) ||
    inRange("224.0.0.0", 4) ||
    inRange("240.0.0.0", 4) ||
    n === 0xffffffff
  );
}

function isPrivateIpv6(ip: string): boolean {
  let h = ip.toLowerCase();
  const pct = h.indexOf("%");
  if (pct >= 0) h = h.slice(0, pct);
  if (h.startsWith("::ffff:")) {
    const rest = h.slice(7);
    const dotted = rest.match(/^(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/);
    if (dotted) return isPrivateIpv4(dotted[1]);
    const hex = rest.match(/^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (hex) {
      const hi = parseInt(hex[1], 16);
      const lo = parseInt(hex[2], 16);
      const mappedIpv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
      return isPrivateIpv4(mappedIpv4);
    }
  }
  if (h === "::1" || h === "::") return true;
  if (h.startsWith("fe8") || h.startsWith("fe9") || h.startsWith("fea") || h.startsWith("feb")) return true;
  if (h.startsWith("fc") || h.startsWith("fd")) return true;
  if (h.startsWith("ff")) return true;
  return false;
}

function isPrivateIp(ip: string): boolean {
  const kind = isIP(ip);
  if (kind === 4) return isPrivateIpv4(ip);
  if (kind === 6) return isPrivateIpv6(ip);
  return true;
}

async function resolvesToPublicIp(hostname: string): Promise<boolean> {
  const stripped = hostname.replace(/^\[|\]$/g, "");
  if (isIP(stripped)) return !isPrivateIp(stripped);
  let addrs: { address: string }[];
  try {
    addrs = await lookup(hostname, { all: true });
  } catch {
    return false;
  }
  if (!addrs.length) return false;
  return addrs.every((a) => !isPrivateIp(a.address));
}

export function validatePublicUrl(raw: string): { ok: true; url: URL } | { ok: false; reason: string } {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { ok: false, reason: "網址格式不正確" };
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { ok: false, reason: "僅支援 http:// 或 https:// 網址" };
  }
  if (isBlockedHostname(url.hostname)) {
    return { ok: false, reason: "無法檢測內部或私有網址" };
  }
  return { ok: true, url };
}

/** Async SSRF guard: validates protocol/hostname AND that every resolved IP is public. */
export async function assertPublicUrl(raw: string): Promise<{ ok: true; url: URL } | { ok: false; reason: string }> {
  const basic = validatePublicUrl(raw);
  if (!basic.ok) return basic;
  const publicIp = await resolvesToPublicIp(basic.url.hostname);
  if (!publicIp) return { ok: false, reason: "網域解析到內部或私有 IP，無法檢測" };
  return basic;
}

/**
 * Fetches a URL with manual redirect handling, re-validating every hop against the
 * SSRF guard (protocol + DNS-resolved IP). Prevents redirect-to-internal attacks.
 */
async function safeFetch(
  target: string,
  opts: { signal: AbortSignal; headers: Record<string, string> },
): Promise<{ res: Response; finalUrl: string }> {
  let current = target;
  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    const guard = await assertPublicUrl(current);
    if (!guard.ok) throw new Error(guard.reason);
    const res = await fetch(current, {
      method: "GET",
      redirect: "manual",
      signal: opts.signal,
      headers: opts.headers,
    });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc) return { res, finalUrl: current };
      current = new URL(loc, current).toString();
      continue;
    }
    return { res, finalUrl: current };
  }
  throw new Error("重新導向次數過多");
}

async function fetchText(target: string): Promise<{ ok: boolean; status: number; finalUrl: string; text: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const { res, finalUrl } = await safeFetch(target, {
      signal: controller.signal,
      headers: {
        "User-Agent": "NocodingAI-SEO-Checker/1.0 (+https://nocoding.ai)",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      },
    });
    const reader = res.body?.getReader();
    let received = 0;
    let chunks = "";
    const decoder = new TextDecoder();
    if (reader) {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        received += value.byteLength;
        chunks += decoder.decode(value, { stream: true });
        if (received >= MAX_HTML_BYTES) {
          await reader.cancel().catch(() => undefined);
          break;
        }
      }
      chunks += decoder.decode();
    }
    return { ok: res.ok, status: res.status, finalUrl, text: chunks };
  } finally {
    clearTimeout(timer);
  }
}

async function headOk(target: string): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const { res } = await safeFetch(target, {
      signal: controller.signal,
      headers: { "User-Agent": "NocodingAI-SEO-Checker/1.0" },
    });
    if (res.body) await res.body.cancel().catch(() => undefined);
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

function decodeEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&apos;/g, "'")
    .trim();
}

function getMetaContent(html: string, attr: "name" | "property", value: string): string | null {
  const tags = html.match(/<meta\b[^>]*>/gi) || [];
  const attrRe = new RegExp(`${attr}\\s*=\\s*["']${value.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&")}["']`, "i");
  for (const tag of tags) {
    if (attrRe.test(tag)) {
      const c = tag.match(/content\s*=\s*["']([^"']*)["']/i);
      if (c && c[1]) return decodeEntities(c[1]);
    }
  }
  return null;
}

function getTitle(html: string): string | null {
  const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return m && m[1] ? decodeEntities(m[1].replace(/\s+/g, " ")) : null;
}

function countH1(html: string): number {
  return (html.match(/<h1[\s>]/gi) || []).length;
}

function getHtmlLang(html: string): string | null {
  const m = html.match(/<html\b[^>]*\blang\s*=\s*["']([^"']+)["']/i);
  return m ? m[1] : null;
}

function hasCanonical(html: string): boolean {
  const links = html.match(/<link\b[^>]*>/gi) || [];
  return links.some((l) => /rel\s*=\s*["']canonical["']/i.test(l) && /href\s*=/i.test(l));
}

function hasCharset(html: string): boolean {
  return /<meta\b[^>]*charset/i.test(html);
}

function isNoindex(html: string): boolean {
  const robots = getMetaContent(html, "name", "robots");
  return robots ? /noindex/i.test(robots) : false;
}

export async function analyzeSeo(rawUrl: string): Promise<SeoReport> {
  const checkedAt = new Date().toISOString();
  const valid = validatePublicUrl(rawUrl);
  if (!valid.ok) {
    const item: SeoItem = {
      key: "url",
      label: "網址檢查",
      status: "fail",
      detail: valid.reason,
      suggestion: "請輸入可公開存取、以 http:// 或 https:// 開頭的完整網址。",
    };
    return {
      url: rawUrl,
      finalUrl: rawUrl,
      fetchedOk: false,
      checkedAt,
      score: 0,
      passCount: 0,
      totalCount: 1,
      items: [item],
      markdown: buildMarkdown(rawUrl, rawUrl, checkedAt, 0, 1, [item], false),
    };
  }

  const origin = valid.url.origin;
  let fetched: Awaited<ReturnType<typeof fetchText>> | null = null;
  try {
    fetched = await fetchText(valid.url.toString());
  } catch {
    fetched = null;
  }

  const items: SeoItem[] = [];

  if (!fetched || !fetched.ok) {
    items.push({
      key: "reachable",
      label: "網站可連線",
      status: "fail",
      detail: fetched ? `伺服器回應 ${fetched.status}` : "無法連線或逾時",
      suggestion: "確認網站已上線且可公開存取，再重新檢測。",
    });
    return finalize(rawUrl, fetched?.finalUrl || rawUrl, checkedAt, items, false);
  }

  const html = fetched.text;
  const finalUrl = fetched.finalUrl;

  items.push({
    key: "reachable",
    label: "網站可連線",
    status: "pass",
    detail: `成功載入頁面 (HTTP ${fetched.status})`,
    suggestion: "維持網站穩定上線。",
  });

  const useHttps = finalUrl.startsWith("https://");
  items.push({
    key: "https",
    label: "HTTPS 加密",
    status: useHttps ? "pass" : "fail",
    detail: useHttps ? "已使用 HTTPS" : "未使用 HTTPS",
    suggestion: useHttps ? "保持憑證有效。" : "啟用 SSL/HTTPS，搜尋引擎與瀏覽器都會優先信任加密網站。",
  });

  const title = getTitle(html);
  const titleLen = title ? title.length : 0;
  items.push({
    key: "title",
    label: "頁面標題 (title)",
    status: !title ? "fail" : titleLen < 10 || titleLen > 60 ? "warn" : "pass",
    detail: title ? `「${title}」（${titleLen} 字）` : "未設定標題",
    suggestion: !title
      ? "加入 <title>，這是搜尋結果最重要的文字。"
      : titleLen < 10
      ? "標題偏短，建議 15-30 字，包含品牌與主要關鍵字。"
      : titleLen > 60
      ? "標題偏長，搜尋結果可能被截斷，建議 30 字內。"
      : "標題長度合適。",
  });

  const desc = getMetaContent(html, "name", "description");
  const descLen = desc ? desc.length : 0;
  items.push({
    key: "description",
    label: "頁面描述 (meta description)",
    status: !desc ? "fail" : descLen < 50 || descLen > 160 ? "warn" : "pass",
    detail: desc ? `${descLen} 字` : "未設定描述",
    suggestion: !desc
      ? "加入 meta description，吸引使用者在搜尋結果中點擊。"
      : descLen < 50
      ? "描述偏短，建議 60-150 字，清楚說明頁面內容與賣點。"
      : descLen > 160
      ? "描述偏長，可能被截斷，建議 80-150 字。"
      : "描述長度合適。",
  });

  const h1Count = countH1(html);
  items.push({
    key: "h1",
    label: "主標題 (H1)",
    status: h1Count === 1 ? "pass" : h1Count === 0 ? "fail" : "warn",
    detail: `偵測到 ${h1Count} 個 H1`,
    suggestion:
      h1Count === 1
        ? "H1 結構正確。"
        : h1Count === 0
        ? "加入一個 H1 作為頁面主標題，幫助搜尋引擎理解主題。"
        : "建議每頁只用一個 H1，其餘改用 H2/H3。",
  });

  const lang = getHtmlLang(html);
  items.push({
    key: "lang",
    label: "語言標記 (html lang)",
    status: lang ? "pass" : "warn",
    detail: lang ? `lang="${lang}"` : "未設定",
    suggestion: lang ? "語言標記正確。" : '在 <html> 加上 lang 屬性（例如 lang="zh-Hant"）。',
  });

  const viewport = getMetaContent(html, "name", "viewport");
  items.push({
    key: "viewport",
    label: "行動裝置適配 (viewport)",
    status: viewport ? "pass" : "fail",
    detail: viewport ? "已設定 viewport" : "未設定 viewport",
    suggestion: viewport
      ? "行動裝置適配正常。"
      : '加入 <meta name="viewport" content="width=device-width, initial-scale=1">，行動體驗是排名重要因素。',
  });

  items.push({
    key: "charset",
    label: "編碼宣告 (charset)",
    status: hasCharset(html) ? "pass" : "warn",
    detail: hasCharset(html) ? "已宣告 charset" : "未宣告 charset",
    suggestion: hasCharset(html) ? "編碼宣告正確。" : '加入 <meta charset="UTF-8"> 避免中文亂碼。',
  });

  items.push({
    key: "canonical",
    label: "標準網址 (canonical)",
    status: hasCanonical(html) ? "pass" : "warn",
    detail: hasCanonical(html) ? "已設定 canonical" : "未設定 canonical",
    suggestion: hasCanonical(html)
      ? "標準網址設定正確。"
      : "加入 canonical 連結，避免重複內容分散排名權重。",
  });

  const ogTitle = getMetaContent(html, "property", "og:title");
  const ogImage = getMetaContent(html, "property", "og:image");
  const ogDesc = getMetaContent(html, "property", "og:description");
  const ogCount = [ogTitle, ogImage, ogDesc].filter(Boolean).length;
  items.push({
    key: "opengraph",
    label: "社群分享標籤 (Open Graph)",
    status: ogCount >= 3 ? "pass" : ogCount === 0 ? "fail" : "warn",
    detail: `已設定 ${ogCount}/3（og:title、og:image、og:description）`,
    suggestion:
      ogCount >= 3
        ? "社群分享預覽完整。"
        : "補齊 og:title、og:description 與 og:image，分享到 LINE/Facebook 時才會有漂亮預覽。",
  });

  const noindex = isNoindex(html);
  items.push({
    key: "indexable",
    label: "可被搜尋引擎收錄",
    status: noindex ? "fail" : "pass",
    detail: noindex ? "偵測到 noindex，搜尋引擎不會收錄" : "允許收錄",
    suggestion: noindex
      ? "移除 robots meta 的 noindex，否則網站不會出現在搜尋結果。"
      : "頁面可正常被收錄。",
  });

  const [sitemapOk, robotsOk] = await Promise.all([
    headOk(`${origin}/sitemap.xml`),
    headOk(`${origin}/robots.txt`),
  ]);

  items.push({
    key: "sitemap",
    label: "Sitemap (sitemap.xml)",
    status: sitemapOk ? "pass" : "warn",
    detail: sitemapOk ? `找到 ${origin}/sitemap.xml` : "找不到 sitemap.xml",
    suggestion: sitemapOk
      ? "Sitemap 存在，記得提交到 Google Search Console。"
      : "建立 sitemap.xml 並提交到 Google Search Console，加速頁面被收錄。",
  });

  items.push({
    key: "robots",
    label: "Robots (robots.txt)",
    status: robotsOk ? "pass" : "warn",
    detail: robotsOk ? `找到 ${origin}/robots.txt` : "找不到 robots.txt",
    suggestion: robotsOk
      ? "robots.txt 存在，建議在其中加入 Sitemap 連結。"
      : "建立 robots.txt 指引搜尋引擎，並加入 Sitemap 連結。",
  });

  return finalize(rawUrl, finalUrl, checkedAt, items, true);
}

function finalize(
  url: string,
  finalUrl: string,
  checkedAt: string,
  items: SeoItem[],
  fetchedOk: boolean,
): SeoReport {
  const totalCount = items.length;
  const passCount = items.filter((i) => i.status === "pass").length;
  const score = totalCount > 0 ? Math.round((passCount / totalCount) * 100) : 0;
  return {
    url,
    finalUrl,
    fetchedOk,
    checkedAt,
    score,
    passCount,
    totalCount,
    items,
    markdown: buildMarkdown(url, finalUrl, checkedAt, passCount, totalCount, items, fetchedOk),
  };
}

function statusLabel(s: SeoStatus): string {
  return s === "pass" ? "通過" : s === "warn" ? "待加強" : "需修正";
}

function buildMarkdown(
  url: string,
  finalUrl: string,
  checkedAt: string,
  passCount: number,
  totalCount: number,
  items: SeoItem[],
  fetchedOk: boolean,
): string {
  const score = totalCount > 0 ? Math.round((passCount / totalCount) * 100) : 0;
  const dateStr = new Date(checkedAt).toLocaleString("zh-TW", { hour12: false });
  const lines: string[] = [];
  lines.push(`# SEO 優化清單`);
  lines.push("");
  lines.push(`- 檢測網址：${url}`);
  if (finalUrl && finalUrl !== url) lines.push(`- 實際載入：${finalUrl}`);
  lines.push(`- 檢測時間：${dateStr}`);
  lines.push(`- 總體分數：${score} 分（${passCount}/${totalCount} 項通過）`);
  lines.push("");

  if (!fetchedOk) {
    lines.push(`> 無法完整檢測網站，請先確認網站已上線且可公開存取。`);
    lines.push("");
  }

  const todo = items.filter((i) => i.status !== "pass");
  const done = items.filter((i) => i.status === "pass");

  lines.push(`## 待優化項目（${todo.length}）`);
  lines.push("");
  if (todo.length === 0) {
    lines.push(`- 太棒了，目前沒有需要修正的項目！`);
  } else {
    for (const i of todo) {
      lines.push(`### [${statusLabel(i.status)}] ${i.label}`);
      lines.push(`- 現況：${i.detail}`);
      lines.push(`- 建議：${i.suggestion}`);
      lines.push("");
    }
  }
  lines.push("");

  lines.push(`## 已通過項目（${done.length}）`);
  lines.push("");
  for (const i of done) {
    lines.push(`- ${i.label}：${i.detail}`);
  }
  lines.push("");
  lines.push(`---`);
  lines.push(`本清單由 AI大學|AI University 學員後台自動產生，僅供 SEO 優化參考。`);
  lines.push("");
  return lines.join("\n");
}
