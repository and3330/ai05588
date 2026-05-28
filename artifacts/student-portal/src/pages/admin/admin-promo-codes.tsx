import React from "react";
import { Link } from "wouter";
import { useGetMe } from "@workspace/api-client-react";
import { ArrowLeft, Loader2, Plus, Pencil, Trash2, Tag, Copy, CheckCircle2, XCircle, Clock } from "lucide-react";
import { BeautifulButton } from "@/components/ui/beautiful-button";

interface PromoCode {
  id: number;
  code: string;
  partnerName: string | null;
  discountType: "fixed" | "percent";
  discountValue: number;
  active: boolean;
  maxUses: number | null;
  usedCount: number;
  startsAt: string | null;
  expiresAt: string | null;
  applicableAmount: number | null;
  applicablePlanCodes: string[] | null;
  note: string | null;
  createdAt: string;
  updatedAt: string;
}

interface PlanOption {
  code: string;
  title: string;
  price: number;
  productSlug?: string | null;
  productTitle?: string | null;
  isActive?: boolean;
}

const LEGACY_PLAN_OPTIONS: PlanOption[] = [
  { code: "seminar", title: "說明會限定方案（NT$ 6,888）", price: 6888, productTitle: "通用方案代碼" },
  { code: "direct", title: "直接購買（NT$ 7,980）", price: 7980, productTitle: "通用方案代碼" },
  { code: "ai-video", title: "AI 影音實戰（舊代碼，NT$ 5,980）", price: 5980, productTitle: "通用方案代碼" },
];

function toLocalInputValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromLocalInputValue(value: string): string | null {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("zh-TW", { timeZone: "Asia/Taipei", hour12: false });
}

function getStatus(c: PromoCode): { label: string; color: string; icon: React.ElementType } {
  const now = new Date();
  if (!c.active) return { label: "已停用", color: "bg-gray-100 text-gray-600", icon: XCircle };
  if (c.startsAt && new Date(c.startsAt) > now) return { label: "尚未開始", color: "bg-blue-100 text-blue-700", icon: Clock };
  if (c.expiresAt && new Date(c.expiresAt) <= now) return { label: "已過期", color: "bg-orange-100 text-orange-700", icon: XCircle };
  if (c.maxUses != null && c.usedCount >= c.maxUses) return { label: "已用完", color: "bg-orange-100 text-orange-700", icon: XCircle };
  return { label: "使用中", color: "bg-green-100 text-green-700", icon: CheckCircle2 };
}

