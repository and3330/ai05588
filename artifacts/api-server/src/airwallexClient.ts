let cachedToken: { token: string; expiresAt: number } | null = null;

function getConfig() {
  const clientId = process.env.AIRWALLEX_CLIENT_ID;
  const apiKey = process.env.AIRWALLEX_API_KEY;
  const isDemo = process.env.AIRWALLEX_ENV !== "prod";
  const baseUrl = isDemo
    ? "https://api-demo.airwallex.com"
    : "https://api.airwallex.com";

  return { clientId, apiKey, baseUrl, isDemo };
}

export function isAirwallexConfigured(): boolean {
  const { clientId, apiKey } = getConfig();
  return !!(clientId && apiKey);
}

export async function getAirwallexToken(): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAt) {
    return cachedToken.token;
  }

  const { clientId, apiKey, baseUrl } = getConfig();
  if (!clientId || !apiKey) {
    throw new Error("AIRWALLEX_CLIENT_ID and AIRWALLEX_API_KEY must be set");
  }

  const res = await fetch(`${baseUrl}/api/v1/authentication/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-client-id": clientId,
      "x-api-key": apiKey,
    },
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Airwallex auth failed: ${res.status} ${body}`);
  }

  const data = (await res.json()) as { token: string; expires_at: string };
  cachedToken = {
    token: data.token,
    expiresAt: new Date(data.expires_at).getTime() - 60_000,
  };

  return cachedToken.token;
}

export async function airwallexRequest(
  method: string,
  path: string,
  body?: unknown,
): Promise<unknown> {
  const { baseUrl } = getConfig();
  const token = await getAirwallexToken();

  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`Airwallex API ${method} ${path} failed: ${res.status} ${errBody}`);
  }

  return res.json();
}

export function getAirwallexBaseUrl(): string {
  const { isDemo } = getConfig();
  return isDemo
    ? "https://checkout-demo.airwallex.com"
    : "https://checkout.airwallex.com";
}

export function getAirwallexEnv(): "demo" | "prod" {
  const { isDemo } = getConfig();
  return isDemo ? "demo" : "prod";
}

export function buildHostedCheckoutUrl(params: {
  intentId: string;
  clientSecret: string;
  currency: string;
  countryCode?: string;
  successUrl?: string;
  failUrl?: string;
  customerEmail?: string;
  customerName?: string;
}): string {
  const base = getAirwallexBaseUrl();
  const env = getAirwallexEnv();
  const qs = new URLSearchParams({
    intent_id: params.intentId,
    client_secret: params.clientSecret,
    mode: "payment",
    currency: params.currency,
    env,
  });
  if (params.countryCode) qs.set("country_code", params.countryCode);
  if (params.successUrl) qs.set("successUrl", params.successUrl);
  if (params.failUrl) qs.set("failUrl", params.failUrl);
  if (params.customerEmail) qs.set("customer_email", params.customerEmail);
  if (params.customerName) qs.set("customer_name", params.customerName);
  return `${base}/#/standalone/checkout?${qs.toString()}`;
}
