export function getBaseUrl(): string {
  if (process.env.SITE_BASE_URL) {
    return process.env.SITE_BASE_URL.replace(/\/+$/, "");
  }

  if (process.env.NODE_ENV === "production") {
    return "https://noncodingai.com";
  }

  const domain = process.env.REPLIT_DEV_DOMAIN
    || process.env.REPLIT_DOMAINS?.split(",")[0]
    || "localhost:3000";
  return `https://${domain}`;
}
