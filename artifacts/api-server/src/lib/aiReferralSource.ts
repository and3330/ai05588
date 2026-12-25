/**
 * Orders from buyers an AI assistant sent here carry "ai_<assistant>|<page source>" as their source.
 * The public site writes it (seminar-landing/src/lib/aiReferral.ts); it is a statistic, never a reason to grant anything.
 */
const ASSISTANT_NAMES: Record<string, string> = {
  chatgpt: "ChatGPT", gemini: "Gemini", perplexity: "Perplexity", copilot: "Copilot", claude: "Claude", grok: "Grok",
};

/** "AI 推薦（ChatGPT）" for a marked source, otherwise undefined. */
export function aiReferralLabel(source: string | null | undefined): string | undefined {
  const id = /^ai_([a-z]+)\|/.exec(source ?? "")?.[1];
  return id && Object.hasOwn(ASSISTANT_NAMES, id) ? `AI 推薦（${ASSISTANT_NAMES[id]}）` : undefined;
}

/** Course orders keep their source inside the order note; only an AI mark is read from it. */
export function aiSourceFromOrderNote(note: string | null | undefined): string | null {
  if (!note?.includes('"ai_')) return null;
  try {
    const source = (JSON.parse(note) as { source?: unknown } | null)?.source;
    return typeof source === "string" && aiReferralLabel(source) ? source : null;
  } catch { return null; }
}