export default function AdminPromoCodes() {
  const { data: user } = useGetMe();
  const [codes, setCodes] = React.useState<PromoCode[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [showForm, setShowForm] = React.useState(false);
  const [editingId, setEditingId] = React.useState<number | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [copiedCode, setCopiedCode] = React.useState<string | null>(null);

  const [formCode, setFormCode] = React.useState("");
  const [formPartnerName, setFormPartnerName] = React.useState("");
  const [formDiscountType, setFormDiscountType] = React.useState<"fixed" | "percent">("fixed");
  const [formDiscountValue, setFormDiscountValue] = React.useState<number>(500);
  const [formActive, setFormActive] = React.useState(true);
  const [formMaxUses, setFormMaxUses] = React.useState<string>("");
  const [formStartsAt, setFormStartsAt] = React.useState<string>("");
  const [formExpiresAt, setFormExpiresAt] = React.useState<string>("");
  const [formApplicableAmount, setFormApplicableAmount] = React.useState<string>("");
  const [formApplicablePlanCodes, setFormApplicablePlanCodes] = React.useState<string[]>([]);
  const [formNote, setFormNote] = React.useState("");
  const [planOptions, setPlanOptions] = React.useState<PlanOption[]>([]);

  const fetchData = async () => {
    try {
      const res = await fetch("/api/admin/promo-codes", { credentials: "include" });
      if (!res.ok) throw new Error("讀取失敗");
      const data = await res.json();
      setCodes(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => { fetchData(); }, []);

  React.useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/admin/products/plans-list", { credentials: "include" });
        if (!res.ok) return;
        const data: PlanOption[] = await res.json();
        setPlanOptions([...LEGACY_PLAN_OPTIONS, ...data.filter((p) => p.isActive !== false)]);
      } catch (e) {
        console.error(e);
        setPlanOptions(LEGACY_PLAN_OPTIONS);
      }
    })();
  }, []);

  const planLabel = React.useCallback((code: string) => {
    const found = planOptions.find((p) => p.code === code);
    if (!found) return code;
    return `${found.productTitle ? `${found.productTitle}・` : ""}${found.title}`;
  }, [planOptions]);

  const togglePlanCode = (code: string) => {
    setFormApplicablePlanCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const groupedPlanOptions = React.useMemo(() => {
    const groups = new Map<string, PlanOption[]>();
    for (const opt of planOptions) {
      const key = opt.productTitle ?? "其他";
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(opt);
    }
    return Array.from(groups.entries());
  }, [planOptions]);

  const resetForm = () => {
    setShowForm(false);
    setEditingId(null);
    setFormCode("");
    setFormPartnerName("");
    setFormDiscountType("fixed");
    setFormDiscountValue(500);
    setFormActive(true);
    setFormMaxUses("");
    setFormStartsAt("");
    setFormExpiresAt("");
    setFormApplicableAmount("");
    setFormApplicablePlanCodes([]);
    setFormNote("");
  };

  const startEdit = (c: PromoCode) => {
    setEditingId(c.id);
    setFormCode(c.code);
    setFormPartnerName(c.partnerName ?? "");
    setFormDiscountType(c.discountType);
    setFormDiscountValue(c.discountValue);
    setFormActive(c.active);
    setFormMaxUses(c.maxUses != null ? String(c.maxUses) : "");
    setFormStartsAt(toLocalInputValue(c.startsAt));
    setFormExpiresAt(toLocalInputValue(c.expiresAt));
    setFormApplicableAmount(c.applicableAmount != null ? String(c.applicableAmount) : "");
    setFormApplicablePlanCodes(Array.isArray(c.applicablePlanCodes) ? c.applicablePlanCodes : []);
    setFormNote(c.note ?? "");
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        code: formCode.toUpperCase().trim(),
        partnerName: formPartnerName.trim() || null,
        discountType: formDiscountType,
        discountValue: formDiscountValue,
        active: formActive,
        maxUses: formMaxUses === "" ? null : Number(formMaxUses),
        startsAt: fromLocalInputValue(formStartsAt),
        expiresAt: fromLocalInputValue(formExpiresAt),
        applicableAmount: formApplicableAmount === "" ? null : Number(formApplicableAmount),
        applicablePlanCodes: formApplicablePlanCodes.length === 0 ? null : formApplicablePlanCodes,
        note: formNote.trim() || null,
      };

      const url = editingId ? `/api/admin/promo-codes/${editingId}` : "/api/admin/promo-codes";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingId ? { ...payload, code: undefined } : payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.message || "儲存失敗");
        return;
      }
      await fetchData();
      resetForm();
    } catch (err) {
      console.error(err);
      alert("儲存失敗，請稍後再試");
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (c: PromoCode) => {
    try {
      const res = await fetch(`/api/admin/promo-codes/${c.id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !c.active }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.message || "更新失敗");
        return;
      }
      fetchData();
    } catch (e) {
      console.error(e);
    }
  };

  const handleDelete = async (c: PromoCode) => {
    if (!confirm(`確定要刪除優惠碼「${c.code}」嗎？`)) return;
    try {
      const res = await fetch(`/api/admin/promo-codes/${c.id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.message || "刪除失敗");
        return;
      }
      fetchData();
    } catch (e) {
      console.error(e);
    }
  };

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 1500);
    } catch (e) {
      console.error(e);
    }
  };

  if (!user || user.role !== "admin") {
    return (
      <div className="p-8">
        <p className="text-muted-foreground">沒有權限存取此頁面。</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <Link href="/dashboard">
            <button className="p-2 hover:bg-muted rounded-lg">
              <ArrowLeft className="w-5 h-5" />
            </button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2"><Tag className="w-6 h-6 text-primary" /> 優惠碼管理</h1>
            <p className="text-sm text-muted-foreground mt-1">建立限時優惠碼，可設定折扣、有效期間、使用次數上限</p>
          </div>
        </div>
        <BeautifulButton onClick={() => { resetForm(); setShowForm(true); }}>
          <Plus className="w-4 h-4 mr-1" /> 新增優惠碼
        </BeautifulButton>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white border border-border rounded-2xl p-6 shadow-sm space-y-4">
          <h2 className="text-lg font-bold">{editingId ? "編輯優惠碼" : "新增優惠碼"}</h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">優惠碼 *</label>
              <input
                type="text"
                value={formCode}
                onChange={(e) => setFormCode(e.target.value.toUpperCase())}
                placeholder="例如：SUMMER2026"
                disabled={!!editingId}
                required
                className="w-full px-3 py-2 border border-border rounded-lg uppercase font-mono disabled:bg-muted/50"
              />
              {editingId && <p className="text-xs text-muted-foreground mt-1">優惠碼建立後無法修改名稱</p>}
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">備註名稱（選填）</label>
              <input
                type="text"
                value={formPartnerName}
                onChange={(e) => setFormPartnerName(e.target.value)}
                placeholder="例如：母親節限時優惠"
                className="w-full px-3 py-2 border border-border rounded-lg"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">折扣類型 *</label>
              <select
                value={formDiscountType}
                onChange={(e) => setFormDiscountType(e.target.value as "fixed" | "percent")}
                className="w-full px-3 py-2 border border-border rounded-lg"
              >
                <option value="fixed">固定金額（NT$）</option>
                <option value="percent">百分比（%）</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                折扣數值 * {formDiscountType === "fixed" ? "（NT$ 元）" : "（%，1-100）"}
              </label>
              <input
                type="number"
                min={1}
                max={formDiscountType === "percent" ? 100 : undefined}
                value={formDiscountValue}
                onChange={(e) => setFormDiscountValue(Number(e.target.value))}
                required
                className="w-full px-3 py-2 border border-border rounded-lg"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">開始時間（選填）</label>
              <input
                type="datetime-local"
                value={formStartsAt}
                onChange={(e) => setFormStartsAt(e.target.value)}
                className="w-full px-3 py-2 border border-border rounded-lg"
              />
              <p className="text-xs text-muted-foreground mt-1">留空＝立刻生效</p>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">結束時間（選填）</label>
              <input
                type="datetime-local"
                value={formExpiresAt}
                onChange={(e) => setFormExpiresAt(e.target.value)}
                className="w-full px-3 py-2 border border-border rounded-lg"
              />
              <p className="text-xs text-muted-foreground mt-1">留空＝永久有效</p>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">使用次數上限（選填）</label>
              <input
                type="number"
                min={1}
                value={formMaxUses}
                onChange={(e) => setFormMaxUses(e.target.value)}
                placeholder="留空＝不限"
                className="w-full px-3 py-2 border border-border rounded-lg"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">限定原價（選填，NT$）</label>
              <input
                type="number"
                min={1}
                value={formApplicableAmount}
                onChange={(e) => setFormApplicableAmount(e.target.value)}
                placeholder="留空＝適用任何金額"
                className="w-full px-3 py-2 border border-border rounded-lg"
              />
              <p className="text-xs text-muted-foreground mt-1">只有原價等於這個數字才能用，例如 6888</p>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">指定適用方案（選填）</label>
            <p className="text-xs text-muted-foreground mb-2">勾選後，此優惠碼只能用於選中的方案。不勾＝適用所有方案。</p>
            <div className="border border-border rounded-lg p-3 max-h-72 overflow-y-auto space-y-3 bg-muted/10">
              {groupedPlanOptions.length === 0 ? (
                <p className="text-xs text-muted-foreground">載入方案中…</p>
              ) : (
                groupedPlanOptions.map(([groupName, opts]) => (
                  <div key={groupName}>
                    <div className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1">{groupName}</div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-1">
                      {opts.map((opt) => (
                        <label key={opt.code} className="flex items-start gap-2 px-2 py-1.5 rounded hover:bg-muted/50 cursor-pointer text-sm">
                          <input
                            type="checkbox"
                            checked={formApplicablePlanCodes.includes(opt.code)}
                            onChange={() => togglePlanCode(opt.code)}
                            className="mt-0.5"
                          />
                          <span className="flex-1">
                            <span className="font-medium">{opt.title}</span>
                            <span className="text-xs text-muted-foreground ml-1 font-mono">({opt.code})</span>
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
            {formApplicablePlanCodes.length > 0 && (
              <p className="text-xs text-primary mt-1">已選 {formApplicablePlanCodes.length} 個方案</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">內部備註（選填）</label>
            <textarea
              value={formNote}
              onChange={(e) => setFormNote(e.target.value)}
              rows={2}
              className="w-full px-3 py-2 border border-border rounded-lg"
              placeholder="只給管理員看，例如：給粉專廣告用的碼"
            />
          </div>

          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={formActive} onChange={(e) => setFormActive(e.target.checked)} />
            <span className="text-sm font-medium">啟用此優惠碼</span>
          </label>

          <div className="flex gap-2 pt-2">
            <BeautifulButton type="submit" disabled={saving}>
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : (editingId ? "儲存變更" : "建立優惠碼")}
            </BeautifulButton>
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2 border border-border rounded-lg hover:bg-muted"
            >
              取消
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-border rounded-2xl shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 flex items-center justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        ) : codes.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground">
            <Tag className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p>還沒有任何優惠碼，點右上角「新增優惠碼」開始建立。</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">優惠碼 / 備註</th>
                  <th className="px-4 py-3">折扣</th>
                  <th className="px-4 py-3">狀態</th>
                  <th className="px-4 py-3">使用 / 上限</th>
                  <th className="px-4 py-3">開始</th>
                  <th className="px-4 py-3">結束</th>
                  <th className="px-4 py-3 text-right">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {codes.map((c) => {
                  const status = getStatus(c);
                  const StatusIcon = status.icon;
                  return (
                    <tr key={c.id} className="hover:bg-muted/20">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-foreground">{c.code}</span>
                          <button
                            onClick={() => copyCode(c.code)}
                            className="text-muted-foreground hover:text-primary"
                            title="複製"
                          >
                            {copiedCode === c.code ? <CheckCircle2 className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                          </button>
                        </div>
                        {c.partnerName && <div className="text-xs text-muted-foreground mt-0.5">{c.partnerName}</div>}
                        {c.applicableAmount != null && (
                          <div className="text-xs text-orange-600 mt-0.5">限原價 NT$ {c.applicableAmount.toLocaleString()}</div>
                        )}
                        {Array.isArray(c.applicablePlanCodes) && c.applicablePlanCodes.length > 0 && (
                          <div className="text-xs text-purple-700 mt-0.5">
                            限方案：{c.applicablePlanCodes.map(planLabel).join("、")}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 font-medium">
                        {c.discountType === "percent" ? `${c.discountValue}%` : `NT$ ${c.discountValue.toLocaleString()}`}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${status.color}`}>
                          <StatusIcon className="w-3 h-3" />
                          {status.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {c.usedCount} / {c.maxUses ?? "∞"}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{formatDateTime(c.startsAt)}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{formatDateTime(c.expiresAt)}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => toggleActive(c)}
                            className="px-2 py-1 text-xs rounded hover:bg-muted"
                            title={c.active ? "停用" : "啟用"}
                          >
                            {c.active ? "停用" : "啟用"}
                          </button>
                          <button
                            onClick={() => startEdit(c)}
                            className="p-1.5 text-muted-foreground hover:text-primary hover:bg-muted rounded"
                            title="編輯"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(c)}
                            className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-muted rounded"
                            title="刪除"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-sm text-blue-900">
        <p className="font-bold mb-1">使用方式</p>
        <p>學員在結帳頁面的「優惠碼」欄位輸入您建立的代碼，系統會自動套用折扣。停用、過期、或用完次數時，學員輸入會顯示「無效」。</p>
      </div>
    </div>
  );
}
