/**
 * Called only after the OAuth client's exact redirect URI has been verified.
 * Chromium applies form-action to the POST's redirect as well as its action.
 */
export function authorizationPageCsp(verifiedRedirectUri: string): string {
  const callback = new URL(verifiedRedirectUri);
  // Origin avoids copying caller-controlled path/query syntax into a CSP header.
  // Native clients use a custom URI scheme rather than a web origin.
  const destination = callback.origin === "null" ? callback.protocol : callback.origin;
  return `default-src 'none'; style-src 'unsafe-inline'; form-action 'self' ${destination}; frame-ancestors 'none'; base-uri 'none'`;
}
