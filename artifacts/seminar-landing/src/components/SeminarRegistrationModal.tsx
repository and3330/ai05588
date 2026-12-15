import { useEffect, useState } from "react";
import { SellCaseRegistrationModal } from "./SellCaseRegistrationModal";
import { OPEN_SEMINAR_REGISTRATION } from "../lib/seminar";

/** One shared dialog for all entrepreneur seminar CTAs, including SPA routes. */
export function SeminarRegistrationModal() {
  const [open, setOpen] = useState(false);
  const [registration, setRegistration] = useState<{ url: string; webinarId?: string; title?: string } | null>(null);
  const [pending, setPending] = useState(false);
  const [reason, setReason] = useState<string>();
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(OPEN_SEMINAR_REGISTRATION, show);
    return () => window.removeEventListener(OPEN_SEMINAR_REGISTRATION, show);
  }, []);
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const fallback = "體驗課報名尚未開放，請稍後再試。";
    setPending(true); setRegistration(null); setReason(undefined);
    const timeout = window.setTimeout(() => {
      controller.abort(); setPending(false); setReason(fallback);
    }, 15000);
    fetch("/api/sellcase/registration", { signal: controller.signal, cache: "no-store" })
      .then(async response => {
        if (!response.ok) throw new Error(fallback);
        const data = await response.json();
        if (controller.signal.aborted) return;
        if (!data.canRegister || !data.registrationUrl) {
          setReason(data.reason || fallback); return;
        }
        const url = new URL(data.registrationUrl);
        if (url.origin !== "https://icta-webinar.com" || url.username || url.password) throw new Error(fallback);
        const params = new URLSearchParams(window.location.search);
        for (const key of ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"]) {
          const value = params.get(key);
          if (value) url.searchParams.set(key, value.slice(0, 500));
        }
        setRegistration({ url: url.href, webinarId: data.webinarId, title: data.webinarTitle });
      })
      .catch(() => { if (!controller.signal.aborted) setReason(fallback); })
      .finally(() => { clearTimeout(timeout); if (!controller.signal.aborted) setPending(false); });
    return () => { clearTimeout(timeout); controller.abort(); };
  }, [open]);
  return <SellCaseRegistrationModal open={open} onOpenChange={setOpen}
    registrationUrl={registration?.url || ""} webinarId={registration?.webinarId}
    pending={pending} unavailableReason={reason}
    title={registration?.title || "免費報名 AI 超級員工體驗課"} funnel="staff"
    staffThanksPath="/physical-classes/thanks/vibecoding" />;
}
