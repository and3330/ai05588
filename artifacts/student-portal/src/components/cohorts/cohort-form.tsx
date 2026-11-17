import React from "react";
import { Link } from "wouter";
import { STAFF_COURSE_SLUG, STAFF_SALES_HREF } from "@/lib/course-center";
import { Plus, Trash2, AlertTriangle, Loader2, Save } from "lucide-react";
import {
  type CohortFormValues, type CohortStatus, COHORT_STATUS_LABEL, validateCohortForm,
} from "@/lib/cohorts";

export interface CourseOption { id: number; title: string; slug: string }

const field = "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30";
const label = "block text-xs font-bold text-muted-foreground mb-1";

export function CohortForm({
  initial, courses, saving, serverError, isNew, draftOnly = false, hasBookings = false, readOnlyPricing = false, onSubmit, onCancel,
}: {
  initial: CohortFormValues;
  courses: CourseOption[];
  saving: boolean;
  serverError: string | null;
  isNew: boolean;
  draftOnly?: boolean;
  hasBookings?: boolean;
  readOnlyPricing?: boolean;
  onSubmit: (v: CohortFormValues) => void;
  onCancel: () => void;
}) {
  const [v, setV] = React.useState<CohortFormValues>(initial);
  const [touched, setTouched] = React.useState(false);
  const errors = validateCohortForm(v);
  const set = <K extends keyof CohortFormValues>(k: K, val: CohortFormValues[K]) => setV((p) => ({ ...p, [k]: val }));
  const setSession = (i: number, k: "startsAt" | "endsAt", val: string) =>
    setV((p) => ({ ...p, sessions: p.sessions.map((s, j) => (j === i ? { ...s, [k]: val } : s)) }));

  // Status options: new cohorts start as draft/open; lifecycle transitions are separate actions.
  const isStaff = courses.find((c) => String(c.id) === String(v.courseId))?.slug === STAFF_COURSE_SLUG;
  const statusOptions: CohortStatus[] = draftOnly ? ["draft"] : isNew ? ["draft", "open"] : [initial.status];

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => { e.preventDefault(); setTouched(true); if (errors.length === 0) onSubmit(v); }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="cohort-course" className={label}>課程</label>
          <select id="cohort-course" className={field} value={v.courseId} onChange={(e) => set("courseId", e.target.value)} disabled={hasBookings || readOnlyPricing}>
            <option value="">選擇線上課程</option>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
          <p className="mt-1 text-xs text-muted-foreground">{hasBookings ? "已有報名紀錄，不可直接更換課程；請新增梯次，避免影響原報名權益。" : "尚無報名紀錄，可更換課程、授課方式與日期，儲存後生效。"}</p>
        </div>
        <div>
          <label className={label}>梯次名稱</label>
          <input className={field} value={v.name} onChange={(e) => set("name", e.target.value)} placeholder="例：台北 5 月週末班" />
        </div>
        <div>
          <label htmlFor="cohort-delivery" className={label}>授課方式</label>
          <select id="cohort-delivery" className={field} value={v.deliveryMode ?? "physical"} disabled={hasBookings || readOnlyPricing} onChange={(e) => set("deliveryMode", e.target.value as "physical" | "live")}>
            <option value="physical">實體課</option>
            <option value="live">直播課</option>
          </select>
          {hasBookings && <p className="mt-1 text-xs text-muted-foreground">已有報名紀錄的梯次不可變更授課方式，請新增梯次。</p>}
        </div>
        <div>
          <label htmlFor="cohort-location" className={label}>{v.deliveryMode === "live" ? "直播平台（公開顯示）" : "上課地點"}</label>
          <input id="cohort-location" className={field} value={v.location} onChange={(e) => set("location", e.target.value)} placeholder={v.deliveryMode === "live" ? "例如：Zoom" : "台北市中山區..."} />
          {v.deliveryMode === "live" && <p className="mt-1 text-xs text-muted-foreground">請填平台名稱，勿填私人會議連結或密碼；切換授課方式後請確認此欄。</p>}
        </div>
        {readOnlyPricing ? (
          <p className="sm:col-span-2 rounded-xl border p-3 text-sm" data-testid="note-cohort-locked-pricing">價格沿用原梯次，由管理員設定，子管理員不能變更。</p>
        ) : isStaff ? (
          <div className="sm:col-span-2 rounded-xl border border-primary/20 bg-primary/5 p-3 text-xs" data-testid="note-cohort-staff-pricing">
            AI 超級主理人的梯次不另設單獨售價，學員費用由套裝與年度加購決定。請至
            <Link href={STAFF_SALES_HREF} className="mx-1 font-bold text-primary underline" data-testid="link-cohort-staff-sales">銷售方案專屬設定</Link>
            調整。原有梯次價格欄位會原樣保留送出，不會被修改。
          </div>
        ) : (
          <fieldset className="sm:col-span-2 grid gap-3 sm:grid-cols-2 rounded-xl border border-dashed border-border p-3" data-testid="fieldset-cohort-legacy-pricing">
            <legend className="px-1 text-xs font-bold text-muted-foreground">進階：舊版梯次價格（仍有效）</legend>
            <div>
              <label htmlFor="cohort-new-student-price" className={label}>{v.deliveryMode === "live" ? "新生直播課費用（TWD）" : "新生實體課費用（TWD）"}</label>
              <input id="cohort-new-student-price" data-testid="input-cohort-new-student-price" className={field} inputMode="numeric" value={v.newStudentPriceTwd} onChange={(e) => set("newStudentPriceTwd", e.target.value)} aria-describedby="cohort-prices-help" />
            </div>
            <div>
              <label htmlFor="cohort-alumni-price" className={label}>{v.deliveryMode === "live" ? "舊生直播課費用（TWD）" : "舊生實體課費用（TWD）"}</label>
              <input id="cohort-alumni-price" data-testid="input-cohort-alumni-price" className={field} inputMode="numeric" value={v.alumniPriceTwd} onChange={(e) => set("alumniPriceTwd", e.target.value)} aria-describedby="cohort-prices-help" />
            </div>
            <p id="cohort-prices-help" className="sm:col-span-2 text-xs text-muted-foreground">此課程單獨報名梯次時的收費。兩個價格獨立設定，皆為新台幣整數（非分）。舊生資格須有這門線上課的有效權限；實際資格與費用由結帳系統確認。方案已包含課程梯次時不另加收費用。</p>
          </fieldset>
        )}
        <div>
          <label htmlFor="cohort-capacity" className={label}>名額</label>
          <input id="cohort-capacity" data-testid="input-cohort-capacity" className={field} inputMode="numeric" value={v.capacity} onChange={(e) => set("capacity", e.target.value.replace(/[^\d]/g, ""))} />
        </div>
        <div>
          <label className={label}>報名截止（台北時間）</label>
          <input type="datetime-local" className={field} value={v.signupDeadline} onChange={(e) => set("signupDeadline", e.target.value)} />
        </div>
        <div>
          <label className={label}>狀態</label>
          <select className={field} value={v.status} onChange={(e) => set("status", e.target.value as CohortStatus)} disabled={statusOptions.length === 1}>
            {statusOptions.map((s) => <option key={s} value={s}>{COHORT_STATUS_LABEL[s]}</option>)}
          </select>
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <span className={label + " mb-0"}>上課場次（台北時間，多日課程請逐日新增；草稿可先留空）</span>
          <button type="button" onClick={() => set("sessions", [...v.sessions, { startsAt: "", endsAt: "" }])}
            className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline">
            <Plus className="w-3.5 h-3.5" /> 新增場次
          </button>
        </div>
        <div className="space-y-2">
          {v.sessions.map((s, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2 rounded-xl border border-border/70 bg-muted/30 p-2">
              <span className="w-12 text-xs font-bold text-muted-foreground">第 {i + 1} 天</span>
              <input type="datetime-local" aria-label={`第 ${i + 1} 場開始`} className={field + " flex-1 min-w-[180px]"} value={s.startsAt} onChange={(e) => setSession(i, "startsAt", e.target.value)} />
              <span className="text-xs text-muted-foreground">至</span>
              <input type="datetime-local" aria-label={`第 ${i + 1} 場結束`} className={field + " flex-1 min-w-[180px]"} value={s.endsAt} onChange={(e) => setSession(i, "endsAt", e.target.value)} />
              <button type="button" aria-label="移除場次" disabled={v.sessions.length === 1}
                onClick={() => set("sessions", v.sessions.filter((_, j) => j !== i))}
                className="p-2 rounded-lg text-muted-foreground hover:text-red-600 disabled:opacity-30">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div>
        <label className={label}>備註（學員可見）</label>
        <textarea className={field + " min-h-[70px]"} value={v.notes} onChange={(e) => set("notes", e.target.value)} placeholder="攜帶筆電、停車資訊..." />
      </div>

      {hasBookings && (
        <p className="rounded-xl border border-border bg-muted/40 p-3 text-xs text-muted-foreground">此梯次已有報名紀錄：課程、日期、地點、新生與舊生價格及截止時間不可變更（可調整名額與備註）。如需變更請建立新梯次。</p>
      )}
      {touched && errors.length > 0 && (
        <ul className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 space-y-1">
          {errors.map((e) => <li key={e} className="flex gap-1.5"><AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />{e}</li>)}
        </ul>
      )}
      {serverError && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{serverError}</div>
      )}

      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={onCancel} className="px-4 py-2 rounded-xl border border-border text-sm font-medium hover:bg-muted">取消</button>
        <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary/90 disabled:opacity-60">
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} 儲存
        </button>
      </div>
    </form>
  );
}
