/**
 * Called only after the OAuth client's exact redirect URI has been verified.
 * Chromium applies form-action to the POST's redirect as well as its action.
 */
export function authorizationPageCsp(verifiedRedirectUri: string): string {
  const callback = new URL(verifiedRedirectUri);
  // Origin avoids copying caller-controlled path/query syntax into a CSP header.
  // Native clients use a custom URI scheme rather than a web origin.
  const destination = callback.origin === "null" ? callback.protocol : callback.origin;
  const sibling = wwwSiblingOrigin(callback);
  const destinations = sibling ? `${destination} ${sibling}` : destination;
  return `default-src 'none'; style-src 'unsafe-inline'; form-action 'self' ${destinations}; frame-ancestors 'none'; base-uri 'none'`;
}

/**
 * Callbacks such as https://www.cursor.com/... 308 to https://cursor.com/..., and
 * form-action is enforced on every hop, so pair www and apex for HTTPS domain names.
 */
function wwwSiblingOrigin(callback: URL): string | null {
  if (callback.protocol !== "https:") return null;
  const host = callback.hostname;
  // URL normalises IPv4 forms to dotted decimal; IPv6 hosts are bracketed.
  if (host.startsWith("[") || /^\d+\.\d+\.\d+\.\d+$/.test(host)) return null;
  if (host === "localhost" || host.endsWith(".localhost") || !host.includes(".")) return null;
  const pair = host.startsWith("www.") ? host.slice(4) : `www.${host}`;
  if (!pair.includes(".")) return null;
  return `https://${pair}${callback.port ? `:${callback.port}` : ""}`;
}
