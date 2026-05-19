import React from "react";
import { ArrowLeft, Loader2, Plus, Save, X, AlertTriangle, Eye, EyeOff, Trash2, Flame } from "lucide-react";
import { Link } from "wouter";

interface Plan {
  id: number;
  campaignId: number;
  code: string;
  title: string;
  description: string | null;
  price: number;
  originalPrice: number | null;
  badge: string | null;
  features: string[];
  grantsCourseCodes?: string[] | null;
  sortOrder: number;
  isActive: boolean;
  paidCount: number;
}

interface Campaign {
  id: number;
  slug: string;
  title: string;
  subtitle: string | null;
  targetCount: number;
  baseCount: number;
  deadline: string;
  originalPrice: number;
  currency: string;
  isActive: boolean;
  plans: Plan[];
  realCount: number;
  currentCount: number;
}

function toLocalInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function CampaignEditor({ campaign, onSaved }: { campaign: Campaign; onSaved: () => void }) {
  const hasPaidOrders = campaign.realCount > 0;
  const [title, setTitle] = React.useState(campaign.title);
  const [subtitle, setSubtitle] = React.useState(campaign.subtitle || "");
  const [targetCount, setTargetCount] = React.useState(campaign.targetCount);
  const [baseCount, setBaseCount] = React.useState(campaign.baseCount);
  const [originalPrice, setOriginalPrice] = React.useState(campaign.originalPrice);
  const [deadline, setDeadline] = React.useState(toLocalInput(campaign.deadline));
  const [isActive, setIsActive] = React.useState(campaign.isActive);
  const [saving, setSaving] = React.useState(false);
  const [msg, setMsg] = React.useState<string | null>(null);

  async function save() {
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/admin/crowdfunding/campaigns/${campaign.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          title,
          subtitle: subtitle || null,
          targetCount: Number(targetCount),
          baseCount: Number(baseCount),
          originalPrice: Number(originalPrice),
          deadline: new Date(deadline).toISOString(),
          isActive,
        }),
      });
      if (res.ok) {
        setMsg("已儲存");
        onSaved();
        setTimeout(() => setMsg(null), 2000);
      } else {
        const d = await res.json().catch(() => ({}));
        setMsg(d.message || "儲存失敗");
      }
    } catch {
      setMsg("網路錯誤");
    }
    setSaving(false);
  }

  return (
    <div className="bg-white rounded-2xl border border-border p-6 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-xs text-muted-foreground font-mono">{campaign.slug}</div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Flame className="w-5 h-5 text-orange-500" />
            活動基本資料
          </h2>
        </div>
        <div className="text-right">
          <div className="text-xs text-muted-foreground">目前進度</div>
          <div className="text-2xl font-black text-primary">
            {campaign.currentCount} / {campaign.targetCount}
          </div>
          <div className="text-[11px] text-muted-foreground">
            實際付款 {campaign.realCount} + 起始 {campaign.baseCount}
          </div>
        </div>
      </div>

      {hasPaidOrders && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-800 flex gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            此活動已有 <b>{campaign.realCount}</b> 筆已付款訂單。每筆訂單已保存當時的方案代碼、商品名稱與金額快照，所以你修改活動或方案資料不會影響歷史訂單；但若調整「起始人數」或「目標人數」，前台進度條會立刻反映。
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label className="block text-sm font-medium mb-1">活動標題</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-border text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">副標題</label>
          <input
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-border text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">目標人數</label>
          <input
            type="number"
            value={targetCount}
            onChange={(e) => setTargetCount(Number(e.target.value))}
            className="w-full px-3 py-2 rounded-xl border border-border text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">起始人數（前台計入）</label>
          <input
            type="number"
            value={baseCount}
            onChange={(e) => setBaseCount(Number(e.target.value))}
            className="w-full px-3 py-2 rounded-xl border border-border text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">原價 (NT$)</label>
          <input
            type="number"
            value={originalPrice}
            onChange={(e) => setOriginalPrice(Number(e.target.value))}
            className="w-full px-3 py-2 rounded-xl border border-border text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">截止日期</label>
          <input
            type="datetime-local"
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-border text-sm"
          />
        </div>
      </div>

      <label className="flex items-center gap-2 cursor-pointer">
        <input
          type="checkbox"
          checked={isActive}
          onChange={(e) => setIsActive(e.target.checked)}
          className="w-4 h-4"
        />
        <span className="text-sm">啟用此活動（取消勾選則前台 API 找不到此活動）</span>
      </label>

      <div className="flex items-center gap-3 pt-2">
        <button
          onClick={save}
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary/90 disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          儲存活動設定
        </button>
        {msg && <span className="text-sm text-muted-foreground">{msg}</span>}
      </div>
    </div>
  );
}

