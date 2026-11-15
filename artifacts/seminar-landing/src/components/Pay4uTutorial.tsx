import { useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle, Loader2, X } from "lucide-react";

// The nine screenshots live in attached_assets, which exists on the deployed project but
// is not part of the repository. They are picked up by pattern so a checkout without the
// folder still builds; the dialog then goes straight to the confirm step.
const found = import.meta.glob("../../../../attached_assets/LINE_ALBUM_消費者繳款app操作教學_260825_*.jpg", { eager: true, import: "default" }) as Record<string, string>;
const stepNumber = (path: string) => Number(/_260825_(\d+)_/.exec(path)?.[1] ?? 0);
const STEPS = Object.keys(found).sort((a, b) => stepNumber(a) - stepNumber(b)).map(path => found[path]);

/**
 * The walk-through shown before a cash instalment (PAY4U) application is sent: the same
 * nine screens the founder checkout has always shown, ending in the confirm button.
 */
export function Pay4uTutorial({ loading, onConfirm, onClose }: { loading: boolean; onConfirm: () => void; onClose: () => void }) {
  const [step, setStep] = useState(0);
  // One extra step after the screenshots: the confirmation.
  const last = STEPS.length;
  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/80 p-3 backdrop-blur-md sm:p-5" onClick={onClose} data-testid="pay4u-tutorial">
      <div role="dialog" aria-modal="true" aria-label="現金無卡分期繳款教學" className="flex max-h-[94vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl" onClick={event => event.stopPropagation()}>
        <div className="flex items-center justify-between gap-4 border-b border-border px-4 py-3 sm:px-5">
          <div>
            <p className="font-bold text-foreground">現金無卡分期繳款教學</p>
            {STEPS.length > 0 && step < last && <p className="mt-0.5 text-xs text-muted-foreground">步驟 {step + 1} / {STEPS.length}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="關閉繳款教學" className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"><X className="h-5 w-5" /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-auto bg-muted/30 p-3 sm:p-4">
          {step < last
            ? <img key={STEPS[step]} src={STEPS[step]} alt={`現金無卡分期繳款教學步驟 ${step + 1}`} className="mx-auto block max-h-[64vh] max-w-full rounded-xl object-contain shadow-sm" />
            : <p className="px-2 py-8 text-center text-sm leading-relaxed text-muted-foreground">送出後會前往和潤的申請頁面。審核通過後，依照上面的教學在 App 裡按期繳款。</p>}
        </div>
        <div className="border-t border-border bg-card px-4 py-3 sm:px-5 sm:py-4">
          <div className="mb-3 flex justify-center gap-1.5" aria-hidden="true">
            {[...STEPS, "confirm"].map((_, index) => <span key={index} className={`h-1.5 rounded-full transition-all ${index === step ? "w-6 bg-green-500" : "w-1.5 bg-muted-foreground/30"}`} />)}
          </div>
          {step < last ? (
            <div className="grid grid-cols-2 gap-3">
              <button type="button" onClick={() => setStep(value => Math.max(0, value - 1))} disabled={step === 0} className="flex items-center justify-center gap-2 rounded-xl border border-border px-4 py-3 text-sm font-semibold hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"><ArrowLeft className="h-4 w-4" />上一步</button>
              <button type="button" onClick={() => setStep(value => Math.min(last, value + 1))} className="flex items-center justify-center gap-2 rounded-xl bg-green-600 px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-green-700">下一步<ArrowRight className="h-4 w-4" /></button>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-center text-sm font-semibold text-foreground">是否確定送出現金無卡分期申請？</p>
              <button type="button" onClick={onConfirm} disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-xl bg-green-600 px-4 py-3 font-bold text-white transition-colors hover:bg-green-700 disabled:opacity-60" data-testid="pay4u-confirm">
                {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <CheckCircle className="h-5 w-5" />}我了解了！確定送出
              </button>
              {last > 0 && <button type="button" onClick={() => setStep(last - 1)} className="w-full px-4 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground">返回上一步</button>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
