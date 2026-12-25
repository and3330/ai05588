// Remembers that a visitor was sent here by an AI assistant, so a later order can be counted as an
// AI recommendation (finance report, "銷售頁來源成交").
//
// Kept first-party for 30 days: only which assistant and when, never what was asked or who the visitor is.
// A later visit from an ad or a campaign link (any utm_* or fbclid) replaces it: the last known way in wins.
// Assistants that send neither a referrer nor utm_source cannot be told apart from a direct visit.
// The assistant names are also listed in api-server/src/lib/aiReferralSource.ts.
// This file has no imports so it runs under `node --test`.

const ASSISTANTS: Record<string, string[]> = {
  chatgpt: ["chatgpt.com", "chat.openai.com", "chatgpt"],
  gemini: ["gemini.google.com", "gemini"],
  perplexity: ["perplexity.ai", "perplexity"],
  copilot: ["copilot.microsoft.com", "copilot.com", "copilot"],
  claude: ["claude.ai", "claude"],
  grok: ["grok.com", "grok"],
};
export const AI_REFERRAL_KEY = "aiu_ai_referral";
export const AI_REFERRAL_TTL_MS = 30 * 86_400_000;

type Store = { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void };
export interface AiReferralDeps { search: string; referrer: string; store: Store | null; now: number }

/** The assistant a utm_source value or a host name belongs to. */
function assistantOf(value: string): string | undefined {
  const name = value.trim().toLowerCase().replace(/^www\./, "");
  return Object.keys(ASSISTANTS).find(id => ASSISTANTS[id].includes(name));
}

/** Call once on page load, before anything drops the query string. */
export function captureAiReferral(deps: AiReferralDeps = browserDeps()) {
  const params = new URLSearchParams(deps.search);
  const campaign = params.get("utm_source") || "";
  const hasCampaign = [...params.keys()].some(key => key.startsWith("utm_") || key === "fbclid");
  let host = "";
  try { host = new URL(deps.referrer).hostname; } catch { /* no referrer */ }
  const assistant = assistantOf(campaign) ?? (hasCampaign ? undefined : assistantOf(host));
  if (assistant) deps.store?.setItem(AI_REFERRAL_KEY, JSON.stringify({ assistant, at: deps.now }));
  else if (hasCampaign) deps.store?.removeItem(AI_REFERRAL_KEY);
}

/** The order source to send at checkout: the page's own source, marked when an AI assistant sent the buyer. */
export function withAiReferral(source: string, deps: AiReferralDeps = browserDeps()): string {
  try {
    const saved = JSON.parse(deps.store?.getItem(AI_REFERRAL_KEY) || "null") as { assistant?: string; at?: number } | null;
    if (saved?.assistant && Object.hasOwn(ASSISTANTS, saved.assistant) && typeof saved.at === "number"
      && deps.now - saved.at < AI_REFERRAL_TTL_MS) return `ai_${saved.assistant}|${source}`;
  } catch { /* a source must never block a payment */ }
  return source;
}

function browserDeps(): AiReferralDeps {
  let store: Store | null = null;
  try { store = window.localStorage; } catch { /* storage blocked */ }
  return { search: window.location.search, referrer: document.referrer, store, now: Date.now() };
}
