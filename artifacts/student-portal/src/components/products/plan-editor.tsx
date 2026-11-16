import React, { useEffect, useMemo, useRef, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { isCentralPricedPlanCode } from "@/lib/course-center";
import { AlertTriangle, ChevronDown, LockKeyhole, X } from "lucide-react";

export type CourseAccessLevelMapping = { courseId: number; accessLevelId: number };
export type PlanDependencies = {
  purchaseCount: number; orderCount: number; bundleCount: number; registrationCount: number;
  seatCount: number; entitlementCount: number; pendingCount: number; legacyUnsnapshottedCount: number;
  hasReferences: boolean; rightsLocked: boolean;
};
export type Plan = {
  id: number; productId: number; code: string; title: string; description: string | null;
  price: number; originalPrice: number | null; badge: string | null; features: string[];
  grantsCourseCodes: string[]; welcomeEmailTemplateCode: string | null; sortOrder: number;
  isActive: boolean; includesPhysicalClass: boolean; seatDeliveryMode?: "physical" | "live" | null;
  /** How many people one purchase covers (三人同行 = 3). */
  partySize?: number;
  allowPhysicalAddon: boolean; paidCount: number; courseAccessLevels?: CourseAccessLevelMapping[];
  allowedServiceIds?: number[]; dependencies?: PlanDependencies;
};
export type CourseOption = { id: number; slug: string; title: string };
export type TmplOption = { code: string; name: string; isActive: boolean };
export type ServiceOption = { id: number; name: string; price: number; currency: string; active: boolean };
type AccessLevelOption = { id: number; courseId: number; code: string; title: string; isActive: boolean; archivedAt: string | null };
type SeatMode = "physical" | "live" | null;

export function formatMinorMoney(priceMinor: number, currency: string) {
  try {
    return new Intl.NumberFormat("zh-TW", { style: "currency", currency, minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(priceMinor / 100);
  } catch {
    return `${currency} ${(priceMinor / 100).toLocaleString()}`;
  }
}

/** Plan prices are stored in the product currency's display unit (same as the overview table). */
export function formatPlanPrice(amount: number, currency: string) {
  const cur = currency.trim().toUpperCase();
  return cur === "TWD" ? `NT$ ${amount.toLocaleString()}` : `${cur} ${amount.toLocaleString()}`;
}

export function suggestPlanCode(productSlug: string, grants: string[], seat: SeatMode, taken: string[]) {
  const raw = [productSlug, ...grants.filter((g) => g !== productSlug), seat ? `${seat}-voucher` : ""].filter(Boolean).join("-");
  const base = (raw.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "") || "plan").slice(0, 56);
  if (!taken.includes(base)) return base;
  for (let i = 2; i < 1000; i++) if (!taken.includes(`${base}-${i}`)) return `${base}-${i}`;
  return `${base}-${Date.now()}`;
}

type Draft = {
  code: string; codeTouched: boolean; title: string; description: string; price: string; originalPrice: string;
  badge: string; featuresText: string; sortOrder: string; isActive: boolean; includesPhysicalClass: boolean;
  allowPhysicalAddon: boolean; seatDeliveryMode: SeatMode; partySize: string; grants: string[]; mappings: CourseAccessLevelMapping[];
  levelMode: Record<number, boolean>; accessLevelsTouched: boolean; allowedServiceIds: number[]; welcomeEmailTemplateCode: string;
};

function toDraft(plan: Plan | null, scope: string): Draft {
  const mappings = plan?.courseAccessLevels || [];
  return {
    code: plan?.code || "", codeTouched: !!plan, title: plan?.title || "", description: plan?.description || "",
    price: plan ? String(plan.price) : "", originalPrice: plan?.originalPrice == null ? "" : String(plan.originalPrice),
    badge: plan?.badge || "", featuresText: (plan?.features || []).join("\n"), sortOrder: String(plan?.sortOrder ?? 100),
    isActive: plan ? plan.isActive : true, includesPhysicalClass: plan?.includesPhysicalClass ?? false,
    allowPhysicalAddon: plan?.allowPhysicalAddon ?? true, seatDeliveryMode: plan?.seatDeliveryMode ?? null,
    partySize: String(plan?.partySize ?? 1),
    grants: plan ? [...(plan.grantsCourseCodes || [])] : scope ? [scope] : [],
    mappings: [...mappings], levelMode: Object.fromEntries(mappings.map((m) => [m.courseId, true])),
    accessLevelsTouched: false, allowedServiceIds: [...(plan?.allowedServiceIds || [])],
    welcomeEmailTemplateCode: plan?.welcomeEmailTemplateCode || "",
  };
}

const sectionCls = "rounded-xl border border-border bg-card p-4 space-y-3";
const stepCls = "flex items-center gap-2 text-sm font-bold";
function Step({ n, children, id }: { n: number; children: React.ReactNode; id: string }) {
  return <h3 id={id} className={stepCls}><span className="grid h-6 w-6 place-items-center rounded-full bg-primary/10 text-xs text-primary tabular-nums" aria-hidden>{n}</span>{children}</h3>;
}

export interface PlanEditorProps {
  mode: "create" | "edit";
  product: { id: number; slug: string; title: string; currency: string };
  plan: Plan | null;
  scopeCourseSlug: string;
  courses: CourseOption[];
  services: ServiceOption[];
  servicesLoading: boolean;
  templates: TmplOption[];
  takenCodes: string[];
  onClose: () => void;
  onSaved: () => void;
}

export function PlanEditorDialog({ mode, product, plan, scopeCourseSlug, courses, services, servicesLoading, templates, takenCodes, onClose, onSaved }: PlanEditorProps) {
  const [d, setD] = useState<Draft>(() => toDraft(plan, scopeCourseSlug));
  const [saving, setSaving] = useState(false);
  const [fieldErr, setFieldErr] = useState<{ title?: string; price?: string; code?: string; originalPrice?: string }>({});
  const [physicalErr, setPhysicalErr] = useState("");
  const [accessErr, setAccessErr] = useState("");
  const [saveErr, setSaveErr] = useState("");
  const [levels, setLevels] = useState<Record<number, AccessLevelOption[] | { error: string }>>({});
  const inflight = useRef(new Set<number>());
  const errRef = useRef<HTMLDivElement | null>(null);

  const currency = product.currency.trim().toUpperCase();
  const isTwd = currency === "TWD";
  const rightsLocked = mode === "edit" && !!plan?.dependencies?.rightsLocked;
  // 統管 SKU：售價與上架只在統一價格管理修改；這裡保留其他內容與權益編輯。
  const priceLocked = mode === "edit" && isCentralPricedPlanCode(plan?.code);
  const set = (patch: Partial<Draft>) => setD((s) => ({ ...s, ...patch }));

  const courseBySlug = useMemo(() => new Map(courses.map((c) => [c.slug, c])), [courses]);
  const courseById = useMemo(() => new Map(courses.map((c) => [c.id, c])), [courses]);
  const knownSelected = d.grants.map((g) => courseBySlug.get(g)).filter((c): c is CourseOption => !!c);
  const unknownGrants = d.grants.filter((g) => !courseBySlug.has(g));
  const orphanMappings = d.mappings.filter((m) => { const c = courseById.get(m.courseId); return !c || !d.grants.includes(c.slug); });
  const autoCode = suggestPlanCode(product.slug, d.grants, d.seatDeliveryMode, takenCodes);
  const effectiveCode = mode === "create" && !d.codeTouched ? autoCode : d.code;
  const knownKey = knownSelected.map((c) => c.id).join(",");

  useEffect(() => {
    for (const c of knownSelected) {
      if (levels[c.id] || inflight.current.has(c.id)) continue;
      inflight.current.add(c.id);
      fetch(`/api/admin/courses/${c.id}/access-levels`, { credentials: "include" })
        .then(async (r) => {
          const data = await r.json().catch(() => ({}));
          if (!r.ok) throw new Error(data.message || `讀取「${c.title}」權限等級失敗`);
          setLevels((s) => ({ ...s, [c.id]: Array.isArray(data) ? data : [] }));
        })
        .catch((e) => setLevels((s) => ({ ...s, [c.id]: { error: e instanceof Error ? e.message : "讀取權限等級失敗" } })))
        .finally(() => inflight.current.delete(c.id));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [knownKey]);

  function retryLevels(courseId: number) {
    setLevels((s) => { const n = { ...s }; delete n[courseId]; return n; });
  }

  function toggleCourse(slug: string, on: boolean) {
    setAccessErr(""); setPhysicalErr("");
    setD((s) => {
      if (on) return { ...s, grants: s.grants.includes(slug) ? s.grants : [...s.grants, slug] };
      const course = courseBySlug.get(slug);
      const removedMapping = !!course && s.mappings.some((m) => m.courseId === course.id);
      const levelMode = { ...s.levelMode };
      if (course) delete levelMode[course.id];
      return {
        ...s, grants: s.grants.filter((g) => g !== slug), levelMode,
        mappings: course ? s.mappings.filter((m) => m.courseId !== course.id) : s.mappings,
        accessLevelsTouched: s.accessLevelsTouched || removedMapping,
      };
    });
  }

  function setScope(courseId: number, levelModeOn: boolean) {
    setAccessErr("");
    setD((s) => ({
      ...s, levelMode: { ...s.levelMode, [courseId]: levelModeOn },
      mappings: levelModeOn ? s.mappings : s.mappings.filter((m) => m.courseId !== courseId),
      accessLevelsTouched: s.accessLevelsTouched || (!levelModeOn && s.mappings.some((m) => m.courseId === courseId)),
    }));
  }

  function setLevel(courseId: number, levelId: number | null) {
    setAccessErr("");
    setD((s) => ({
      ...s,
      mappings: [...s.mappings.filter((m) => m.courseId !== courseId), ...(levelId ? [{ courseId, accessLevelId: levelId }] : [])],
      accessLevelsTouched: true,
    }));
  }

  function removeOrphan(m: CourseAccessLevelMapping) {
    setAccessErr("");
    setD((s) => ({ ...s, mappings: s.mappings.filter((x) => !(x.courseId === m.courseId && x.accessLevelId === m.accessLevelId)), accessLevelsTouched: true }));
  }

  const anyLevelMode = knownSelected.some((c) => d.levelMode[c.id]);
  const multiCourse = d.grants.length > 1;

  function focusError() { requestAnimationFrame(() => errRef.current?.focus()); }

  async function save() {
    if (saving) return;
    setSaveErr(""); setAccessErr(""); setPhysicalErr("");
    const fe: typeof fieldErr = {};
    if (!d.title.trim()) fe.title = "請填寫方案名稱，學員在結帳頁會看到。";
    const price = Number(d.price);
    if (d.price.trim() === "" || !Number.isFinite(price) || price < 0) fe.price = `請輸入 0 以上的售價（${currency}）。`;
    if (d.originalPrice.trim() !== "" && (!Number.isFinite(Number(d.originalPrice)) || Number(d.originalPrice) < 0)) fe.originalPrice = "原價需為 0 以上的數字，或留白。";
    if (mode === "create" && !effectiveCode.trim()) fe.code = "請填寫方案代碼。";
    setFieldErr(fe);
    if (Object.keys(fe).length) { setSaveErr("有欄位需要修正，請查看標示的欄位。"); focusError(); return; }

    if (d.includesPhysicalClass && !isTwd) {
      setPhysicalErr("包含實體課的方案僅支援 TWD 幣別，請先將產品幣別設為 TWD，或取消「方案包含實體課」。");
      focusError(); return;
    }
    const grantsCourseCodes = d.grants;
    if (d.seatDeliveryMode && !rightsLocked) {
      const seatError = !isTwd ? "選課券方案僅支援 TWD 幣別。"
        : !d.includesPhysicalClass ? "選課券方案必須勾選「方案包含課程」。"
        : grantsCourseCodes.length !== 1 ? `選課券方案必須剛好授課一個課程（目前 ${grantsCourseCodes.length} 個）。跨課程套裝不可發選課券，請移除多餘課程或改為「選課券：無」。` : null;
      if (seatError) { setPhysicalErr(seatError); focusError(); return; }
    }
    const partySize = Number(d.partySize);
    {
      const partyError = !Number.isSafeInteger(partySize) || partySize < 1 || partySize > 10 ? "同行人數請填 1 到 10 的整數（1 代表一般方案）。"
        : partySize === 1 ? null
        : !isTwd ? "同行方案僅支援 TWD 幣別。"
        : grantsCourseCodes.length !== 1 ? "同行方案只能包含一門課程。"
        : d.includesPhysicalClass && !d.seatDeliveryMode ? "含實體課的同行方案要用選課券（每人一張，付款後各自選日期），請把「選課券」設為實體或直播。" : null;
      if (partyError) { setPhysicalErr(partyError); focusError(); return; }
    }
    const missingPick = knownSelected.filter((c) => d.levelMode[c.id] && !d.mappings.some((m) => m.courseId === c.id));
    if (missingPick.length) {
      setAccessErr(`「${missingPick.map((c) => c.title).join("」「")}」選了「只開放指定等級」，但還沒選等級。請選一個等級，或改回「整門課程」。`);
      focusError(); return;
    }
    if (orphanMappings.length) {
      setAccessErr("有權限設定對應到不在此方案中的課程（見「無法對應的舊權限設定」）。請重新加入該課程，或移除該設定。");
      focusError(); return;
    }
    if (d.mappings.length > 0) {
      const missing = grantsCourseCodes.filter((slug) => { const c = courseBySlug.get(slug); return !c || !d.mappings.some((m) => m.courseId === c.id); });
      if (missing.length) {
        const names = missing.map((slug) => courseBySlug.get(slug)?.title || slug);
        setAccessErr(`只要有一門課選了「指定等級」，此方案的每一門課都必須指定等級。尚未指定：${names.join("、")}。若要讓學員看整門課，請把所有課程都改回「整門課程」。`);
        focusError(); return;
      }
    }

    const body: Record<string, unknown> = {
      code: mode === "create" ? effectiveCode.trim() : plan!.code,
      title: d.title, description: d.description.trim() ? d.description : null,
      price: Number(d.price) || 0,
      originalPrice: d.originalPrice.trim() === "" ? null : Number(d.originalPrice),
      badge: d.badge.trim() ? d.badge : null,
      features: d.featuresText.split("\n").map((s) => s.trim()).filter(Boolean),
      grantsCourseCodes,
      welcomeEmailTemplateCode: d.welcomeEmailTemplateCode || null,
      sortOrder: Number(d.sortOrder) || 0, isActive: d.isActive,
      includesPhysicalClass: d.includesPhysicalClass,
      allowPhysicalAddon: d.allowPhysicalAddon,
      partySize,
    };
    if (!rightsLocked) body.seatDeliveryMode = d.seatDeliveryMode ?? null;
    if (d.mappings.length > 0 || d.accessLevelsTouched) body.courseAccessLevels = d.mappings;

    setSaving(true);
    try {
      const r = mode === "create"
        ? await fetch(`/api/admin/products/${product.id}/plans`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
        : await fetch(`/api/admin/plans/${plan!.id}`, { method: "PUT", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const saved = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(saved.message || `儲存方案失敗（HTTP ${r.status}）`);
      const planId = mode === "edit" ? plan!.id : saved.id;
      if (!Number.isInteger(planId)) throw new Error("方案已儲存，但找不到方案編號，無法設定可加購服務");
      const mr = await fetch(`/api/admin/plans/${planId}/services`, {
        method: "PUT", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ allowedServiceIds: d.allowedServiceIds }),
      });
      const md = await mr.json().catch(() => ({}));
      if (!mr.ok) throw new Error(md.message || "方案已儲存，但加購服務設定失敗");
      onSaved();
    } catch (e) {
      setSaveErr(e instanceof Error ? e.message : "儲存方案失敗");
      focusError();
    } finally {
      setSaving(false);
    }
  }

  const activeServices = services.filter((s) => s.active);
  const summary = buildSummary();

  function buildSummary() {
    const lines: string[] = [];
    const priceN = Number(d.price);
    const priceText = d.price.trim() !== "" && Number.isFinite(priceN) ? formatPlanPrice(priceN, currency) : "（尚未填售價）";
    lines.push(`學員在「${product.title}」以 ${priceText} 購買「${d.title.trim() || "（尚未命名）"}」${d.isActive ? "" : "（目前停用，不會出現在銷售頁）"}。`);
    if (d.grants.length === 0) lines.push("此方案目前不開通任何課程。");
    else {
      const parts = d.grants.map((g) => {
        const c = courseBySlug.get(g);
        if (!c) return `「${g}」（舊代碼，找不到對應課程，原樣保留）`;
        const m = d.mappings.find((x) => x.courseId === c.id);
        const lv = m ? (Array.isArray(levels[c.id]) ? (levels[c.id] as AccessLevelOption[]).find((l) => l.id === m.accessLevelId) : undefined) : undefined;
        if (m) return `「${c.title}」只開放等級「${lv?.title || `#${m.accessLevelId}`}」`;
        return `「${c.title}」整門課程`;
      });
      lines.push(`付款後開通：${parts.join("；")}。`);
      lines.push("觀看期限：此方案本身不設定期限，依各課程現行權限規則。");
    }
    if (d.seatDeliveryMode) lines.push(`另含一張${d.seatDeliveryMode === "live" ? "直播" : "實體"}選課券，付款後效期一年，由學員到後台自選梯次。`);
    if (Number(d.partySize) > 1) lines.push(`${d.partySize} 人同行：售價是 ${d.partySize} 人的總價，由一人付款並在結帳時填其他 ${Number(d.partySize) - 1} 位的姓名和 Email；付款後每人都開通課程${d.seatDeliveryMode ? "、各一張選課券" : ""}。單獨結帳，不能加購其他課、不能用合作碼。`);
    else if (d.includesPhysicalClass) lines.push("售價已含實體課，學員結帳時選梯次，不另收費。");
    else if (d.allowPhysicalAddon && isTwd) lines.push("結帳時可另外加購實體課（依梯次價格）。");
    else lines.push("不含實體課，也不開放加購實體課。");
    const svc = activeServices.filter((s) => d.allowedServiceIds.includes(s.id)).map((s) => s.name);
    if (svc.length) lines.push(`結帳可加購服務：${svc.join("、")}。`);
    return lines;
  }

  const anyErr = saveErr || physicalErr || accessErr;

  return (
    <Dialog open onOpenChange={(o) => { if (!o && !saving) onClose(); }}>
      <DialogContent className="flex max-h-[92dvh] max-w-2xl flex-col gap-0 overflow-hidden p-0" data-testid="dialog-plan-editor">
        <DialogHeader className="shrink-0 border-b border-border px-5 py-4 pr-10 text-left">
          <DialogTitle>{mode === "create" ? "新增方案" : `編輯方案：${plan?.title}`}</DialogTitle>
          <DialogDescription>銷售專區「{product.title}」・幣別 {currency}。依序填寫，下方會即時說明學員會買到什麼。</DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4" data-testid="plan-editor-body">
          {rightsLocked && (
            <div role="note" className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900" data-testid="notice-plan-rights-locked">
              <LockKeyhole className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>此方案已有購買、報名或權益紀錄，包含的課程、觀看範圍、選課券、包含實體課與加購實體課設定已鎖定。如需不同權益，請新增方案並停用或封存此方案。售價、名稱、排序與啟用狀態仍可修改。</span>
            </div>
          )}

          <section className={sectionCls} aria-labelledby="pe-s1">
            <Step n={1} id="pe-s1">方案名稱與價格</Step>
            <div>
              <Label htmlFor="plan-title">方案名稱</Label>
              <Input id="plan-title" data-testid="input-plan-title" value={d.title} aria-invalid={!!fieldErr.title} aria-describedby={fieldErr.title ? "plan-title-err" : undefined}
                onChange={(e) => { set({ title: e.target.value }); setFieldErr((f) => ({ ...f, title: undefined })); }} placeholder="例如：線上課＋實體一日班" />
              {fieldErr.title && <p id="plan-title-err" className="mt-1 text-xs text-destructive">{fieldErr.title}</p>}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="plan-price">售價（{currency}{isTwd ? "，整數元" : ""}）</Label>
                <Input id="plan-price" data-testid="input-plan-price" readOnly={priceLocked} disabled={priceLocked} type="number" min="0" inputMode="decimal" value={d.price} aria-invalid={!!fieldErr.price} aria-describedby="plan-price-help"
                  onChange={(e) => { set({ price: e.target.value }); setFieldErr((f) => ({ ...f, price: undefined })); }} />
                <p id="plan-price-help" className={`mt-1 text-xs ${fieldErr.price ? "text-destructive" : "text-muted-foreground"}`}>{priceLocked ? <>售價由統一價格管理設定，此處唯讀。<a href={`${import.meta.env.BASE_URL.replace(/\/$/, "")}/admin/products#commerce-pricing`} className="ml-1 font-medium text-primary underline">前往設定</a></> : fieldErr.price || "與方案總表顯示的金額單位相同，不需換算。"}</p>
              </div>
              <div>
                <Label htmlFor="plan-original-price">原價（選填，顯示劃線價）</Label>
                <Input id="plan-original-price" data-testid="input-plan-original-price" type="number" min="0" value={d.originalPrice} aria-invalid={!!fieldErr.originalPrice}
                  onChange={(e) => { set({ originalPrice: e.target.value }); setFieldErr((f) => ({ ...f, originalPrice: undefined })); }} />
                {fieldErr.originalPrice && <p className="mt-1 text-xs text-destructive">{fieldErr.originalPrice}</p>}
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={d.isActive} disabled={priceLocked} onChange={(e) => set({ isActive: e.target.checked })} data-testid="checkbox-plan-active" />
              啟用（上架販售；停用後保留所有紀錄，可隨時再啟用）
            </label>
          </section>

          <section className={sectionCls} aria-labelledby="pe-s2" data-testid="section-plan-courses">
            <Step n={2} id="pe-s2">包含哪些課程</Step>
            <p className="text-xs text-muted-foreground">勾選學員付款後會開通的課程。勾選兩門以上就是跨課程套裝。</p>
            {courses.length === 0 && <p className="text-xs text-amber-700">課程清單無法載入或尚無課程；既有課程代碼會原樣保留。</p>}
            <fieldset disabled={rightsLocked} className="grid gap-2 sm:grid-cols-2">
              <legend className="sr-only">包含的課程</legend>
              {courses.map((c) => {
                const on = d.grants.includes(c.slug);
                return (
                  <label key={c.id} className={`flex cursor-pointer items-start gap-2 rounded-lg border p-2.5 text-sm transition-colors ${on ? "border-primary/50 bg-primary/5" : "border-border hover:bg-muted/40"} ${rightsLocked ? "cursor-not-allowed opacity-70" : ""}`}>
                    <input type="checkbox" className="mt-0.5" checked={on} onChange={(e) => toggleCourse(c.slug, e.target.checked)} data-testid={`checkbox-plan-course-${c.slug}`} />
                    <span className="min-w-0"><span className="font-medium">{c.title}</span>{c.slug === scopeCourseSlug && <span className="ml-1 text-[11px] text-primary">（目前篩選的課程）</span>}<span className="block font-mono text-[11px] text-muted-foreground">{c.slug}</span></span>
                  </label>
                );
              })}
            </fieldset>
            {unknownGrants.length > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900" data-testid="panel-plan-legacy-grants">
                <p className="flex items-center gap-1.5 font-bold"><AlertTriangle className="h-3.5 w-3.5" aria-hidden />舊課程代碼（找不到對應課程）</p>
                <p className="mt-1">以下代碼會原樣保留並照常送出，系統不會自動刪除或改寫。確認不需要時才移除。</p>
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {unknownGrants.map((g) => (
                    <li key={g} className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-background px-2 py-0.5 font-mono" data-testid={`chip-plan-legacy-grant-${g}`}>
                      {g}
                      {!rightsLocked && (
                        <button type="button" onClick={() => toggleCourse(g, false)} aria-label={`移除舊代碼 ${g}`} className="rounded p-0.5 hover:bg-amber-100" data-testid={`button-remove-legacy-grant-${g}`}><X className="h-3 w-3" /></button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <section className={sectionCls} aria-labelledby="pe-s3" data-testid="section-plan-scope">
            <Step n={3} id="pe-s3">每門課可以看哪些內容</Step>
            <p className="text-xs leading-relaxed text-muted-foreground">
              「整門課程」＝沿用該課程既有的完整權限。「只開放指定等級」＝只開放該等級包含的單元。系統規則：只要有一門課選指定等級，此方案每一門課都要指定等級。只影響之後的新購買，不會改動已購學員。
            </p>
            {knownSelected.length === 0 ? (
              <p className="text-xs text-muted-foreground">先在上一步勾選課程。</p>
            ) : knownSelected.map((c) => {
              const lv = levels[c.id];
              const loaded = Array.isArray(lv) ? lv : null;
              const usable = loaded ? loaded.filter((l) => l.isActive && !l.archivedAt) : [];
              const selectedId = d.mappings.find((m) => m.courseId === c.id)?.accessLevelId;
              const selectedUnavailable = !!selectedId && loaded && !usable.some((l) => l.id === selectedId);
              const levelOn = !!d.levelMode[c.id];
              return (
                <fieldset key={c.id} disabled={rightsLocked} className="rounded-lg border border-border p-3" data-testid={`fieldset-plan-scope-${c.slug}`}>
                  <legend className="px-1 text-sm font-medium">{c.title}</legend>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                    <label className="flex items-center gap-1.5"><input type="radio" name={`scope-${c.id}`} checked={!levelOn} onChange={() => setScope(c.id, false)} data-testid={`radio-plan-scope-whole-${c.slug}`} />整門課程</label>
                    <label className="flex items-center gap-1.5"><input type="radio" name={`scope-${c.id}`} checked={levelOn} onChange={() => setScope(c.id, true)} data-testid={`radio-plan-scope-level-${c.slug}`} />只開放指定等級</label>
                  </div>
                  {levelOn && (
                    <div className="mt-2">
                      {!lv && <p className="text-xs text-muted-foreground">讀取可用等級…</p>}
                      {lv && !loaded && (
                        <p className="text-xs text-destructive">{(lv as { error: string }).error} <button type="button" className="underline" onClick={() => retryLevels(c.id)}>重試</button></p>
                      )}
                      {loaded && (
                        <>
                          <Label htmlFor={`plan-level-${c.id}`} className="sr-only">{c.title} 權限等級</Label>
                          <select id={`plan-level-${c.id}`} aria-label={`${c.title} 權限等級`} className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
                            value={selectedId || ""} onChange={(e) => setLevel(c.id, e.target.value ? Number(e.target.value) : null)} data-testid={`select-plan-access-level-${c.slug}`}>
                            <option value="">請選擇等級</option>
                            {selectedUnavailable && <option value={selectedId}>目前設定的等級（#{selectedId}）已停用或封存</option>}
                            {usable.map((l) => <option key={l.id} value={l.id}>{l.title}（{l.code}）</option>)}
                          </select>
                          {usable.length === 0 && <p className="mt-1 text-xs text-muted-foreground">這門課還沒有可用等級。請到課程工作區「基本設定」建立，或改回「整門課程」。</p>}
                        </>
                      )}
                    </div>
                  )}
                </fieldset>
              );
            })}
            {orphanMappings.length > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900" data-testid="panel-plan-orphan-levels">
                <p className="font-bold">無法對應的舊權限設定</p>
                <ul className="mt-1 space-y-1">
                  {orphanMappings.map((m) => (
                    <li key={`${m.courseId}-${m.accessLevelId}`} className="flex items-center justify-between gap-2">
                      <span>課程 {courseById.get(m.courseId)?.title || `#${m.courseId}`} → 等級 #{m.accessLevelId}（此課程不在方案中）</span>
                      {!rightsLocked && <button type="button" className="underline" onClick={() => removeOrphan(m)}>移除</button>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {anyLevelMode && knownSelected.some((c) => !d.levelMode[c.id]) && (
              <p className="text-xs text-amber-700">提醒：已有課程選「指定等級」，其他課程也需要指定等級才能儲存。</p>
            )}
            {accessErr && <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive" data-testid="plan-access-error">{accessErr}</p>}
          </section>

          <section className={sectionCls} aria-labelledby="pe-s4" data-testid="section-plan-delivery">
            <Step n={4} id="pe-s4">實體／直播課與選課券</Step>
            <div className="flex items-center gap-2">
              <input id="plan-includes-physical-class" type="checkbox" checked={d.includesPhysicalClass}
                disabled={rightsLocked || (!isTwd && !d.includesPhysicalClass)} aria-describedby="plan-includes-physical-class-help"
                onChange={(e) => { const checked = e.target.checked; if (checked && !isTwd) return; setPhysicalErr(""); set({ includesPhysicalClass: checked, seatDeliveryMode: checked ? d.seatDeliveryMode : null }); }}
                data-testid="checkbox-plan-includes-physical-class" />
              <Label htmlFor="plan-includes-physical-class">方案包含課程（實體或直播）</Label>
            </div>
            <p id="plan-includes-physical-class-help" className="text-xs leading-relaxed text-muted-foreground">
              {d.seatDeliveryMode ? "方案價格已含一張選課券，結帳不選日期，學員付款後到學員後台自行選梯次。" : "方案價格已含實體課，學員結帳須選擇梯次，不會另加實體課費用"}
            </p>
            <div className="grid gap-1 sm:grid-cols-[auto_1fr] sm:items-center sm:gap-3">
              <Label htmlFor="plan-seat-delivery-mode">選課券</Label>
              <select id="plan-seat-delivery-mode" value={d.seatDeliveryMode ?? ""} disabled={rightsLocked || !isTwd} aria-describedby="plan-seat-delivery-mode-help"
                onChange={(e) => { const v = e.target.value === "physical" || e.target.value === "live" ? e.target.value : null; setPhysicalErr(""); set({ seatDeliveryMode: v, includesPhysicalClass: v ? true : d.includesPhysicalClass }); }}
                className="h-9 rounded-md border border-input bg-background px-2 text-sm disabled:opacity-60" data-testid="select-plan-seat-delivery-mode">
                <option value="">選課券：無</option>
                <option value="physical">選課券：實體</option>
                <option value="live">選課券：直播</option>
              </select>
            </div>
            <p id="plan-seat-delivery-mode-help" className="text-xs leading-relaxed text-muted-foreground" data-testid="text-plan-seat-mode-help">
              {rightsLocked
                ? "此方案已有訂單或權益紀錄，授課方式已鎖定，不可修改選課券設定。"
                : d.seatDeliveryMode
                  ? `付款後發一張${d.seatDeliveryMode === "live" ? "直播" : "實體"}選課券（效期一年）。限 TWD、只能包含一門課程。${multiCourse ? `目前包含 ${d.grants.length} 門課程，跨課程套裝不可發選課券。` : ""}`
                  : `不發選課券：依上方設定在結帳時選梯次或加購。${!isTwd ? "選課券僅支援 TWD。" : multiCourse ? "跨課程套裝不可發選課券。" : ""}`}
            </p>
            <div className="grid gap-1 sm:grid-cols-[auto_1fr] sm:items-center sm:gap-3">
              <Label htmlFor="plan-party-size">同行人數</Label>
              <Input id="plan-party-size" type="number" min="1" max="10" step="1" inputMode="numeric" value={d.partySize} className="h-9 w-24"
                onChange={(e) => { setPhysicalErr(""); set({ partySize: e.target.value }); }} data-testid="input-plan-party-size" />
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground" data-testid="text-plan-party-size-help">
              {Number(d.partySize) > 1
                ? `${d.partySize} 人同行：售價填 ${d.partySize} 人的總價（例如三人同行一人免費，就填兩人份）。結帳時付款人要填另外 ${Number(d.partySize) - 1} 位的姓名和 Email，付款後每個人都開通課程${d.seatDeliveryMode ? "並各拿一張選課券" : ""}，系統會寄信通知他們。`
                : "一般方案填 1。要做「三人同行一人免費」，填 3，售價填兩人份。"}
            </p>
            <div className="flex items-center gap-2">
              <input id="plan-allow-physical-addon" type="checkbox" checked={d.allowPhysicalAddon}
                disabled={rightsLocked || d.includesPhysicalClass || !isTwd} aria-describedby="plan-allow-physical-addon-help"
                onChange={(e) => set({ allowPhysicalAddon: e.target.checked })} data-testid="checkbox-plan-allow-physical-addon" />
              <Label htmlFor="plan-allow-physical-addon">允許加購實體課</Label>
            </div>
            <p id="plan-allow-physical-addon-help" className="text-xs leading-relaxed text-muted-foreground" data-testid="text-plan-allow-physical-addon-help">
              {d.includesPhysicalClass
                ? "此方案已包含實體課，不另收費；加購設定暫不適用，取消包含後會恢復原設定。即使關閉加購也不會移除已包含的實體課。"
                : !isTwd
                  ? "實體課加購僅支援 TWD 幣別；目前保留此設定，但不開放加購。"
                  : !d.allowPhysicalAddon
                    ? "此方案不開放加購實體課，結帳僅購買線上課。既有實體課報名不受影響。"
                    : "此方案結帳可選擇加購實體課，費用依梯次的新生價計算；已擁有該課程權限的學員依舊生價計算。"}
            </p>
            {!isTwd && <p className="text-xs text-amber-700">包含實體課僅支援 TWD 幣別，請先將產品幣別設為 TWD；已勾選的方案可取消勾選。</p>}
            {physicalErr && <p role="alert" className="text-xs text-destructive" data-testid="plan-physical-class-error">{physicalErr}</p>}
          </section>

          <section className={sectionCls} aria-labelledby="pe-s5">
            <Step n={5} id="pe-s5">結帳可加購服務（選填）</Step>
            <p className="text-xs text-muted-foreground">只在這個方案的結帳頁提供。不影響既有學員與課程權限。</p>
            {servicesLoading ? <p className="text-xs text-muted-foreground">讀取可加購服務中…</p>
              : activeServices.length === 0 ? <p className="text-xs text-muted-foreground">沒有啟用中的加購服務。可在本頁下方「加購服務目錄」建立。</p>
              : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {activeServices.map((s) => (
                    <label key={s.id} className="flex cursor-pointer items-start gap-2 rounded-md border border-border p-2 text-sm">
                      <input type="checkbox" checked={d.allowedServiceIds.includes(s.id)} data-testid={`checkbox-plan-service-${s.id}`}
                        onChange={(e) => set({ allowedServiceIds: e.target.checked ? [...d.allowedServiceIds, s.id] : d.allowedServiceIds.filter((x) => x !== s.id) })} />
                      <span><span className="font-medium">{s.name}</span><span className="ml-2 text-xs text-muted-foreground">{formatMinorMoney(s.price, s.currency)}</span></span>
                    </label>
                  ))}
                </div>
              )}
          </section>

          <details className="group rounded-xl border border-dashed border-border bg-muted/20 p-4" data-testid="plan-advanced">
            <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded">
              進階：代碼、銷售頁文案、歡迎信、排序
              <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden />
            </summary>
            <div className="mt-3 space-y-3">
              <div>
                <Label htmlFor="plan-code">方案代碼（結帳連結與訂單使用）</Label>
                <Input id="plan-code" data-testid="input-plan-code" className="font-mono" value={effectiveCode} disabled={mode === "edit"} placeholder="vibecoding-vsl"
                  aria-invalid={!!fieldErr.code}
                  onChange={(e) => { set({ code: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""), codeTouched: true }); setFieldErr((f) => ({ ...f, code: undefined })); }} />
                <p className={`mt-1 text-xs ${fieldErr.code ? "text-destructive" : "text-muted-foreground"}`}>
                  {fieldErr.code || (mode === "edit" ? "建立後不可修改，以免舊訂單與連結失效。" : d.codeTouched ? "已手動指定。" : "依銷售專區與課程自動產生，可修改；建立後即固定。")}
                </p>
              </div>
              <div>
                <Label htmlFor="plan-grants-text">課程代碼（進階檢視，與第 2 步同步）</Label>
                <Input id="plan-grants-text" data-testid="input-plan-grants" disabled={rightsLocked} className="font-mono" placeholder="ai-video, vibecoding"
                  value={d.grants.join(", ")}
                  onChange={(e) => {
                    const next = Array.from(new Set(e.target.value.split(",").map((s) => s.trim()).filter(Boolean)));
                    for (const g of d.grants) if (!next.includes(g)) toggleCourse(g, false);
                    setD((s) => ({ ...s, grants: next }));
                  }} />
              </div>
              <div><Label htmlFor="plan-desc">說明</Label><Textarea id="plan-desc" value={d.description} onChange={(e) => set({ description: e.target.value })} /></div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div><Label htmlFor="plan-badge">徽章</Label><Input id="plan-badge" value={d.badge} onChange={(e) => set({ badge: e.target.value })} placeholder="最划算" /></div>
                <div><Label htmlFor="plan-sort">排序（數字小的在前）</Label><Input id="plan-sort" type="number" value={d.sortOrder} onChange={(e) => set({ sortOrder: e.target.value })} /></div>
              </div>
              <div><Label htmlFor="plan-features">特色（每行一項，顯示在銷售頁）</Label><Textarea id="plan-features" rows={4} value={d.featuresText} onChange={(e) => set({ featuresText: e.target.value })} /></div>
              <div>
                <Label htmlFor="plan-welcome">歡迎信模板（未設定則使用系統預設）</Label>
                <select id="plan-welcome" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={d.welcomeEmailTemplateCode}
                  onChange={(e) => set({ welcomeEmailTemplateCode: e.target.value })} data-testid="select-plan-welcome-template">
                  <option value="">（使用系統預設歡迎信）</option>
                  {templates.map((t) => <option key={t.code} value={t.code} disabled={!t.isActive}>{t.name} ({t.code}){t.isActive ? "" : " — 未啟用"}</option>)}
                </select>
              </div>
            </div>
          </details>

          <section aria-labelledby="pe-sum" className="rounded-xl border border-primary/25 bg-primary/[0.04] p-4" data-testid="plan-summary">
            <h3 id="pe-sum" className="text-sm font-bold">儲存前確認：學員會買到什麼</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm" aria-live="polite">
              {summary.map((l, i) => <li key={i}>{l}</li>)}
            </ul>
            {mode === "create" && <p className="mt-2 font-mono text-[11px] text-muted-foreground">方案代碼：{effectiveCode}</p>}
          </section>
        </div>

        <DialogFooter className="shrink-0 flex-col gap-2 border-t border-border px-5 py-3 sm:flex-col sm:space-x-0">
          {anyErr && (
            <div ref={errRef} tabIndex={-1} className="focus:outline-none">
              {saveErr && <p role="alert" className="w-full rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive" data-testid="plan-save-error">{saveErr}</p>}
              {!saveErr && <p className="text-xs text-destructive">無法儲存，請查看上方標示的錯誤。</p>}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose} disabled={saving}>取消</Button>
            <Button onClick={() => void save()} disabled={saving} data-testid="button-save-plan">{saving ? "儲存中…" : saveErr ? "重試儲存" : "儲存方案"}</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
