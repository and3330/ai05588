import { useEffect, useState } from "react";
import { dispatchCohortPayment, taipeiDate, twd, type CohortPayment } from "../lib/cohorts";

type Registration = {
  id: string; status: string; paymentStatus: string; needsReview?: boolean; reviewReason?: string;
  cohortName?: string; courseTitle?: string; location?: string; amountTwd?: number; expiresAt?: string;
  sessions?: { startsAt: string; endsAt: string }[]; checkout?: CohortPayment;
};

export default function PhysicalClassStatus() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get("registrationId") || "";
  const [token] = useState(() => {
    const supplied = params.get("token") || params.get("statusToken") || "";
    try {
      if (supplied && id) sessionStorage.setItem(`cohort-status:${id}`, supplied);
      return supplied || sessionStorage.getItem(`cohort-status:${id}`) || "";
    } catch { return supplied; }
  });
  const [registration, setRegistration] = useState<Registration | null>(null);
  const [checkout, setCheckout] = useState<CohortPayment | undefined>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [stopped, setStopped] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    document.title = "實體課報名狀態｜AI 大學";
    const url = new URL(window.location.href);
    url.searchParams.delete("token"); url.searchParams.delete("statusToken");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    const meta = document.createElement("meta"); meta.name = "referrer"; meta.content = "no-referrer";
    document.head.appendChild(meta);
    return () => { meta.remove(); };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    let attempts = 0;
    setError(""); setStopped(false); setLoading(true); setCheckout(undefined);
    async function poll() {
      if (!id) { setError("缺少報名編號，請從付款通知或我的實體課開啟"); setLoading(false); return; }
      try {
        const response = await fetch(`/api/cohort-registrations/${encodeURIComponent(id)}/status${token ? `?token=${encodeURIComponent(token)}` : ""}`, { credentials: "include", cache: "no-store", referrerPolicy: "no-referrer", signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "無法讀取報名狀態，請登入原購課帳號或使用付款返回連結");
        if (!data.registration || typeof data.registration.status !== "string") throw new Error("報名狀態資料格式錯誤");
        const row: Registration = data.registration;
        setRegistration(row);
        const held = row.status === "held" && row.paymentStatus === "pending" && !!row.expiresAt && Date.parse(row.expiresAt) > Date.now();
        setCheckout(held ? data.checkout || row.checkout : undefined);
        attempts += 1;
        if (held && !row.needsReview && attempts < 12) timer = setTimeout(poll, 3000);
        else if (held) setStopped(true);
      } catch (e) { if (!controller.signal.aborted) { setError(e instanceof Error ? e.message : "無法讀取狀態"); setCheckout(undefined); } }
      finally { if (!controller.signal.aborted) setLoading(false); }
    }
    void poll();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [id, token, revision]);
  const review = registration?.needsReview || registration?.status === "needs_review";
  const confirmed = !review && registration?.status === "confirmed" && registration.paymentStatus === "paid";
  const pending = registration?.status === "held" && registration.paymentStatus === "pending";
  function resume() {
    try {
      if (!checkout || !registration?.expiresAt || Date.parse(registration.expiresAt) <= Date.now()) throw new Error("保留時間已過，請重新查詢報名狀態");
      dispatchCohortPayment(checkout);
    } catch (e) { setError(e instanceof Error ? e.message : "無法繼續付款"); }
  }
  return <main className="min-h-screen bg-background text-foreground px-4 py-12"><div className="max-w-2xl mx-auto space-y-5">
    <h1 className="text-3xl font-black">實體課報名狀態</h1>
    {loading && <p role="status">正在確認報名狀態…</p>}
    {error && <p role="alert" className="rounded-lg bg-red-500/10 p-4 text-red-600">{error}</p>}
    {registration && <section className="rounded-xl border border-border p-5 space-y-3">
      <h2 className="text-xl font-bold">{review ? "付款／座位待人工確認" : confirmed ? "付款已確認，報名成功" : pending ? "等待金流確認，尚未完成報名" : "報名未完成或保留已失效"}</h2>
      {review && <p>{registration.reviewReason || "請聯絡客服確認座位與付款處理；目前不能視為報名成功。"}</p>}
      <p>{registration.courseTitle} · {registration.cohortName}</p><p>{registration.location}</p>
      {registration.amountTwd != null && <p>訂單金額：{twd(registration.amountTwd)}</p>}
      {registration.sessions?.map((s, i) => <p key={i}>{taipeiDate(s.startsAt)} ～ {taipeiDate(s.endsAt)}（Asia/Taipei）</p>)}
      {pending && registration.expiresAt && <p>名額保留至 {taipeiDate(registration.expiresAt)}（Asia/Taipei）</p>}
      {checkout && <button onClick={resume} className="rounded-lg bg-primary text-white p-3">繼續原訂單付款</button>}
    </section>}
    {stopped && <p>自動查詢已暫停，金流可能仍在處理。請稍後重新查詢，不要重複付款。</p>}
    <p className="text-sm text-muted-foreground">此頁僅依伺服器確認結果顯示狀態；返回付款頁不代表付款成功。</p>
    <button onClick={() => setRevision(v => v + 1)} disabled={loading} className="rounded-lg border p-3">重新查詢</button>
    <div className="flex flex-wrap gap-4"><a className="text-primary underline" href="/student-portal/my-cohorts">登入／我的實體課</a><a className="text-primary underline" href="/physical-class">其他實體課梯次</a></div>
  </div></main>;
}