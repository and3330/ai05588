// No customer fields, tokens or query strings may be included in pixel payloads.
export const STAFF_COURSE = "ai-staff-gorkbot";
const sent = new Set<string>();

/**
 * A keyed event (registration or order) is sent once per browser: the key is kept in
 * localStorage (older builds used sessionStorage, which is still honoured) and is also
 * passed to Meta as eventID so a repeated copy of the same event can be de-duplicated.
 */
export function staffPixel(event: string, params: Record<string, unknown> = {}, key?: string) {
  const storageKey = key ? `staff-pixel:${event}:${key}` : "";
  if (storageKey) {
    if (sent.has(storageKey)) return;
    try { if (localStorage.getItem(storageKey)) return; } catch { /* storage optional */ }
    try { if (sessionStorage.getItem(storageKey)) return; } catch { /* storage optional */ }
  }
  if (typeof window.fbq !== "function") return;
  try {
    window.fbq(
      ["ViewContent", "InitiateCheckout", "AddPaymentInfo", "CompleteRegistration", "Purchase"].includes(event) ? "track" : "trackCustom",
      event,
      { content_name: "AI 超級員工", content_ids: [STAFF_COURSE], content_type: "product", ...params },
      ...(key ? [{ eventID: key }] : []),
    );
    if (storageKey) {
      sent.add(storageKey);
      try { localStorage.setItem(storageKey, "1"); } catch { /* storage optional */ }
    }
  } catch { /* Analytics must never interrupt registration or payment. */ }
}

export function isStaffRegistrationMessage(event: MessageEvent, frame: Window | null, webinarId: string) {
  return !!frame && event.source === frame && event.origin === "https://icta-webinar.com"
    && event.data?.type === "livecast:registered" && event.data?.webinarId === webinarId;
}
