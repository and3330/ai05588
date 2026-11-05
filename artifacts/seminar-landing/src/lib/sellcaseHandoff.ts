export type HandoffResult = {
  kind: "instant" | "scheduled"; registrationId: string; webinarId: string;
  title: string; startsAt?: string; watchUrl?: string;
};
declare global { interface Window { takeSellCaseHandoff?: () => string | null; } }
// One promise per document: React StrictMode cannot consume a handoff twice.
let pending: Promise<HandoffResult> | undefined;
export function loadHandoff(): Promise<HandoffResult> {
  if (pending) return pending;
  const handoff = window.takeSellCaseHandoff?.();
  pending = (async () => {
    const request = async (path: string, body?: object) => {
      const response = await fetch(`/api/sellcase/handoff/${path}`, {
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
      return request("exchange", { handoff });
    }
    return request("result");
  })();
  return pending;
}
