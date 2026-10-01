import React from "react";
import { Download, Loader2, RefreshCw, Users } from "lucide-react";
import { type AdminRegistration, type Cohort, apiJson, formatTaipeiDateTime, formatTwd } from "@/lib/cohorts";

const STATUS_STYLE: Record<string, string> = {
  confirmed: "bg-emerald-100 text-emerald-700",
  held: "bg-amber-100 text-amber-700",
  pending: "bg-amber-100 text-amber-700",
  expired: "bg-muted text-muted-foreground",
  cancelled: "bg-red-100 text-red-700",
};

export function CohortRoster({ cohort }: { cohort: Cohort }) {
  const [rows, setRows] = React.useState<AdminRegistration[] | null>(null);
  const [err, setErr] = React.useState<string | null>(null);
  const [downloading, setDownloading] = React.useState(false);

  const load = React.useCallback(() => {
    setErr(null); setRows(null);
    apiJson<{ registrations: AdminRegistration[] }>(`/api/admin/cohorts/${cohort.id}/registrations`)
      .then((d) => setRows(d.registrations || []))
      .catch((e: Error) => setErr(e.message));
  }, [cohort.id]);
  React.useEffect(load, [load]);

  const exportCsv = async () => {
    setDownloading(true);
    try {
      const res = await fetch(`/api/admin/cohorts/${cohort.id}/registrations.csv`, { credentials: "include" });
      if (!res.ok) throw new Error(`匯出失敗（${res.status}）`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `cohort-${cohort.id}-roster.csv`;
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      setErr((e as Error).message);
    } finally { setDownloading(false); }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm text-muted-foreground">
          已確認 <b className="text-foreground">{cohort.confirmedCount}</b> ・ 保留中 <b className="text-foreground">{cohort.heldCount}</b> ・ 剩餘 <b className="text-foreground">{cohort.remainingSeats}</b> / {cohort.capacity}
        </div>
        <div className="flex gap-2">
          <button onClick={load} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-xs font-medium hover:bg-muted"><RefreshCw className="w-3.5 h-3.5" />重新整理</button>
          <button onClick={exportCsv} disabled={downloading} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-bold disabled:opacity-60">
            {downloading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}匯出 CSV
          </button>
        </div>
      </div>
      {err && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 flex justify-between">{err}<button onClick={load} className="font-bold underline">重試</button></div>}
      {!rows && !err && <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-10 rounded-lg bg-muted animate-pulse" />)}</div>}
      {rows && rows.length === 0 && (
        <div className="flex flex-col items-center gap-2 py-8 text-center text-sm text-muted-foreground">
          <Users className="w-8 h-8 opacity-40" />尚無報名紀錄
        </div>
      )}
      {rows && rows.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs text-muted-foreground">
              <tr>{["學員", "聯絡", "狀態", "付款", "金額", "報名時間"].map((h) => <th key={h} className="px-3 py-2 text-left font-bold whitespace-nowrap">{h}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} data-testid={`roster-registration-${r.id}`} className="border-t border-border">
                  <td className="px-3 py-2 font-medium whitespace-nowrap">{r.name || `#${r.userId}`}</td>
                  <td className="px-3 py-2 text-xs text-muted-foreground">{r.email}<br />{r.phone}</td>
                  <td className="px-3 py-2"><span className={`text-[11px] font-bold px-2 py-0.5 rounded ${STATUS_STYLE[r.status] || "bg-muted"}`}>{r.status}</span></td>
                  <td className="px-3 py-2 text-xs">{r.paymentStatus}</td>
                  <td className="px-3 py-2">
                    <div className="whitespace-nowrap">{r.bundleId ? "合購訂單總額 " : ""}{formatTwd(r.amountTwd)}</div>
                    {r.bundleId && (
                      <p className="mt-1 min-w-40 max-w-xs break-all text-xs text-muted-foreground">合購訂單 {r.bundleId}：共用付款，非此梯次單獨費用，各列金額不可加總。</p>
                    )}
                  </td>
                  <td className="px-3 py-2 text-xs whitespace-nowrap">{formatTaipeiDateTime(r.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
