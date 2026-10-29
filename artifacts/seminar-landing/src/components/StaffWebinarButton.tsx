import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";

// Public staff-course registration CTA. Driven solely by the server-validated
// GET /api/sellcase/registration. No widget script is ever loaded here and no
// payment/eWebinar link is used as a fallback.
interface Registration { canRegister: boolean; registrationUrl: string | null; webinarTitle: string | null; reason: string | null }

const FALLBACK = "說明會報名尚未開放，敬請期待。";

function safeHttps(url: string | null): string | null {
  if (!url) return null;
  try { const u = new URL(url); return u.protocol === "https:" ? u.toString() : null; } catch { return null; }
}

export function StaffWebinarButton({ className, testId }: { className: string; testId: string }) {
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
    return <a href={url} target="_blank" rel="noopener noreferrer" data-testid={testId} className={className}
      aria-label={state.reg?.webinarTitle ? `立即報名：${state.reg.webinarTitle}（另開新視窗）` : "立即報名（另開新視窗）"}>
      立即報名 <ArrowRight aria-hidden className="h-4 w-4" />
    </a>;
  }
  // Unavailable or still checking: no button or link at all, only a status message.
  return <p role="status" aria-live="polite" data-testid={`${testId}-reason`} className="mt-2 text-sm text-[hsl(240_10%_32%)]">
    {state.loading ? "正在確認說明會報名狀態" : state.reg?.reason || FALLBACK}
  </p>;
}
