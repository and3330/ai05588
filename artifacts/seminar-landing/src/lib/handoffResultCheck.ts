import type { HandoffFunnel } from "./sellcaseHandoff";

export type ResultCheckDeps = {
  fetchImpl?: (url: string, init: RequestInit) => Promise<Response>;
  sleep?: (ms: number) => Promise<void>;
  attempts?: number;
};

/**
 * Parent-window check after the embedded thanks page reports "handoff-ready".
 * The embedded page sends no conversions, so the parent's navigation to the thanks URL is the only
 * place a registration is counted. Transient failures (network error, 5xx) of the read-only,
 * session-bound result are retried; a 4xx or a result for another webinar is final (false).
 * No check is relaxed: the result must match the embedded webinar and carry a registrationId.
 */
export async function verifiedHandoffResult(funnel: HandoffFunnel, webinarId: string, deps: ResultCheckDeps = {}): Promise<boolean> {
  const fetchImpl = deps.fetchImpl ?? ((url, init) => fetch(url, init));
  const sleep = deps.sleep ?? (ms => new Promise<void>(resolve => setTimeout(resolve, ms)));
  const attempts = deps.attempts ?? 3;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    let r: Response | null = null;
    try { r = await fetchImpl(`/api/sellcase/handoff/result?funnel=${encodeURIComponent(funnel)}`, { credentials: "include", cache: "no-store" }); }
    catch { r = null; }
    if (r && r.status < 500) {
      if (!r.ok) return false;
      const result = await r.json().catch(() => null);
      return !!result && result.webinarId === webinarId && !!result.registrationId;
    }
    if (attempt < attempts) await sleep(800 * attempt);
  }
  return false;
}
