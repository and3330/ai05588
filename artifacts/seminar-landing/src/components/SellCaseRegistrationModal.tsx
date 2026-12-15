import { useEffect, useMemo, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Loader2, X } from "lucide-react";
import type { HandoffFunnel } from "../lib/sellcaseHandoff";
import { currentAdAttribution, withAdAttribution } from "../lib/adAttribution";
import { verifiedHandoffResult } from "../lib/handoffResultCheck";

const ORIGIN = "https://icta-webinar.com";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Same-origin thanks pages a verified "staff" (shared live room) registration may land on. */
export type StaffThanksPath = "/physical-classes/thanks" | "/physical-classes/thanks/vibecoding";

export function SellCaseRegistrationModal({ open, onOpenChange, registrationUrl, webinarId, title, pending = false, unavailableReason, funnel = "staff", staffThanksPath = "/physical-classes/thanks" }: {
  open: boolean; onOpenChange: (open: boolean) => void; registrationUrl: string;
  webinarId?: string | null; title: string; pending?: boolean; unavailableReason?: string;
  funnel?: HandoffFunnel;
  /** AI 創業家 shares the staff live room but lands on its own page under the same URL prefix. */
  staffThanksPath?: StaffThanksPath;
}) {
  const [loaded, setLoaded] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const [failed, setFailed] = useState(false);
  const [viewport, setViewport] = useState<{ height: number; top: number } | null>(null);
  // Read once per opening: a cookie set later (e.g. _fbp) must not change the iframe src and reload the form.
  const attribution = useMemo(() => { try { return currentAdAttribution(); } catch { return {}; } }, [open, registrationUrl]);
  let embedUrl: string | null = null;
  try {
    const url = new URL(registrationUrl);
    if (url.origin === ORIGIN && !url.username && !url.password) {
      const id = webinarId || url.pathname.split("/").find((part) => UUID.test(part));
      if (id && UUID.test(id)) {
        const embed = new URL(`${ORIGIN}/embed/register/${id}`);
        for (const key of ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"]) {
          const value = url.searchParams.get(key);
          if (value) embed.searchParams.set(key, value.slice(0, 500));
        }
        // The visitor's own ad parameters win over the utm_* in the configured registration URL.
        withAdAttribution(embed, attribution);
        embedUrl = embed.href;
      }
    }
  } catch { /* Fail closed for malformed URLs. */ }

  useEffect(() => {
    if (!open || !embedUrl) return;
    const id = new URL(embedUrl).pathname.split("/").pop()!;
    let navigating = false;
    const receive = (event: MessageEvent) => {
      if (event.source === frame.current?.contentWindow && event.origin === window.location.origin &&
          event.data?.type === "ai-university:handoff-ready") {
        if (navigating) return;
        navigating = true;
        // The embedded thanks page sends no conversions: this navigation is where a registration counts.
        void verifiedHandoffResult(funnel, id).then(ok => {
          if (!ok) { navigating = false; return; }
          window.location.assign(funnel === "entrepreneur" ? "/thank-you"
            : funnel === "staff" ? staffThanksPath
            : `/seminar-thanks/${encodeURIComponent(funnel.slice("course:".length))}`);
        }).catch(() => { navigating = false; /* Embedded result and support remain visible. */ });
        return;
      }
      // Legacy provider postMessages do not prove a server-verified registration.
      // Conversion is emitted only by the verified top-level thanks page.
    };
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, [open, embedUrl, funnel, staffThanksPath]);

  useEffect(() => {
    if (!open) return;
    setLoaded(false); setFailed(false);
    const vv = window.visualViewport;
    const resize = () => setViewport(vv ? { height: vv.height, top: vv.offsetTop } : null);
    resize();
    vv?.addEventListener("resize", resize);
    vv?.addEventListener("scroll", resize);
    return () => {
      vv?.removeEventListener("resize", resize);
      vv?.removeEventListener("scroll", resize);
    };
  }, [open, embedUrl]);

  return <Dialog.Root open={open} onOpenChange={onOpenChange}>
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-[100] bg-black/60" />
      <Dialog.Content
        className="fixed left-1/2 z-[101] flex w-[calc(100%-16px)] max-w-[480px] -translate-x-1/2 flex-col overflow-hidden rounded-2xl border border-violet-200 bg-white text-slate-900 shadow-2xl"
        style={{ top: viewport ? viewport.top + viewport.height / 2 : "50%", transform: "translateY(-50%)", height: `min(760px, ${viewport ? `${Math.max(160, viewport.height - 16)}px` : "calc(100dvh - 16px)"})` }}>
        <header className="relative shrink-0 border-b bg-violet-50 px-5 py-4 pr-16">
          <Dialog.Title className="text-lg font-bold">{title}</Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-slate-600">填寫下方表單，完成說明會報名。</Dialog.Description>
          <Dialog.Close aria-label="關閉報名視窗" className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-lg hover:bg-violet-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-600">
            <X aria-hidden className="h-5 w-5" />
          </Dialog.Close>
        </header>
        <div className="relative min-h-0 flex-1 overflow-auto overscroll-contain">
          {pending && <div role="status" className="flex items-center justify-center gap-2 p-8 text-sm">
            <Loader2 aria-hidden className="h-5 w-5 motion-safe:animate-spin" />正在載入報名表單…
          </div>}
          {unavailableReason && <p role="status" className="p-8 text-center text-sm text-slate-600">{unavailableReason}</p>}
          {!loaded && !failed && embedUrl && <div role="status" className="absolute inset-x-0 top-4 flex justify-center gap-2 bg-white p-3 text-sm">
            <Loader2 aria-hidden className="h-5 w-5 motion-safe:animate-spin" />正在載入報名表單…
          </div>}
          {embedUrl && <iframe ref={frame} key={embedUrl} src={embedUrl} title="SellCase 說明會報名表單"
            className="h-full min-h-[200px] w-full border-0" referrerPolicy="strict-origin-when-cross-origin"
            onLoad={() => setLoaded(true)} onError={() => { setFailed(true); setLoaded(false); }} />}
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