function PlanModal({
  campaign,
  plan,
  onClose,
  onSaved,
}: {
  campaign: Campaign;
  plan: Plan | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isNew = !plan;
  const [code, setCode] = React.useState(plan?.code || "");
  const [title, setTitle] = React.useState(plan?.title || "");
  const [description, setDescription] = React.useState(plan?.description || "");
  const [price, setPrice] = React.useState(plan?.price ?? 0);
  const [originalPrice, setOriginalPrice] = React.useState<number | "">(
    plan?.originalPrice ?? "",
  );
  const [badge, setBadge] = React.useState(plan?.badge || "");
  const [features, setFeatures] = React.useState((plan?.features || []).join("\n"));
  const [grantsCourseCodes, setGrantsCourseCodes] = React.useState<string[]>(
    Array.isArray(plan?.grantsCourseCodes) ? (plan!.grantsCourseCodes as string[]) : [],
  );
  const [availableCourses, setAvailableCourses] = React.useState<{ id: number; slug: string; title: string }[]>([]);
  React.useEffect(() => {
    fetch("/api/admin/courses", { credentials: "include" })
      .then((r) => r.json())
      .then(setAvailableCourses)
      .catch(() => {});
  }, []);
  const [sortOrder, setSortOrder] = React.useState(plan?.sortOrder ?? 0);
  const [isActive, setIsActive] = React.useState(plan?.isActive ?? true);
  const [saving, setSaving] = React.useState(false);
  const [err, setErr] = React.useState<string | null>(null);

  const hasOrders = !isNew && (plan?.paidCount || 0) > 0;

  async function save() {
    setSaving(true);
    setErr(null);
    try {
      const featuresArr = features
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
      const body: Record<string, any> = {
        title,
        description: description || null,
        price: Number(price),
        originalPrice: originalPrice === "" ? null : Number(originalPrice),
        badge: badge || null,
        features: featuresArr,
        grantsCourseCodes,
        sortOrder: Number(sortOrder),
        isActive,
      };
      let res: Response;
      if (isNew) {
        body.code = code;
        res = await fetch(`/api/admin/crowdfunding/campaigns/${campaign.id}/plans`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify(body),
        });
      } else {
        res = await fetch(`/api/admin/crowdfunding/plans/${plan!.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify(body),
        });
      }
      if (res.ok) {
        onSaved();
        onClose();
      } else {
        const d = await res.json().catch(() => ({}));
        setErr(d.message || "儲存失敗");
      }
    } catch {
      setErr("網路錯誤");
    }
    setSaving(false);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold">{isNew ? "新增方案" : `編輯方案：${plan!.title}`}</h3>
          <button onClick={onClose} className="p-1 hover:bg-muted rounded">
            <X className="w-5 h-5" />
          </button>
        </div>

        {hasOrders && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-800 flex gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              此方案已有 <b>{plan!.paidCount}</b> 筆已付款訂單。修改標題/價格不會影響歷史訂單（訂單記錄了當時的快照），但下一個新進訂單將使用新內容。
            </div>
          </div>
        )}

        <div>
          <label className="block text-sm font-medium mb-1">
            方案代碼 (code) <span className="text-xs text-muted-foreground font-normal">— 訂單關聯用，建立後不可修改</span>
          </label>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
            disabled={!isNew}
            placeholder="例如：ai-video-single"
            className="w-full px-3 py-2 rounded-xl border border-border text-sm font-mono disabled:bg-muted/50 disabled:text-muted-foreground"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <label className="block text-sm font-medium mb-1">標題</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-border text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">價格 (NT$)</label>
            <input
              type="number"
              value={price}
              onChange={(e) => setPrice(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-border text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">
              原價 (NT$) <span className="text-xs text-muted-foreground font-normal">— 空白則套用活動原價</span>
            </label>
            <input
              type="number"
              value={originalPrice}
              onChange={(e) => setOriginalPrice(e.target.value === "" ? "" : Number(e.target.value))}
              placeholder="例如：29900"
              className="w-full px-3 py-2 rounded-xl border border-border text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">徽章</label>
            <input
              value={badge}
              onChange={(e) => setBadge(e.target.value)}
              placeholder="例如：最熱門"
              className="w-full px-3 py-2 rounded-xl border border-border text-sm"
            />
          </div>
          <div className="col-span-2">
            <label className="block text-sm font-medium mb-1">說明</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              className="w-full px-3 py-2 rounded-xl border border-border text-sm"
            />
          </div>
          <div className="col-span-2">
            <label className="block text-sm font-medium mb-1">
              方案特色 <span className="text-xs text-muted-foreground font-normal">— 一行一條</span>
            </label>
            <textarea
              value={features}
              onChange={(e) => setFeatures(e.target.value)}
              rows={4}
              className="w-full px-3 py-2 rounded-xl border border-border text-sm font-mono"
            />
          </div>
          <div className="col-span-2">
            <label className="block text-sm font-medium mb-1">
              開通課程 <span className="text-xs text-muted-foreground font-normal">— 購買後自動開通的課程系列（可多選）</span>
            </label>
            <div className="space-y-1.5 border border-border rounded-xl px-3 py-2.5 bg-muted/20">
              {availableCourses.length === 0 ? (
                <p className="text-xs text-muted-foreground">尚無課程系列</p>
              ) : (
                availableCourses.map((c) => (
                  <label key={c.id} className="flex items-center gap-2 cursor-pointer text-sm">
                    <input
                      type="checkbox"
                      checked={grantsCourseCodes.includes(c.slug)}
                      onChange={(e) =>
                        setGrantsCourseCodes((prev) =>
                          e.target.checked ? [...prev, c.slug] : prev.filter((s) => s !== c.slug),
                        )
                      }
                      className="w-4 h-4"
                    />
                    <span>
                      {c.title}{" "}
                      <span className="text-xs text-muted-foreground font-mono">({c.slug})</span>
                    </span>
                  </label>
                ))
              )}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">排序</label>
            <input
              type="number"
              value={sortOrder}
              onChange={(e) => setSortOrder(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-border text-sm"
            />
          </div>
          <label className="flex items-center gap-2 cursor-pointer mt-7">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="w-4 h-4"
            />
            <span className="text-sm">啟用（前台顯示）</span>
          </label>
        </div>

        {err && <div className="text-sm text-red-600 bg-red-50 rounded-xl px-3 py-2">{err}</div>}

        <div className="flex gap-3 pt-2">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2.5 rounded-xl border border-border text-sm font-medium hover:bg-muted/50"
          >
            取消
          </button>
          <button
            onClick={save}
            disabled={saving || !title || (isNew && !code)}
            className="flex-1 px-4 py-2.5 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary/90 disabled:opacity-50 inline-flex items-center justify-center gap-2"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            儲存
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AdminCrowdfunding() {
  const [campaigns, setCampaigns] = React.useState<Campaign[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [editingPlan, setEditingPlan] = React.useState<{ campaign: Campaign; plan: Plan | null } | null>(null);
  const [err, setErr] = React.useState<string | null>(null);

  async function load() {
    setLoading(true);
    setErr(null);
    try {
      const res = await fetch("/api/admin/crowdfunding", { credentials: "include" });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setErr(d.message || "讀取失敗");
        setCampaigns([]);
      } else {
        const data = await res.json();
        setCampaigns(data);
      }
    } catch {
      setErr("網路錯誤");
    }
    setLoading(false);
  }

  React.useEffect(() => {
    load();
  }, []);

  async function togglePlan(plan: Plan) {
    await fetch(`/api/admin/crowdfunding/plans/${plan.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ isActive: !plan.isActive }),
    });
    load();
  }

  async function deletePlan(plan: Plan) {
    const msg = plan.paidCount > 0
      ? `此方案已有 ${plan.paidCount} 筆訂單，將改為「停用」（保留歷史訂單）。確定？`
      : `確定刪除方案 ${plan.title} (${plan.code})？`;
    if (!window.confirm(msg)) return;
    await fetch(`/api/admin/crowdfunding/plans/${plan.id}`, {
      method: "DELETE",
      credentials: "include",
    });
    load();
  }

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/dashboard">
          <a className="p-2 hover:bg-muted rounded-lg">
            <ArrowLeft className="w-5 h-5" />
          </a>
        </Link>
        <div>
          <h1 className="text-2xl font-black">募資活動管理</h1>
          <p className="text-sm text-muted-foreground">編輯活動目標、價格、方案與倒數。歷史訂單透過方案代碼鎖定，不受編輯影響。</p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : err ? (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 text-sm">{err}</div>
      ) : campaigns.length === 0 ? (
        <div className="bg-white rounded-2xl border border-border p-8 text-center text-muted-foreground">
          目前沒有募資活動。
        </div>
      ) : (
        campaigns.map((c) => (
          <div key={c.id} className="space-y-4">
            <CampaignEditor campaign={c} onSaved={load} />

            <div className="bg-white rounded-2xl border border-border p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold">募資方案（{c.plans.length}）</h3>
                <button
                  onClick={() => setEditingPlan({ campaign: c, plan: null })}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-primary text-white text-sm font-medium hover:bg-primary/90"
                >
                  <Plus className="w-4 h-4" />
                  新增方案
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-xs text-muted-foreground border-b border-border">
                    <tr>
                      <th className="text-left px-2 py-2 font-medium">代碼</th>
                      <th className="text-left px-2 py-2 font-medium">標題</th>
                      <th className="text-right px-2 py-2 font-medium">價格</th>
                      <th className="text-right px-2 py-2 font-medium">已售</th>
                      <th className="text-center px-2 py-2 font-medium">排序</th>
                      <th className="text-center px-2 py-2 font-medium">狀態</th>
                      <th className="text-right px-2 py-2 font-medium">動作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {c.plans.map((p) => (
                      <tr key={p.id} className="border-b border-border/50 hover:bg-muted/20">
                        <td className="px-2 py-3 font-mono text-xs text-primary">{p.code}</td>
                        <td className="px-2 py-3">
                          <div className="font-medium">{p.title}</div>
                          {p.badge && <span className="text-[10px] text-red-500 font-bold">{p.badge}</span>}
                        </td>
                        <td className="px-2 py-3 text-right font-bold">NT$ {p.price.toLocaleString()}</td>
                        <td className="px-2 py-3 text-right">
                          <span className={p.paidCount > 0 ? "font-bold text-primary" : "text-muted-foreground"}>
                            {p.paidCount}
                          </span>
                        </td>
                        <td className="px-2 py-3 text-center text-muted-foreground">{p.sortOrder}</td>
                        <td className="px-2 py-3 text-center">
                          {p.isActive ? (
                            <span className="text-xs px-2 py-0.5 rounded bg-green-100 text-green-700">啟用</span>
                          ) : (
                            <span className="text-xs px-2 py-0.5 rounded bg-gray-100 text-gray-600">停用</span>
                          )}
                        </td>
                        <td className="px-2 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => setEditingPlan({ campaign: c, plan: p })}
                              className="px-2 py-1 text-xs rounded hover:bg-muted"
                              title="編輯"
                            >
                              編輯
                            </button>
                            <button
                              onClick={() => togglePlan(p)}
                              className="p-1.5 rounded hover:bg-muted"
                              title={p.isActive ? "停用" : "啟用"}
                            >
                              {p.isActive ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                            <button
                              onClick={() => deletePlan(p)}
                              className="p-1.5 rounded hover:bg-red-50 text-red-600"
                              title="刪除"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ))
      )}

      {editingPlan && (
        <PlanModal
          campaign={editingPlan.campaign}
          plan={editingPlan.plan}
          onClose={() => setEditingPlan(null)}
          onSaved={load}
        />
      )}
    </div>
  );
}
