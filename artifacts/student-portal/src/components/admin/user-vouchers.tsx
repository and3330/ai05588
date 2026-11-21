import React from "react";

type Voucher = {
  id: string; courseTitle: string; deliveryMode: "physical" | "live" | "any";
  status: "available" | "redeemed" | "expired" | "revoked";
  expiresAt: string | null; redeemedAt: string | null; issuedAt: string | null; cohortName: string | null;
};
type Counts = { issued: number; redeemed: number; available: number; expired: number; revoked: number };

const date = (value: string | null) => value ? new Date(value).toLocaleString("zh-TW", { timeZone: "Asia/Taipei" }) : "—";
const MODE: Record<Voucher["deliveryMode"], string> = { physical: "實體班", live: "線上直播班", any: "實體或直播皆可" };
const STATUS: Record<Voucher["status"], { label: string; cls: string }> = {
  available: { label: "未使用（還沒選課）", cls: "bg-amber-100 text-amber-800" },
  redeemed: { label: "已選課", cls: "bg-emerald-100 text-emerald-700" },
  expired: { label: "已過期", cls: "bg-gray-100 text-gray-600" },
  revoked: { label: "已收回", cls: "bg-rose-100 text-rose-700" },
};

/** 學員身上的選課券：發了幾張、選了哪一班、還剩幾張沒用。 */
export function UserVouchers({ userId }: { userId: number }) {
  const [data, setData] = React.useState<{ vouchers: Voucher[]; counts: Counts } | null>(null);
  const [error, setError] = React.useState("");
  const load = React.useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/users/${userId}/vouchers`, { credentials: "include" });
      if (!res.ok) throw new Error("無法載入選課券");
      setData(await res.json());
    } catch (e) { setError((e as Error).message); }
  }, [userId]);
  React.useEffect(() => { setData(null); setError(""); void load(); }, [load]);
  return <section className="space-y-3 rounded-xl border p-4" aria-label="選課券" data-testid="user-vouchers">
    <h3 className="font-semibold">選課券</h3>
    {error && <p role="alert" className="text-sm text-red-700">{error} <button onClick={() => { setError(""); void load(); }} className="underline">重新載入</button></p>}
    {data === null ? <p role="status">載入中…</p> : data.vouchers.length === 0 ? <p className="text-sm">這位學員目前沒有選課券。</p> : <>
      <p className="text-sm">
        共 <strong>{data.counts.issued}</strong> 張：已選課 {data.counts.redeemed}、
        <span className={data.counts.available ? "font-semibold text-amber-700" : ""}>未使用 {data.counts.available}</span>
        {data.counts.expired ? `、已過期 ${data.counts.expired}` : ""}{data.counts.revoked ? `、已收回 ${data.counts.revoked}` : ""}
      </p>
      <ul className="space-y-2">{data.vouchers.map(v => <li key={v.id} className="rounded-lg border p-3 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <strong>{v.courseTitle}</strong>
          <span className="text-xs text-muted-foreground">{MODE[v.deliveryMode] ?? v.deliveryMode}</span>
          <span className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${STATUS[v.status].cls}`}>{STATUS[v.status].label}</span>
        </div>
        {v.status === "redeemed" && <p className="text-xs">選的班：{v.cohortName || "—"}（{date(v.redeemedAt)}）</p>}
        <p className="text-xs text-muted-foreground">發券：{date(v.issuedAt)}｜有效期限：{v.expiresAt ? date(v.expiresAt) : "不限"}（台北時間）</p>
      </li>)}</ul>
    </>}
  </section>;
}
