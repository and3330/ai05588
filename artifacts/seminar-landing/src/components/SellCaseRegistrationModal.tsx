import { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ExternalLink, Loader2, X } from "lucide-react";

const ORIGIN = "https://icta-webinar.com";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function SellCaseRegistrationModal({ open, onOpenChange, registrationUrl, webinarId, title, pending = false, unavailableReason }: {
  open: boolean; onOpenChange: (open: boolean) => void; registrationUrl: string;
  webinarId?: string | null; title: string; pending?: boolean; unavailableReason?: string;
}) {
  const [loaded, setLoaded] = useState(false);
  const [slow, setSlow] = useState(false);
  const [failed, setFailed] = useState(false);
  const [viewport, setViewport] = useState<{ height: number; top: number } | null>(null);
  let fullUrl: string | null = null;
  let embedUrl: string | null = null;
  try {
    const url = new URL(registrationUrl);
    if (url.origin === ORIGIN && !url.username && !url.password) {
      fullUrl = url.href;
      const id = webinarId || url.pathname.split("/").find((part) => UUID.test(part));
      if (id && UUID.test(id)) embedUrl = `${ORIGIN}/embed/register/${id}`;
    }
  } catch { /* Fail closed for malformed URLs. */ }

  useEffect(() => {
    if (!open) return;
    setLoaded(false); setSlow(false); setFailed(false);
    // Cross-origin CSP failures can fire "load"; it is not proof the form works.
    // Keep the fallback visible from the outset and show guidance after 8 seconds.
    const timer = window.setTimeout(() => setSlow(true), 8000);
    const vv = window.visualViewport;
    const resize = () => setViewport(vv ? { height: vv.height, top: vv.offsetTop } : null);
    resize();
    vv?.addEventListener("resize", resize);
    vv?.addEventListener("scroll", resize);
    return () => {
      clearTimeout(timer);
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
          {embedUrl && <iframe key={embedUrl} src={embedUrl} title="SellCase 說明會報名表單"
            className="h-full min-h-[200px] w-full border-0" referrerPolicy="strict-origin-when-cross-origin"
            onLoad={() => setLoaded(true)} onError={() => { setFailed(true); setLoaded(false); }} />}
        </div>
        {fullUrl && <footer className="shrink-0 border-t bg-white p-3 text-center text-sm" style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}>
          <p role="status" className="mb-2 text-slate-600">{failed || !embedUrl || slow
            ? "若表單未顯示或無法操作，請開新分頁報名。"
            : "表單無法顯示？可改用完整報名頁。"}</p>
          {fullUrl && <a href={fullUrl} target="_blank" rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-2 rounded-lg px-4 font-semibold text-violet-700 underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-600">
            開新分頁報名 <ExternalLink aria-hidden className="h-4 w-4" />
          </a>}
        </footer>}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
