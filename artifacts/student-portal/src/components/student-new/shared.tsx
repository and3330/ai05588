import React from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { STATE_LABEL, type CourseState } from "@/lib/student-new";

export const inputClass = "w-full min-h-11 rounded-xl border border-border bg-background px-3 py-2 text-base focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 aria-[invalid=true]:border-red-500";
export const primaryButton = "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-bold text-white hover:bg-primary/90 disabled:opacity-50";
export const plainButton = "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-4 text-sm font-bold hover:bg-muted disabled:opacity-50";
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
