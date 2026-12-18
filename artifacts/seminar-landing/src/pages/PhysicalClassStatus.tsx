import { useEffect, useState } from "react";
import { dispatchCohortPayment, taipeiDate, twd, type CohortPayment } from "../lib/cohorts";
import { staffPixel } from "../lib/staffPixel";

type Registration = {
  deliveryMode?: "physical" | "live";
  localPayment?: boolean; id: string; status: string; paymentStatus: string; needsReview?: boolean; reviewReason?: string;
  cohortName?: string; courseTitle?: string; location?: string; amountTwd?: number; expiresAt?: string;
  sessions?: { startsAt: string; endsAt: string }[]; checkout?: CohortPayment; discountTwd?: number;
  items?: { planCode: string; contentAccessKind?: "recordings" | "monthly_live"; contentValidityMonths?: number; seatDeliveryMode?: "physical" | "live" | null; courseTitle?: string; planTitle?: string; onlineAmountTwd?: number; physicalAmountTwd?: number; addonAmountTwd?: number; includesPhysicalClass?: boolean;
    cohort?: { deliveryMode?: "physical" | "live"; cohortName?: string; location?: string; sessions?: { startsAt: string; endsAt: string }[] } | null; addons?: { name?: string }[] }[];
};

export default function PhysicalClassStatus() {
  const params = new URLSearchParams(window.location.search);
  const bundleId = params.get("bundleId") || "";
  const id = bundleId || params.get("registrationId") || "";
  const storeKey = bundleId ? `bundle-status:${id}` : `cohort-status:${id}`;
  const [token] = useState(() => {
    const supplied = params.get("token") || params.get("statusToken") || "";
    try {
      if (supplied && id) sessionStorage.setItem(storeKey, supplied);
      return supplied || sessionStorage.getItem(storeKey) || "";
    } catch { return supplied; }
  });
  const [registration, setRegistration] = useState<Registration | null>(null);
  const [checkout, setCheckout] = useState<CohortPayment | undefined>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [stopped, setStopped] = useState(false);
  const [notice, setNotice] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    document.title = "梯次報名狀態｜AI 大學";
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
    setError(""); setNotice(""); setStopped(false); setLoading(true); setCheckout(undefined);
    async function poll() {
      if (!id) { setError("缺少報名編號，請從付款通知或我的實體課開啟"); setLoading(false); return; }
      try {
        const base = bundleId ? `/api/course-bundles/${encodeURIComponent(id)}/status` : `/api/cohort-registrations/${encodeURIComponent(id)}/status`;
        const query = new URLSearchParams();
        if (token) query.set("token", token);
        if (revision > 0 && attempts === 0) query.set("checkPayment", "1");
        const response = await fetch(`${base}?${query}`, { credentials: "include", cache: "no-store", referrerPolicy: "no-referrer", signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "無法讀取報名狀態，請登入原購課帳號或使用付款返回連結");
        const raw = bundleId ? data.bundle : data.registration;
        if (!raw || typeof raw.status !== "string") throw new Error("報名狀態資料格式錯誤");
        const row: Registration = bundleId ? { ...raw, id: String(raw.bundleId ?? raw.id) } : raw;
        if (controller.signal.aborted) return;
        setRegistration(row);
        if (data.paymentNotice) setNotice(data.paymentNotice);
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
  useEffect(() => {
    if (!confirmed || !registration || !Number.isFinite(registration.amountTwd) || registration.amountTwd! <= 0) return;
    const staff = registration.items?.some(item => item.planCode.startsWith("ai-staff-") || /超級員工|超級主理人/.test(item.courseTitle ?? ""))
      || /超級員工|超級主理人/.test(registration.courseTitle ?? "");
    if (!staff) return;
    staffPixel("Purchase", { value: registration.amountTwd, currency: "TWD", order_id: `${bundleId ? "bundle" : "cohort"}:${registration.id}` }, `${bundleId ? "bundle" : "cohort"}:${registration.id}`);
  }, [confirmed, registration, bundleId]);
  const pending = registration?.status === "held" && registration.paymentStatus === "pending";
  function resume() {
    try {
      if (!checkout || !registration?.expiresAt || Date.parse(registration.expiresAt) <= Date.now()) throw new Error("保留時間已過，請重新查詢報名狀態");
      dispatchCohortPayment(checkout);
    } catch (e) { setError(e instanceof Error ? e.message : "無法繼續付款"); }
  }
  return <main className="min-h-screen bg-background text-foreground px-4 py-12"><div className="max-w-2xl mx-auto space-y-5">
    <h1 className="text-3xl font-black">梯次報名狀態</h1>
    {loading && <p role="status">正在確認報名狀態…</p>}
    {error && <p role="alert" className="rounded-lg bg-red-500/10 p-4 text-red-600">{error}</p>}
    {registration && <section className="rounded-xl border border-border p-5 space-y-3">
      <h2 className="text-xl font-bold">{review ? "付款／座位待人工確認" : confirmed ? "付款已確認，報名成功" : pending ? "等待金流確認，尚未完成報名" : "報名未完成或保留已失效"}</h2>
      {review && <p>{registration.reviewReason || "請聯絡客服確認座位與付款處理；目前不能視為報名成功。"}</p>}
      {registration.items ? <div className="space-y-3" data-testid="bundle-items">{registration.items.map((it, i) => <div key={i} className="rounded-lg border border-border p-3 text-sm space-y-1">
        <p className="font-bold">{it.courseTitle} · {it.planTitle || it.planCode}</p>
        {it.onlineAmountTwd != null && <p>課程：{twd(it.onlineAmountTwd)}</p>}
        {it.contentAccessKind && <p className="text-muted-foreground" data-testid={`text-access-kind-${i}`}>{it.contentAccessKind === "monthly_live"
          ? `每月直播課：${confirmed ? "已開通" : "付款確認後開通"}，自付款成功起 ${it.contentValidityMonths ?? 12} 個月，不自動續約；與錄播課程權限分開計算，實際內容依每月上架為準。`
          : `錄播課程：${confirmed ? "已開通" : "付款確認後開通"}，自付款成功起 ${it.contentValidityMonths ?? 12} 個月；不含每月直播課（需另購），實際內容依課程上架進度。`}</p>}
        {!it.cohort && (it.seatDeliveryMode === "physical" || it.seatDeliveryMode === "live") ? <div className="rounded-md bg-primary/5 p-2 space-y-1" data-testid="staff-pending-date">
          <p>{confirmed ? "付款已確認：已取得錄播課程權限，自付款成功起一年（實際可觀看內容依課程上架進度）。" : "付款確認後取得錄播課程權限，自付款成功起一年（實際內容依課程上架進度）。"}此訂單含一堂{it.seatDeliveryMode === "live" ? "直播課" : "實體課"}，上課日期尚未選擇，可免費選日期；選定前不代表已確認出席座位。</p>
          {confirmed && <p className="flex flex-wrap gap-3"><a className="font-bold text-primary underline" href="/student-portal/my-cohorts">前往選擇上課日期（不另收費）</a><a className="text-primary underline" href="/student-portal/my-courses">前往我的課程</a></p>}
        </div> : it.cohort ? <p>{it.cohort.deliveryMode === "live" ? "直播課" : "實體課"}：{it.cohort.cohortName} · {it.cohort.location}{it.includesPhysicalClass ? "（已含）" : it.physicalAmountTwd ? ` · ${twd(it.physicalAmountTwd)}` : ""}</p> : <p>純線上</p>}
        {it.cohort?.sessions?.map((s, j) => <p key={j} className="text-muted-foreground">{taipeiDate(s.startsAt)} ～ {taipeiDate(s.endsAt)}</p>)}
        {!!it.addons?.length && <p>加購：{it.addons.map(a => a.name).join("、")}{it.addonAmountTwd ? `（${twd(it.addonAmountTwd)}）` : ""}</p>}
      </div>)}{!!registration.discountTwd && <p>雙課程優惠：- {twd(registration.discountTwd)}</p>}</div>
      : <><p>{registration.courseTitle} · {registration.cohortName}</p><p>{registration.deliveryMode === "live" ? "直播課 · 平台：" : "實體課 · 地點："}{registration.location}</p></>}
      {registration.amountTwd != null && <p>訂單金額：{twd(registration.amountTwd)}</p>}
      {registration.sessions?.map((s, i) => <p key={i}>{taipeiDate(s.startsAt)} ～ {taipeiDate(s.endsAt)}（Asia/Taipei）</p>)}
      {pending && registration.expiresAt && <p>名額保留至 {taipeiDate(registration.expiresAt)}（Asia/Taipei）</p>}
      {registration.localPayment && registration.paymentStatus === "pending" && <p role="status" className="rounded-lg bg-amber-50 p-3 text-amber-950 break-words">
        {notice || "請勿重新送出付款表單。按「重新查詢」確認原交易或查看藍新 ATM 取號資訊。若已付款，請勿重複付款。"}
      </p>}
      {checkout && <button onClick={resume} className="rounded-lg bg-primary text-white p-3">繼續原訂單付款</button>}
    </section>}
    {stopped && <p>自動查詢已暫停，金流可能仍在處理。請稍後重新查詢，不要重複付款。</p>}
    <p className="text-sm text-muted-foreground">此頁僅依伺服器確認結果顯示狀態；返回付款頁不代表付款成功。</p>
    <button onClick={() => setRevision(v => v + 1)} disabled={loading} className="rounded-lg border p-3">重新查詢</button>
    <div className="flex flex-wrap gap-4"><a className="text-primary underline" href="/student-portal/my-cohorts">登入／我的報名梯次</a><a className="text-primary underline" href="/physical-class">其他上課梯次</a></div>
  </div></main>;
}