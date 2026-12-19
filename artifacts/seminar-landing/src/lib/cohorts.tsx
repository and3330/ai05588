import { useCallback, useEffect, useRef, useState } from "react";

export type Cohort = {
  deliveryMode?: "physical" | "live";
  id: number; courseSlug: string; courseTitle: string; name: string; location: string;
  priceTwd: number; remainingSeats: number; signupDeadline: string; status: string;
  newStudentPriceTwd?: number; alumniPriceTwd?: number;
  sessions: { startsAt: string; endsAt: string }[]; notes?: string;
};
export type Gateway = "stripe" | "ecpay" | "newebpay" | "airwallex" | "pay4u";
export const twd = (value: number) => `TWD ${value.toLocaleString("zh-TW")}`;
export const taipeiDate = (value: string) => new Date(value).toLocaleString("zh-TW", { timeZone: "Asia/Taipei", hour12: false });
export const isBookable = (c: Cohort) => c.status === "open" && c.remainingSeats > 0 && Date.parse(c.signupDeadline) > Date.now();
export const newStudentPrice = (c: Cohort) => c.newStudentPriceTwd ?? 10000;
export const alumniPrice = (c: Cohort) => c.alumniPriceTwd ?? 8000;
export const canSelectPhysical = (plan?: { includesPhysicalClass?: boolean; allowPhysicalAddon?: boolean }) =>
  !!plan && (plan.includesPhysicalClass === true || plan.allowPhysicalAddon !== false);

export function useCohorts(courseSlug: string | string[], initialId = "", selectionScope = "") {
  // Canonical value dependencies avoid refetch loops for inline grant arrays.
  // An explicit empty list means no eligible courses, not all public cohorts.
  const eligibilityKey = JSON.stringify([...new Set(
    (Array.isArray(courseSlug) ? courseSlug : [courseSlug]).map(slug => slug.trim()).filter(Boolean),
  )].sort());
  const selectionKey = `${eligibilityKey}:${selectionScope}`;
  const [selection, setSelection] = useState({ key: selectionKey, id: initialId });
  const [revision, setRevision] = useState(0);
  const requestKey = `${eligibilityKey}:${revision}`;
  const [result, setResult] = useState<{ key: string; cohorts: Cohort[]; error: string } | null>(null);
  useEffect(() => {
    setSelection(current => current.key === selectionKey ? current : { key: selectionKey, id: "" });
  }, [selectionKey]);
  useEffect(() => {
    const controller = new AbortController();
    setResult(null);
    const slugs = JSON.parse(eligibilityKey) as string[];
    Promise.all(slugs.map(async slug => {
      const response = await fetch(`/api/cohorts?courseSlug=${encodeURIComponent(slug)}`, { signal: controller.signal });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "無法載入實體課");
      if (!Array.isArray(data.cohorts)) throw new Error("實體課資料格式錯誤");
      return (data.cohorts as Cohort[]).filter(cohort => cohort.courseSlug === slug);
    }))
      .then(groups => {
        if (controller.signal.aborted) return;
        const cohorts = [...new Map(groups.flat().map(cohort => [cohort.id, cohort])).values()];
        setResult({ key: requestKey, cohorts, error: "" });
      })
      .catch(e => {
        if (!controller.signal.aborted) setResult({ key: requestKey, cohorts: [], error: e.message || "無法載入實體課" });
      });
    return () => controller.abort();
  }, [eligibilityKey, requestKey]);
  // Mask previous results and selection synchronously on eligibility changes,
  // before effects run, so an old course can never enter checkout.
  const currentResult = result?.key === requestKey ? result : null;
  const cohorts = currentResult?.cohorts ?? [];
  const loading = currentResult === null;
  const error = currentResult?.error ?? "";
  const selectedId = selection.key === selectionKey ? selection.id : "";
  const setSelectedId = useCallback((id: string) => setSelection(current =>
    current.key === selectionKey && current.id === id ? current : { key: selectionKey, id },
  ), [selectionKey]);
  return { cohorts, selectedId, setSelectedId, selected: cohorts.find(c => String(c.id) === selectedId), loading, error, retry: () => setRevision(v => v + 1) };
}

