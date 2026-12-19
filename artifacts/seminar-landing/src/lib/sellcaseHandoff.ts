import { currentAdAttribution } from "./adAttribution";

export type HandoffResult = {
  kind: "instant" | "scheduled"; registrationId: string; webinarId: string;
  title: string; startsAt?: string; watchUrl?: string;
};
declare global { interface Window { takeSellCaseHandoff?: () => string | null; } }
// One promise per document: React StrictMode cannot consume a handoff twice.
const pending = new Map<string, Promise<HandoffResult>>();
export type HandoffFunnel = "staff" | "entrepreneur" | `course:${string}`;
export function loadHandoff(funnel: HandoffFunnel = "staff"): Promise<HandoffResult> {
  const existing = pending.get(funnel);
  if (existing) return existing;
  const handoff = window.takeSellCaseHandoff?.();
  const promise = (async () => {
    const request = async (path: string, body?: object) => {
      const response = await fetch(`/api/sellcase/handoff/${path}?funnel=${encodeURIComponent(funnel)}`, {
        method: body ? "POST" : "GET", credentials: "include", cache: "no-store",
        ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || "無法確認報名，請查看通知信或聯絡客服");
      }
      return response.json();
    };
    if (handoff) {
      await request("session", {});
      // Ad attribution (utm_*, fbclid, fbc, fbp) is stored with the verified registration.
      let attribution: Record<string, string> = {};
      try { attribution = currentAdAttribution(); } catch { /* analytics only */ }
      return request("exchange", Object.keys(attribution).length ? { handoff, attribution } : { handoff });
    }
    return request("result");
  })();
  pending.set(funnel, promise);
  return promise;
}
