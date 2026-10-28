import { useEffect, useState } from "react";
import { CohortSelector, CohortPaymentConfirmation, useCohorts, useCohortPaymentConfirmation, alumniPrice, isBookable, type Gateway } from "../lib/cohorts";
import { PurchaseAgreementContent, CONTRACT_VERSION } from "../components/PurchaseAgreement";
import PhysicalClassStatus from "./PhysicalClassStatus";

export default function PhysicalClass() {
  if (new URLSearchParams(window.location.search).has("registrationId")) return <PhysicalClassStatus />;
  return <PhysicalClassBooking />;
}

function PhysicalClassBooking() {
  const params = new URLSearchParams(window.location.search);
  const courseSlug = params.get("courseSlug") || "vibecoding";
  const state = useCohorts(courseSlug, params.get("cohortId") || "");
  const [user, setUser] = useState<{ name: string; email: string } | null>(null);
  const [checking, setChecking] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [method, setMethod] = useState("stripe");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const payment = useCohortPaymentConfirmation(JSON.stringify([courseSlug, state.selectedId, state.selected, user, phone, agreed, method]));
  useEffect(() => {
    document.title = "梯次報名｜既有學員";
    fetch("/api/auth/me", { credentials: "include" }).then(async r => {
      if (r.ok) setUser(await r.json());
      else if (r.status !== 401) throw new Error("無法確認登入狀態，請重新整理");
    }).catch(e => setError(e.message)).finally(() => setChecking(false));
  }, []);
  async function login(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      const r = await fetch("/api/auth/login", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: email.trim(), password }) });
      const data = await r.json();
      if (!r.ok) throw new Error(data.message || "登入失敗");
      setUser(data); setPassword("");
    } catch (e) { setError(e instanceof Error ? e.message : "登入失敗"); }
    finally { setBusy(false); }
  }
  async function pay(e: React.FormEvent) {
    e.preventDefault(); if (busy) return; setBusy(true); setError("");
    try {
      if (!user) throw new Error("請先登入");
      if (!state.selected || !isBookable(state.selected)) throw new Error("請選擇開放報名梯次");
      if (!agreed) throw new Error("請閱讀並同意合約");
      const [gateway, months] = method.split(":");
      if (gateway === "ecpay" && alumniPrice(state.selected) < 5000) throw new Error("綠界信用卡分期最低金額為 TWD 5,000，請選擇其他付款方式");
      await payment.pay({ cohortId: state.selected.id, mode: "existing", gateway: gateway as Gateway,
        installment: months ? Number(months) : undefined, name: user.name, email: user.email, phone: phone.trim(), contractVersion: CONTRACT_VERSION }, alumniPrice(state.selected));
    } catch (e) { setError(e instanceof Error ? e.message : "付款失敗"); }
    finally { setBusy(false); }
  }
  const inputStyle = "w-full rounded-lg border border-border bg-background p-3";
  return <main className="min-h-screen bg-background text-foreground px-4 py-12"><div className="max-w-2xl mx-auto space-y-5">
    <a className="text-primary underline" href="/student-portal/my-cohorts">← 我的報名梯次</a>
    <h1 className="text-3xl font-black">梯次報名（直播／實體）</h1>
    <p>已購課學員專用：只收取所選梯次費用，不會再次購買線上課程。請確認授課方式；系統會確認你的課程資格。</p>
    {error && <p role="alert" className="rounded-lg bg-red-500/10 p-4 text-red-600">{error}</p>}
    {checking ? <p role="status">確認登入狀態…</p> : !user ? <form onSubmit={login} className="space-y-3">
      <h2 className="font-bold">登入既有學員帳號</h2>
      <label className="block space-y-1"><span>Email</span><input aria-label="Email" className={inputStyle} type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} /></label>
      <label className="block space-y-1"><span>密碼</span><input aria-label="密碼" className={inputStyle} type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} /></label>
      <button disabled={busy} className="rounded-lg bg-primary text-white p-3">登入</button>
    </form> : <form onSubmit={pay} className="space-y-4">
      <p>已登入：{user.name}（{user.email}）</p>
      <CohortSelector state={state} required />
      <CohortPaymentConfirmation state={payment} onError={setError} validate={() => !user || !state.selected || !isBookable(state.selected) || !agreed ? "請重新確認登入、梯次與合約" : null} />
      <label className="block">聯絡電話（含國碼）<input className={inputStyle} type="tel" required value={phone} onChange={e => setPhone(e.target.value)} /></label>
      <label className="block">付款方式<select className={inputStyle} value={method} onChange={e => setMethod(e.target.value)}>
        <option value="stripe">Stripe 信用卡一次付清</option>
        <option value="airwallex">Airwallex 信用卡</option>
        <option value="newebpay">藍新金流（信用卡／ATM／超商，依金流可用選項）</option>
        <option value="ecpay:3">綠界信用卡分 3 期</option>
        <option value="ecpay:6">綠界信用卡分 6 期</option>
        <option value="pay4u">無卡分期</option>
      </select></label>
      <details className="rounded-lg border p-4"><summary>購課合約（{CONTRACT_VERSION}）</summary><PurchaseAgreementContent /></details>
      <label className="flex gap-2"><input type="checkbox" required checked={agreed} onChange={e => setAgreed(e.target.checked)} />我已閱讀並同意購課合約、服務條款與隱私政策</label>
      <button disabled={busy || state.loading || !state.selected || !isBookable(state.selected)} className="w-full rounded-xl bg-primary text-white p-4 font-bold disabled:opacity-50">{busy ? "處理中…" : "前往付款（僅梯次費用）"}</button>
      <p className="text-sm text-muted-foreground">付款結果與報名狀態請至「我的報名梯次」確認；只有金流確認後才算付款完成。</p>
    </form>}
  </div></main>;
}