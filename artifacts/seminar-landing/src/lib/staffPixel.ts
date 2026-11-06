// No customer fields, tokens or query strings may be included in pixel payloads.
// All founder-funnel events go through the funnelTracking gateway: production
// builds keep the existing Meta Pixel calls (now with eventID + journey keys);
// DEV / VITE_TRACKING_MODE=test|noop never reach the production Pixel/GA4/GTM.
import { trackFunnel, type TrackResult } from "./funnelTracking";

export const STAFF_COURSE = "ai-staff-gorkbot";

export function staffPixel(event: string, params: Record<string, unknown> = {}, key?: string, eventId?: string): TrackResult {
  return trackFunnel(event,
    { content_name: "AI 超級主理人", content_ids: [STAFF_COURSE], content_type: "product", ...params },
    { key, eventId });
}

/**
 * Legacy provider postMessage check. A `livecast:registered` message is NOT a
 * verified registration and must never emit CompleteRegistration; that event
 * only fires after the server-verified SellCase handoff on the thanks page.
 */
export function isStaffRegistrationMessage(event: MessageEvent, frame: Window | null, webinarId: string) {
  return !!frame && event.source === frame && event.origin === "https://icta-webinar.com"
    && event.data?.type === "livecast:registered" && event.data?.webinarId === webinarId;
}
