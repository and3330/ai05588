import { isIP } from "node:net";

/**
 * Validates and normalises a public official website URL submitted by students.
 *
 * Rules:
 *  - Required (non-empty after trimming)
 *  - Only http:// or https:// schemes
 *  - No credentials (no user:password@ in URL)
 *  - Valid public hostname – not localhost, not a bare IP in private/loopback ranges
 *  - Max 2000 characters (after trimming)
 *  - Returns the normalised URL string on success, throws with a user-facing message on failure.
 *
 * We do NOT fetch the URL.
 */

function isNonPublicIp(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, "").toLowerCase();
  const version = isIP(host);
  if (version === 4) {
    const [a, b] = host.split(".").map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0) ||
      (a === 192 && b === 0 && host.startsWith("192.0.2.")) ||
      (a === 198 && (b === 18 || b === 19 || b === 51)) ||
      (a === 203 && b === 0 && host.startsWith("203.0.113.")) ||
      a >= 224
    );
  }
  if (version === 6) {
    if (host === "::" || host === "::1" || host.startsWith("fc") || host.startsWith("fd")) {
      return true;
    }
    if (/^fe[89ab]/.test(host) || host.startsWith("2001:db8:")) {
      return true;
    }
    const mappedV4 = host.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/)?.[1];
    return mappedV4 ? isNonPublicIp(mappedV4) : false;
  }
  return false;
}

export function validateOfficialWebsiteUrl(raw: unknown): string {
  if (typeof raw !== "string" || raw.trim() === "") {
    throw new Error("officialWebsiteUrl 為必填欄位");
  }

  const trimmed = raw.trim();

  if (trimmed.length > 2000) {
    throw new Error("officialWebsiteUrl 超過 2000 字元上限");
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error("officialWebsiteUrl 格式不正確，請輸入完整網址（例如：https://example.com）");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("officialWebsiteUrl 僅支援 http:// 或 https:// 開頭的網址");
  }

  if (parsed.username || parsed.password) {
    throw new Error("officialWebsiteUrl 不可包含帳號或密碼");
  }

  const hostname = parsed.hostname.toLowerCase();

  if (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    hostname.endsWith(".test") ||
    hostname.endsWith(".invalid") ||
    hostname.endsWith(".example") ||
    hostname === "" ||
    isNonPublicIp(hostname)
  ) {
    throw new Error("officialWebsiteUrl 必須是公開可存取的網址，不可使用 localhost 或內網位址");
  }

  // A domain needs a suffix; public IP literals are allowed.
  if (!hostname.includes(".") && isIP(hostname.replace(/^\[|\]$/g, "")) === 0) {
    throw new Error("officialWebsiteUrl 必須是有效的網域名稱");
  }

  return parsed.toString();
}