export function CohortSelector({ state, onlineTotal = 0, required = false, includedInPlan = false }: { state: ReturnType<typeof useCohorts>; onlineTotal?: number; required?: boolean; includedInPlan?: boolean }) {
  const mustSelect = required || includedInPlan;
  const priceOf = required && !includedInPlan ? alumniPrice : newStudentPrice;
  return <section className="my-4 rounded-xl border border-border bg-muted/30 p-4 space-y-3" data-testid="cohort-selector">
    <h3 className="font-bold">{mustSelect ? "選擇上課梯次（必選）" : "加購上課梯次（選填）"}</h3>
    {includedInPlan && <p className="text-sm">梯次費用已含於方案，請確認授課方式並選擇開放報名的梯次，不另加收費用。</p>}
    {state.loading ? <p role="status">正在載入梯次…</p> : state.error ? <p role="alert">{state.error} <button type="button" onClick={state.retry} className="underline">重試</button></p> :
      <><select aria-label="上課梯次" value={state.selectedId} onChange={e => state.setSelectedId(e.target.value)} className="w-full rounded-lg border p-3 bg-background" required={mustSelect}>
        <option value="">{mustSelect ? "請選擇梯次" : "不加購，僅購買線上課程"}</option>
        {state.cohorts.map(c => <option key={c.id} value={c.id} disabled={!isBookable(c)}>{c.name} · {c.deliveryMode === "live" ? "直播課" : "實體課"} · {c.sessions[0] ? taipeiDate(c.sessions[0].startsAt) : "日期未設定"} · {c.location} · {includedInPlan ? "已含於方案" : twd(priceOf(c))} · {isBookable(c) ? `剩 ${c.remainingSeats} 位` : "額滿／已截止／未開放"}</option>)}
      </select>{!state.cohorts.some(isBookable) && <p role={mustSelect ? "alert" : undefined} className="text-sm text-muted-foreground">目前沒有開放報名梯次{includedInPlan ? "，此方案暫時無法購買，請改選純線上方案或稍後再試" : !required ? "，仍可照常購買線上課程" : ""}。</p>}</>}
    {state.selected && <div className="text-sm space-y-2">
      <p>{state.selected.deliveryMode === "live" ? "直播課 · 平台：" : "實體課 · 地點："}{state.selected.location} · 剩餘 {state.selected.remainingSeats} 位</p>
      {state.selected.sessions.map((s, i) => <p key={i}>{taipeiDate(s.startsAt)} ～ {taipeiDate(s.endsAt)}</p>)}
      <p>報名截止：{taipeiDate(state.selected.signupDeadline)}</p>
      {state.selected.notes && <p>{state.selected.notes}</p>}
      {!required && <p>{includedInPlan ? "方案與服務" : "線上課程與服務"}：{twd(onlineTotal)}</p>}
      <p>梯次費用：{includedInPlan ? "已含於方案" : twd(priceOf(state.selected))}</p>
      {!includedInPlan && !required && <p>新學員 {twd(newStudentPrice(state.selected))}／已購課學員 {twd(alumniPrice(state.selected))}（資格由伺服器確認，未付款訂單不適用）。</p>}
      <p className="font-bold">應付總額：{twd(onlineTotal + (includedInPlan ? 0 : priceOf(state.selected)))}</p>
      {!isBookable(state.selected) && <p role="alert">此梯次目前無法報名，請重新選擇。</p>}
    </div>}
    <p className="text-xs text-muted-foreground">所有日期皆為台北時間（Asia/Taipei）。名額以伺服器確認為準；付款跳轉不代表報名成功。</p>
  </section>;
}

