import { IntegrationError } from "./integrations/security";

export const SELLCASE_ORIGIN = "https://icta-webinar.com";
export const DESTINATION = "https://noncodingai.com";
export const ENTREPRENEUR_WEBINAR_ID = "f9c686d9-1a2c-47aa-bccf-8bcc3af2dc98";
export type HandoffFunnel = "staff" | "entrepreneur" | `course:${string}`;
/** A course funnel names a course slug only; its live room is always looked up on the server. */
export function handoffFunnel(raw: unknown): HandoffFunnel {
  if (raw === undefined || raw === "staff") return "staff";
  if (raw === "entrepreneur") return "entrepreneur";
  if (typeof raw === "string" && /^course:[a-z0-9](?:[a-z0-9-]{0,98}[a-z0-9])?$/.test(raw)) return raw as HandoffFunnel;
  throw new IntegrationError(400, "報名流程無效");
}
export type VerifiedRegistration = {
  kind: "instant" | "scheduled"; registrationId: string; webinarId: string;
  title: string; startsAt?: string; watchUrl?: string;
};

export function parseHandoffResult(raw: unknown, expectedId: string, title: string): VerifiedRegistration {
  if (!raw || typeof raw !== "object") throw new IntegrationError(502, "無法驗證報名資訊");
  const v = raw as Record<string, unknown>;
  if (v.webinarId !== expectedId || typeof v.registrationId !== "string" ||
      !/^[a-zA-Z0-9_-]{1,200}$/.test(v.registrationId)) throw new IntegrationError(502, "報名資料與目前直播間不符");
  let startsAt: string | undefined;
  if (v.selectedSession !== null) {
    if (typeof v.selectedSession !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(v.selectedSession) ||
        !Number.isFinite(Date.parse(v.selectedSession))) throw new IntegrationError(502, "場次時間格式無效");
    startsAt = new Date(v.selectedSession).toISOString();
  }
  let watchUrl: string | undefined;
  if (v.watchUrl !== undefined) {
    if (typeof v.watchUrl !== "string" || v.watchUrl.length > 4096) throw new IntegrationError(502, "觀看連結格式無效");
    let url: URL;
    try { url = new URL(v.watchUrl, SELLCASE_ORIGIN); } catch { throw new IntegrationError(502, "觀看連結格式無效"); }
    if (url.origin !== SELLCASE_ORIGIN || url.username || url.password ||
        url.pathname !== `/webinar/${expectedId}`) throw new IntegrationError(502, "觀看連結來源無效");
    watchUrl = url.href;
  }
  // Contact data is deliberately discarded. A past selectedSession remains scheduled.
  return { kind: startsAt ? "scheduled" : "instant", registrationId: v.registrationId,
    webinarId: expectedId, title, ...(startsAt ? { startsAt } : {}), ...(watchUrl ? { watchUrl } : {}) };
}

export async function exchangeHandoff(handoff: string, secret: string, expectedId: string, title: string) {
  let response: Response;
  try {
    response = await fetch(`${SELLCASE_ORIGIN}/api/external/handoffs/exchange`, {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(10000),
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${secret}`,
        "X-External-Destination": DESTINATION },
      body: JSON.stringify({ handoff }),
    });
  } catch { throw new IntegrationError(502, "交接結果無法確認，請使用報名通知或聯絡客服；請勿重複報名。"); }
  if (!response.ok) throw new IntegrationError(response.status === 401 ? 410 : 502,
    response.status === 401 ? "交接已失效或已使用，請查看報名通知或聯絡客服。" : "報名交接設定無法驗證，請聯絡客服。");
  try { return parseHandoffResult(await response.json(), expectedId, title); }
  catch (e) { if (e instanceof IntegrationError) throw e; throw new IntegrationError(502, "無法讀取報名結果"); }
}
