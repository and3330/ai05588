import React from "react";
import { AlertTriangle, RefreshCw, X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { STATE_LABEL, type CourseState } from "@/lib/student-new";

export const inputClass = "w-full min-h-11 rounded-xl border border-border bg-background px-3 py-2 text-base focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 aria-[invalid=true]:border-red-500";
export const primaryButton = "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-bold text-white hover:bg-primary/90 disabled:opacity-50";
export const plainButton = "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-4 text-sm font-bold hover:bg-muted disabled:opacity-50";
export const linkButton = "inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-bold text-primary hover:bg-primary/10 disabled:opacity-40";
export const iconButton = "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30";

const STATE_STYLE: Record<CourseState, string> = {
  draft: "bg-muted text-foreground/70", soon: "bg-amber-100 text-amber-900",
  open: "bg-emerald-100 text-emerald-800", stopped: "bg-red-100 text-red-800",
};
export function StateTag({ state }: { state: CourseState }) {
  return <span className={`inline-block shrink-0 whitespace-nowrap rounded-md px-2 py-0.5 text-sm font-bold ${STATE_STYLE[state]}`}>{STATE_LABEL[state]}</span>;
}

export function Field({ id, label, error, hint, children }: { id: string; label: string; error?: string; hint?: string; children: React.ReactElement<Record<string, unknown>> }) {
  const note = error || hint;
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1 block text-sm font-bold">{label}</label>
      {React.cloneElement(children, { id, "aria-invalid": !!error, "aria-describedby": note ? `${id}-note` : undefined })}
      {note && <p id={`${id}-note`} className={`mt-1 text-sm ${error ? "font-medium text-red-700" : "text-muted-foreground"}`}>{note}</p>}
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
      <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden /><span className="min-w-0 flex-1">{message}</span>
      {onRetry && <button type="button" onClick={onRetry} className="inline-flex min-h-11 items-center gap-1 font-bold underline"><RefreshCw className="h-4 w-4" aria-hidden />重試</button>}
    </div>
  );
}

export const errorText = (error: unknown) => (error instanceof Error ? error.message : "操作失敗，請再試一次");

/** 課程封面；沒有圖就用課名第一個字，清單才不會一排灰框。 */
export function Cover({ url, title, className = "" }: { url: string | null; title: string; className?: string }) {
  return url
    ? <img src={url} alt="" className={`aspect-[16/10] shrink-0 rounded-xl border border-border object-cover ${className}`} />
    : <span aria-hidden className={`flex aspect-[16/10] shrink-0 items-center justify-center rounded-xl bg-primary/10 text-2xl font-bold text-primary ${className}`}>{[...title.trim()][0] ?? "課"}</span>;
}

export type Message = { text: string; error?: boolean };
/** 操作結果固定在畫面下方，捲到哪裡都看得到。成功的會自己消失，錯誤要按掉。 */
export function MessageBar({ message, onClose }: { message: Message | null; onClose: () => void }) {
  React.useEffect(() => {
    if (!message || message.error) return;
    const timer = window.setTimeout(onClose, 5000);
    return () => window.clearTimeout(timer);
  }, [message]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-[calc(76px+env(safe-area-inset-bottom))] z-50 flex justify-center md:bottom-6">
      {message && (
        <div role={message.error ? "alert" : undefined} data-testid={message.error ? "message-error" : "notice"}
          className={`pointer-events-auto flex max-w-lg items-center gap-2 rounded-xl py-1 pl-4 pr-1 text-sm font-medium text-white shadow-lg ${message.error ? "bg-red-700" : "bg-foreground"}`}>
          <span>{message.text}</span>
          <button type="button" onClick={onClose} aria-label="關閉訊息" className="flex h-11 w-11 shrink-0 items-center justify-center"><X className="h-4 w-4" aria-hidden /></button>
        </div>
      )}
    </div>
  );
}

export type Question = { title: string; text: string; yes: string; danger?: boolean };
/** 重要動作前的確認視窗：const ok = await ask({...})。 */
export function useAsk() {
  const [question, setQuestion] = React.useState<(Question & { answer: (ok: boolean) => void }) | null>(null);
  const ask = (next: Question) => new Promise<boolean>((resolve) => setQuestion({ ...next, answer: resolve }));
  const close = (ok: boolean) => { question?.answer(ok); setQuestion(null); };
  const dialog = (
    <Dialog open={!!question} onOpenChange={(open) => { if (!open) close(false); }}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-md rounded-2xl" data-testid="ask">
        <DialogTitle className="pr-6 text-lg leading-snug">{question?.title}</DialogTitle>
        <DialogDescription className="text-base text-foreground/80">{question?.text}</DialogDescription>
        <div className="mt-2 flex flex-wrap justify-end gap-2">
          <button type="button" className={plainButton} onClick={() => close(false)}>取消</button>
          <button type="button" className={question?.danger ? primaryButton.replace("bg-primary", "bg-red-700").replace("hover:bg-primary/90", "hover:bg-red-800") : primaryButton} onClick={() => close(true)} data-testid="ask-yes">{question?.yes}</button>
        </div>
      </DialogContent>
    </Dialog>
  );
  return { ask, dialog };
}

/** 有沒存的內容時，關分頁或點選單離開都先問一次。 */
export function useLeaveGuard(dirty: boolean) {
  React.useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    const click = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.("a[href]");
      if (!link || link.getAttribute("target") === "_blank") return;
      if (!window.confirm("有內容還沒儲存，要離開嗎？離開後這些修改會不見。")) { event.preventDefault(); event.stopPropagation(); }
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", click, true);
    return () => { window.removeEventListener("beforeunload", beforeUnload); document.removeEventListener("click", click, true); };
  }, [dirty]);
}