export type CohortPayment = { type: string; url?: string; action?: string; fields?: Record<string, string>; registrationId?: string | number; statusToken?: string };
const submittedForms = new WeakSet<object>();
export function dispatchCohortPayment(data: CohortPayment) {
  const destination = data.type === "redirect" ? data.url : data.type === "form" ? data.action : undefined;
  if (!destination) throw new Error("付款回應缺少有效網址");
  const url = new URL(destination, window.location.origin);
  if (url.protocol !== "https:" && !(url.protocol === "http:" && url.origin === window.location.origin)) throw new Error("不安全的付款網址");
  if (url.username || url.password) throw new Error("不安全的付款網址");
  if (data.registrationId != null && data.statusToken) {
    try { sessionStorage.setItem(`cohort-status:${data.registrationId}`, data.statusToken); } catch { /* Return URL can still supply the token when storage is unavailable. */ }
  }
  if (data.type === "redirect") { window.location.assign(url.href); return; }
  if (!data.fields || typeof data.fields !== "object" || Object.values(data.fields).some(v => typeof v !== "string")) throw new Error("付款表單格式錯誤");
  if (submittedForms.has(data.fields)) throw new Error("已送出原付款表單，請先確認交易狀態，勿重複付款。");
  const form = document.createElement("form");
  form.method = "POST"; form.action = url.href;
  for (const [name, value] of Object.entries(data.fields)) {
    const input = document.createElement("input");
    input.type = "hidden"; input.name = name; input.value = value; form.appendChild(input);
  }
  document.body.appendChild(form);
  submittedForms.add(data.fields);
  HTMLFormElement.prototype.submit.call(form);
}

export async function requestCohortCheckout(body: Record<string, unknown>) {
  const response = await fetch("/api/cohorts/checkout", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "無法建立實體課付款，請重新確認名額與登入狀態");
  return data;
}

export async function checkoutCohort(body: Record<string, unknown>) {
  const data = await requestCohortCheckout(body);
  dispatchCohortPayment(data);
}

// An existing paid identity can receive an alumni price. Never dispatch a
// different server amount until the buyer has explicitly accepted it.
export function useCohortPaymentConfirmation(key: string) {
  const currentKey = useRef(key);
  currentKey.current = key;
  const [quote, setQuote] = useState<{ key: string; amountTwd: number; expectedTwd: number; pay: CohortPayment } | null>(null);
  const confirmation = quote?.key === key ? quote : null;
  useEffect(() => { setQuote(null); }, [key]);
  async function pay(body: Record<string, unknown>, expectedTwd: number, onCreated?: (amountTwd: number, registrationId: unknown) => void) {
    const requestKey = key;
    setQuote(null);
    const data = await requestCohortCheckout(body);
    if (currentKey.current !== requestKey) throw new Error("結帳內容已變更，請重新確認後付款");
    if (!Number.isSafeInteger(data.amountTwd) || data.amountTwd <= 0) throw new Error("伺服器未提供有效應付金額，未前往付款");
    onCreated?.(data.amountTwd, data.registrationId);
    const payment: CohortPayment = { ...(data.checkout?.type ? data.checkout : data), registrationId: data.registrationId, statusToken: data.statusToken };
    if (data.amountTwd !== expectedTwd) {
      setQuote({ key: requestKey, amountTwd: data.amountTwd, expectedTwd, pay: payment });
      return;
    }
    dispatchCohortPayment(payment);
  }
  function confirm() {
    if (!confirmation || currentKey.current !== confirmation.key) throw new Error("結帳內容已變更，請重新確認後付款");
    dispatchCohortPayment(confirmation.pay);
    setQuote(null);
  }
  return { pay, confirmation, confirm, cancel: () => setQuote(null) };
}

export function CohortPaymentConfirmation({ state, onError, validate }: { state: ReturnType<typeof useCohortPaymentConfirmation>; onError: (message: string) => void; validate?: () => string | null }) {
  if (!state.confirmation) return null;
  const quote = state.confirmation;
  return <div role="alert" className="my-4 rounded-xl border border-primary bg-primary/5 p-4 text-sm space-y-3" data-testid="cohort-requote">
    <p>伺服器確認的應付金額為 <b>{twd(quote.amountTwd)}</b>，與頁面顯示的 {twd(quote.expectedTwd)} 不同（已購課優惠或價格更新）。尚未付款，請確認後再前往金流。</p>
    <div className="flex flex-wrap gap-2">
      <button type="button" className="rounded-lg bg-primary text-primary-foreground px-4 py-2 font-bold" onClick={() => { try { const message = validate?.(); if (message) throw new Error(message); state.confirm(); } catch (e) { onError(e instanceof Error ? e.message : "付款失敗"); } }}>以 {twd(quote.amountTwd)} 繼續付款</button>
      <button type="button" className="rounded-lg border border-border px-4 py-2" onClick={state.cancel}>取消，重新確認</button>
    </div>
  </div>;
}