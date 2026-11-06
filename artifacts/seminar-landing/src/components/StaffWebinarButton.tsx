import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { SellCaseRegistrationModal } from "./SellCaseRegistrationModal";
import { staffPixel } from "../lib/staffPixel";

// Public staff-course registration CTA. Driven solely by the server-validated
// GET /api/sellcase/registration. No widget script is ever loaded here and no
// payment/eWebinar link is used as a fallback.
interface Registration { canRegister: boolean; registrationUrl: string | null; webinarId?: string | null; webinarTitle: string | null; reason: string | null }

const FALLBACK = "體驗課報名尚未開放，敬請期待。";
const experienceLabel = (text: string) => text.replace(/說明會|講座/g, "體驗課");

function safeHttps(url: string | null): string | null {
  if (!url) return null;
  try { const u = new URL(url); return u.origin === "https://icta-webinar.com" && !u.username && !u.password ? u.toString() : null; } catch { return null; }
}

export function StaffWebinarButton({ className, testId, id, label = "參加限時免費體驗課" }: { className: string; testId: string; id?: string; label?: string }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<{ loading: boolean; reg: Registration | null }>({ loading: true, reg: null });
  useEffect(() => {
    const ctrl = new AbortController();
    const timeout = window.setTimeout(() => {
      ctrl.abort();
      setState({ loading: false, reg: null });
    }, 15000);
    fetch("/api/sellcase/registration", { signal: ctrl.signal, cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((reg) => setState({ loading: false, reg }))
      .catch(() => { if (!ctrl.signal.aborted) setState({ loading: false, reg: null }); })
      .finally(() => clearTimeout(timeout));
    return () => { clearTimeout(timeout); ctrl.abort(); };
  }, []);

  const url = state.reg?.canRegister ? safeHttps(state.reg.registrationUrl) : null;
    return <><button id={id} type="button" onClick={() => { staffPixel("StaffWebinarClick", { location: testId }); staffPixel("RegisterClick", { location: testId, webinar_id: state.reg?.webinarId ?? undefined }); setOpen(true); }} data-testid={testId} className={className}
      aria-haspopup="dialog" aria-label={state.reg?.webinarTitle ? `${label}：${experienceLabel(state.reg.webinarTitle)}` : label}>
      {label} <ArrowRight aria-hidden className="h-4 w-4 shrink-0" />
    </button><SellCaseRegistrationModal open={open} onOpenChange={setOpen} registrationUrl={url || ""}
      pending={state.loading} unavailableReason={!state.loading && !url ? experienceLabel(state.reg?.reason || FALLBACK) : undefined}
      webinarId={state.reg?.webinarId} title={experienceLabel(state.reg?.webinarTitle || "體驗課報名")} /></>;
}
