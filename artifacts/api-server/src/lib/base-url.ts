export function getBaseUrl(): string {
  const domain = process.env.REPLIT_DEV_DOMAIN
    || process.env.REPLIT_DOMAINS?.split(",")[0]
    || "localhost:3000";
  return `https://${domain}`;
}
