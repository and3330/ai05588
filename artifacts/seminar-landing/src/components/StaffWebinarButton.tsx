import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { SellCaseRegistrationModal } from "./SellCaseRegistrationModal";

// Public staff-course registration CTA. Driven solely by the server-validated
// GET /api/sellcase/registration. No widget script is ever loaded here and no
// payment/eWebinar link is used as a fallback.
interface Registration { canRegister: boolean; registrationUrl: string | null; webinarId?: string | null; webinarTitle: string | null; reason: string | null }

const FALLBACK = "說明會報名尚未開放，敬請期待。";

function safeHttps(url: string | null): string | null {
  if (!url) return null;
  try { const u = new URL(url); return u.origin === "https://icta-webinar.com" && !u.username && !u.password ? u.toString() : null; } catch { return null; }
}

export function StaffWebinarButton({ className, testId, label = "立即報名" }: { className: string; testId: string; label?: string }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<{ loading: boolean; reg: Registration | null }>({ loading: true, reg: null });
  useEffect(() => {
    const ctrl = new AbortController();
    fetch("/api/sellcase/registration", { signal: ctrl.signal, cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((reg) => setState({ loading: false, reg }))
      .catch(() => { if (!ctrl.signal.aborted) setState({ loading: false, reg: null }); });
    return () => ctrl.abort();
  }, []);

  const url = state.reg?.canRegister ? safeHttps(state.reg.registrationUrl) : null;
  if (url) {
    return <><button type="button" onClick={() => setOpen(true)} data-testid={testId} className={className}
      aria-haspopup="dialog" aria-label={state.reg?.webinarTitle ? `${label}：${state.reg.webinarTitle}` : label}>
      {label} <ArrowRight aria-hidden className="h-4 w-4 shrink-0" />
    </button><SellCaseRegistrationModal open={open} onOpenChange={setOpen} registrationUrl={url}
      webinarId={state.reg?.webinarId} title={state.reg?.webinarTitle || "說明會報名"} /></>;
  }
  // Unavailable or still checking: no button or link at all, only a status message.
  return <p role="status" aria-live="polite" data-testid={`${testId}-reason`} className="mt-2 text-sm text-[hsl(240_10%_32%)]">
    {state.loading ? "正在確認說明會報名狀態" : state.reg?.reason || FALLBACK}
  </p>;
}
