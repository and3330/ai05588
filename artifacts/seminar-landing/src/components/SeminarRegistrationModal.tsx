import { useEffect, useState } from "react";
import { SellCaseRegistrationModal } from "./SellCaseRegistrationModal";
import { OPEN_SEMINAR_REGISTRATION, SEMINAR_REGISTER_URL, SEMINAR_WEBINAR_ID } from "../lib/seminar";

/** One shared dialog for all entrepreneur seminar CTAs, including SPA routes. */
export function SeminarRegistrationModal() {
  const [open, setOpen] = useState(false);
  const [registrationUrl, setRegistrationUrl] = useState(SEMINAR_REGISTER_URL);
  useEffect(() => {
    const show = (event: Event) => {
      const candidate = (event as CustomEvent<{ registrationUrl?: string }>).detail?.registrationUrl;
      try {
        const url = new URL(candidate || SEMINAR_REGISTER_URL);
        const expected = new URL(SEMINAR_REGISTER_URL);
        if (url.origin !== expected.origin || url.pathname !== expected.pathname || url.username || url.password) return;
        setRegistrationUrl(url.href);
        setOpen(true);
      } catch { /* Do not open arbitrary URLs from custom events. */ }
    };
    window.addEventListener(OPEN_SEMINAR_REGISTRATION, show);
    return () => window.removeEventListener(OPEN_SEMINAR_REGISTRATION, show);
  }, []);
  return <SellCaseRegistrationModal open={open} onOpenChange={setOpen}
    registrationUrl={registrationUrl} webinarId={SEMINAR_WEBINAR_ID}
    title="免費報名 AI 創業家線上說明會" funnel="entrepreneur" />;
}
