import React from "react";
import { Plus, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { type Cohort, apiJson, formToInput, formatSession, formatTwd, validateCohortForm } from "@/lib/cohorts";
import { type BatchRow, batchCohortForms } from "@/lib/cohort-regions";

const emptyRow = (): BatchRow => ({ name: "", location: "", firstDate: "", capacity: "" });

/**
 * Many drafts of one class at once: same course, prices, times of day and session
 * gaps as the template, each with its own name, classroom, first day and seats.
 * Everything is saved as a draft; nothing is open for sign-up until opened one by one.
 */
export function CohortBatchDialog({ template, readOnlyPricing, onClose, onCreated }: {
  template: Cohort | null; readOnlyPricing: boolean; onClose: () => void; onCreated: (count: number) => void;
}) {
  const [rows, setRows] = React.useState<BatchRow[]>([emptyRow()]);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  React.useEffect(() => { setRows([emptyRow()]); setError(null); }, [template?.id]);
  if (!template) return null;

  const set = (index: number, patch: Partial<BatchRow>) => setRows((list) => list.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  const forms = batchCohortForms(template, rows);

  const submit = async () => {
    setError(null);
    const problems = rows.flatMap((row, i) => {
      const errs = [
        ...(!row.name.trim() ? ["請填名稱"] : []),
        ...(!row.firstDate ? ["請選第一堂日期"] : []),
        ...validateCohortForm(forms[i]).filter((e) => !e.includes("名稱")),
      ];
      return errs.length ? [`第 ${i + 1} 列：${[...new Set(errs)].join("、")}`] : [];
    });
    if (problems.length) { setError(problems.join("\n")); return; }
    setSaving(true);
    let created = 0;
    try {
      for (const form of forms) {
        await apiJson("/api/admin/cohorts", { method: "POST", body: JSON.stringify({
          ...formToInput(form),
          ...(readOnlyPricing ? { templateCohortId: template.id } : {}),
        }) });
        created += 1;
      }
      onCreated(created);
    } catch (e) {
      setError(`已建立 ${created} 個草稿，第 ${created + 1} 個失敗：${(e as Error).message}`);
      if (created) setRows((list) => list.slice(created));
    } finally { setSaving(false); }
  };

  const input = "w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm";
  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent className="max-w-3xl max-h-[90dvh] overflow-y-auto">
        <DialogHeader><DialogTitle>批次建立梯次</DialogTitle></DialogHeader>
        <div className="rounded-xl bg-muted/50 p-3 text-sm space-y-1">
          <p>以「<b>{template.name}</b>」為範本：沿用課程、價格（新生 {formatTwd(template.newStudentPriceTwd)}／舊生 {formatTwd(template.alumniPriceTwd)}）、每堂的上課時間與間隔。</p>
          <p className="text-xs text-muted-foreground">範本場次：{template.sessions.length ? template.sessions.map(formatSession).join("、") : "沒有場次"}</p>
          <p className="text-xs text-muted-foreground">每一列只要填名稱、教室和第一堂日期，其他堂會照同樣間隔往後排，報名截止也照同樣提前時間。全部存成草稿，確認後再逐一開放報名；不複製學員、訂單或付款紀錄。</p>
        </div>

        <div className="space-y-2" data-testid="cohort-batch-rows">
          <div className="hidden sm:grid grid-cols-[1.2fr_1.6fr_1fr_0.6fr_auto] gap-2 px-1 text-xs font-bold text-muted-foreground">
            <span>梯次名稱</span><span>教室地點（空白沿用範本）</span><span>第一堂日期</span><span>名額</span><span />
          </div>
          {rows.map((row, i) => (
            <div key={i} className="grid gap-2 rounded-xl border border-border p-2 sm:grid-cols-[1.2fr_1.6fr_1fr_0.6fr_auto] sm:border-0 sm:p-0">
              <input aria-label={`第 ${i + 1} 列名稱`} className={input} placeholder="例：台中 1 月班" value={row.name} onChange={(e) => set(i, { name: e.target.value })} />
              <input aria-label={`第 ${i + 1} 列地點`} className={input} placeholder={template.location} value={row.location} onChange={(e) => set(i, { location: e.target.value })} />
              <input aria-label={`第 ${i + 1} 列第一堂日期`} type="date" className={input} value={row.firstDate} onChange={(e) => set(i, { firstDate: e.target.value })} />
              <input aria-label={`第 ${i + 1} 列名額`} inputMode="numeric" className={input} placeholder={String(template.capacity)} value={row.capacity} onChange={(e) => set(i, { capacity: e.target.value.replace(/\D/g, "") })} />
              <button type="button" aria-label={`刪除第 ${i + 1} 列`} disabled={rows.length === 1} onClick={() => setRows((list) => list.filter((_, j) => j !== i))}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted-foreground hover:text-red-600 disabled:opacity-30"><Trash2 className="h-4 w-4" /></button>
              {row.firstDate && forms[i].sessions.length > 0 && (
                <p className="text-[11px] text-muted-foreground sm:col-span-5 sm:px-1">
                  {forms[i].sessions.map((s) => `${s.startsAt.slice(5, 10).replace("-", "/")} ${s.startsAt.slice(11)}`).join("、")}　截止 {forms[i].signupDeadline.replace("T", " ")}
                </p>
              )}
            </div>
          ))}
          <button type="button" onClick={() => setRows((list) => [...list, emptyRow()])} className="inline-flex items-center gap-1 rounded-lg border border-dashed border-border px-3 py-1.5 text-sm font-medium hover:bg-muted">
            <Plus className="h-4 w-4" />再加一列
          </button>
        </div>

        {error && <div role="alert" className="whitespace-pre-line rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={saving} className="px-4 py-2 rounded-xl border border-border font-medium hover:bg-muted disabled:opacity-50">取消</button>
          <button type="button" onClick={() => void submit()} disabled={saving} data-testid="button-batch-create"
            className="px-4 py-2 rounded-xl bg-primary text-white font-bold hover:bg-primary/90 disabled:opacity-60">
            {saving ? "建立中…" : `建立 ${rows.length} 個草稿`}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
