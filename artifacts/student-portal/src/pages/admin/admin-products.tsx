import React, { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";

function Badge({ children, variant, className = "" }: { children: React.ReactNode; variant?: "outline" | "secondary" | "destructive"; className?: string }) {
  const base = "inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border";
  const cls = variant === "destructive" ? "bg-red-100 text-red-700 border-red-200"
    : variant === "secondary" ? "bg-slate-100 text-slate-700 border-slate-200"
    : variant === "outline" ? "bg-transparent text-foreground border-border"
    : "bg-slate-100 text-slate-700 border-slate-200";
  return <span className={`${base} ${cls} ${className}`}>{children}</span>;
}


type Plan = {
  id: number;
  productId: number;
  code: string;
  title: string;
  description: string | null;
  price: number;
  originalPrice: number | null;
  badge: string | null;
  features: string[];
  grantsCourseCodes: string[];
  welcomeEmailTemplateCode: string | null;
  sortOrder: number;
  isActive: boolean;
  paidCount: number;
  courseAccessLevels?: CourseAccessLevelMapping[];
};

type TmplOption = { code: string; name: string; isActive: boolean };

type CourseOption = { id: number; slug: string; title: string };
type CourseAccessLevelMapping = { courseId: number; accessLevelId: number };
type CourseAccessLevelOption = {
  id: number;
  courseId: number;
  code: string;
  title: string;
  isActive: boolean;
  archivedAt: string | null;
};

type Product = {
  id: number;
  slug: string;
  title: string;
  subtitle: string | null;
  brandColor: string | null;
  targetCount: number;
  baseCount: number;
  deadline: string;
  originalPrice: number;
  currency: string;
  isActive: boolean;
  plans: Plan[];
  realCount: number;
  currentCount: number;
};

export default function AdminProducts() {
  const { toast } = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [templates, setTemplates] = useState<TmplOption[]>([]);

  const [productDialog, setProductDialog] = useState<{ open: boolean; mode: "create" | "edit"; data: Partial<Product> & { id?: number } }>({
    open: false, mode: "create", data: {},
  });

  const [planDialog, setPlanDialog] = useState<{ open: boolean; mode: "create" | "edit"; productId: number; data: Partial<Plan> & { id?: number; featuresText?: string; grantsText?: string; accessLevelsTouched?: boolean } }>({
    open: false, mode: "create", productId: 0, data: {},
  });
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [accessLevelOptions, setAccessLevelOptions] = useState<Record<number, CourseAccessLevelOption[]>>({});
  const [accessLevelsLoading, setAccessLevelsLoading] = useState(false);
  const [accessLevelsError, setAccessLevelsError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      const r = await fetch("/api/admin/products", { credentials: "include" });
      if (!r.ok) throw new Error("讀取失敗");
      setProducts(await r.json());
    } catch (e) {
      toast({ title: "錯誤", description: String(e), variant: "destructive" });
    } finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  useEffect(() => {
    fetch("/api/admin/email-templates", { credentials: "include" })
      .then((r) => r.ok ? r.json() : { templates: [] })
      .then((d) => setTemplates((d.templates || []).map((t: any) => ({ code: t.code, name: t.name, isActive: t.isActive }))))
      .catch(() => setTemplates([]));
  }, []);

  useEffect(() => {
    fetch("/api/admin/courses", { credentials: "include" })
      .then(async (r) => {
        const data = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(data.message || "讀取課程失敗");
        setCourses(Array.isArray(data) ? data.map((course) => ({ id: course.id, slug: course.slug, title: course.title })) : []);
      })
      .catch(() => setCourses([]));
  }, []);

  const selectedGrantCodes = (planDialog.data.grantsText || "")
    .split(",")
    .map((code) => code.trim())
    .filter(Boolean);
  const selectedGrantKey = selectedGrantCodes.join(",");

  useEffect(() => {
    if (!planDialog.open) return;
    const mappedCourses = selectedGrantCodes
      .map((slug) => courses.find((course) => course.slug === slug))
      .filter((course): course is CourseOption => !!course);
    if (mappedCourses.length === 0) {
      setAccessLevelOptions({});
      setAccessLevelsError(null);
      return;
    }

    let cancelled = false;
    setAccessLevelsLoading(true);
    setAccessLevelsError(null);
    Promise.all(mappedCourses.map(async (course) => {
      const response = await fetch(`/api/admin/courses/${course.id}/access-levels`, { credentials: "include" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || `讀取「${course.title}」權限等級失敗`);
      return [course.id, Array.isArray(data) ? data : []] as const;
    }))
      .then((entries) => {
        if (!cancelled) setAccessLevelOptions(Object.fromEntries(entries));
      })
      .catch((e) => {
        if (!cancelled) {
          setAccessLevelOptions({});
          setAccessLevelsError(e instanceof Error ? e.message : "讀取課程權限等級失敗");
        }
      })
      .finally(() => {
        if (!cancelled) setAccessLevelsLoading(false);
      });
    return () => { cancelled = true; };
  }, [planDialog.open, selectedGrantKey, courses]);

  function openCreateProduct() {
    setProductDialog({ open: true, mode: "create", data: { slug: "", title: "", subtitle: "", brandColor: "violet", targetCount: 100, baseCount: 0, deadline: new Date("2099-12-31").toISOString().slice(0, 10), originalPrice: 0, currency: "TWD", isActive: true } });
  }
  function openEditProduct(p: Product) {
    setProductDialog({ open: true, mode: "edit", data: { ...p, deadline: p.deadline.slice(0, 10) } });
  }

  async function saveProduct() {
    const d = productDialog.data;
    const body = {
      slug: d.slug, title: d.title, subtitle: d.subtitle ?? null, brandColor: d.brandColor ?? null,
      targetCount: Number(d.targetCount) || 0, baseCount: Number(d.baseCount) || 0,
      deadline: d.deadline ? new Date(d.deadline as string).toISOString() : undefined,
      originalPrice: Number(d.originalPrice) || 0, currency: d.currency || "TWD", isActive: !!d.isActive,
    };
    try {
      const r = productDialog.mode === "create"
        ? await fetch("/api/admin/products", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
        : await fetch(`/api/admin/products/${d.id}`, { method: "PUT", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!r.ok) throw new Error((await r.json()).message || "失敗");
      toast({ title: "已儲存" });
      setProductDialog({ open: false, mode: "create", data: {} });
      load();
    } catch (e: any) { toast({ title: "錯誤", description: e.message, variant: "destructive" }); }
  }

  function openCreatePlan(productId: number) {
    setPlanDialog({ open: true, mode: "create", productId, data: { code: "", title: "", price: 0, sortOrder: 100, isActive: true, featuresText: "", grantsText: "" } });
  }
  function openEditPlan(plan: Plan) {
    setPlanDialog({
      open: true, mode: "edit", productId: plan.productId,
      data: {
        ...plan,
        featuresText: (plan.features || []).join("\n"),
        grantsText: (plan.grantsCourseCodes || []).join(","),
        accessLevelsTouched: false,
      },
    });
  }

  async function savePlan() {
    const d = planDialog.data;
    const grantsCourseCodes = (d.grantsText || "").split(",").map((s) => s.trim()).filter(Boolean);
    const mappings = d.courseAccessLevels || [];
    const invalidMapping = mappings.some((mapping) => {
      const course = courses.find((item) => item.id === mapping.courseId);
      return !course || !grantsCourseCodes.includes(course.slug);
    });
    if (invalidMapping) {
      toast({ title: "無法儲存", description: "每個課程權限等級對應的課程，都必須保留在授課 course code 中。", variant: "destructive" });
      return;
    }
    if (mappings.length > 0) {
      const missingCourseAccessLevels = grantsCourseCodes.filter((slug) => {
        const course = courses.find((item) => item.slug === slug);
        return !course || !mappings.some((mapping) => mapping.courseId === course.id);
      });
      if (missingCourseAccessLevels.length > 0) {
        toast({
          title: "無法儲存",
          description: `已開始設定課程權限等級，必須為每個授課 course code 指定等級。尚未指定：${missingCourseAccessLevels.join(", ")}。如要沿用既有完整課程權限，請將所有課程等級都留白。`,
          variant: "destructive",
        });
        return;
      }
    }
    const body: Record<string, unknown> = {
      code: d.code, title: d.title, description: d.description ?? null,
      price: Number(d.price) || 0,
      originalPrice: d.originalPrice == null || d.originalPrice === ("" as any) ? null : Number(d.originalPrice),
      badge: d.badge ?? null,
      features: (d.featuresText || "").split("\n").map((s) => s.trim()).filter(Boolean),
      grantsCourseCodes,
      welcomeEmailTemplateCode: d.welcomeEmailTemplateCode || null,
      sortOrder: Number(d.sortOrder) || 0, isActive: !!d.isActive,
    };
    // Leave existing legacy plans untouched unless an admin explicitly chooses
    // or clears an access level. This avoids any automatic old-plan remapping.
    if (mappings.length > 0 || d.accessLevelsTouched) body.courseAccessLevels = mappings;
    try {
      const r = planDialog.mode === "create"
        ? await fetch(`/api/admin/products/${planDialog.productId}/plans`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
        : await fetch(`/api/admin/plans/${d.id}`, { method: "PUT", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!r.ok) throw new Error((await r.json()).message || "失敗");
      toast({ title: "已儲存" });
      setPlanDialog({ open: false, mode: "create", productId: 0, data: {} });
      load();
    } catch (e: any) { toast({ title: "錯誤", description: e.message, variant: "destructive" }); }
  }

  function setCourseAccessLevel(courseId: number, accessLevelId: number | null) {
    setPlanDialog((state) => {
      const existing = state.data.courseAccessLevels || [];
      const withoutCourse = existing.filter((mapping) => mapping.courseId !== courseId);
      const courseAccessLevels = accessLevelId == null
        ? withoutCourse
        : [...withoutCourse, { courseId, accessLevelId }];
      return {
        ...state,
        data: { ...state.data, courseAccessLevels, accessLevelsTouched: true },
      };
    });
  }

  async function deletePlan(plan: Plan) {
    if (!confirm(`確定要刪除方案「${plan.title}」(${plan.code})？\n如有付費紀錄將自動停用而非真實刪除。`)) return;
    try {
      const r = await fetch(`/api/admin/plans/${plan.id}`, { method: "DELETE", credentials: "include" });
      if (!r.ok) throw new Error((await r.json()).message || "失敗");
      const j = await r.json();
      toast({ title: j.deactivated ? "已停用（有付費紀錄）" : "已刪除" });
      load();
    } catch (e: any) { toast({ title: "錯誤", description: e.message, variant: "destructive" }); }
  }

  function checkoutPath(productSlug: string, planCode: string) {
    return `/course/${encodeURIComponent(productSlug)}/checkout?plan=${encodeURIComponent(planCode)}`;
  }

  async function copyCheckoutLink(productSlug: string, planCode: string) {
    const path = checkoutPath(productSlug, planCode);
    // Deployments may expose a configured canonical public URL. In local/admin
    // environments where it is unavailable, copy the safe relative path rather
    // than inventing a domain that might point to the wrong site.
    const canonicalBase = import.meta.env.VITE_SITE_BASE_URL?.trim().replace(/\/+$/, "");
    const link = canonicalBase ? `${canonicalBase}${path}` : path;
    try {
      await navigator.clipboard.writeText(link);
      toast({ title: "已複製結帳連結", description: link });
    } catch {
      toast({ title: "無法複製結帳連結", description: "請手動複製下方顯示的路徑。", variant: "destructive" });
    }
  }

  return (
    <>
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">產品 / 方案管理</h1>
            <p className="text-sm text-muted-foreground mt-1">課程產品（vibecoding、ai-video 等）與其下方案的中央目錄。所有訂單的 plan_code 都會對應到這裡的方案。</p>
          </div>
          <Button onClick={openCreateProduct}>新增產品</Button>
        </div>

        {loading ? <div>讀取中…</div> : products.length === 0 ? <Card><CardContent className="p-6 text-muted-foreground">尚無產品，請先新增。</CardContent></Card> : products.map((p) => (
          <Card key={p.id}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <div className="space-y-1">
                <CardTitle className="text-lg flex items-center gap-2">
                  {p.title}
                  <Badge variant="outline">{p.slug}</Badge>
                  {!p.isActive && <Badge variant="destructive">停用</Badge>}
                </CardTitle>
                <div className="text-xs text-muted-foreground">{p.subtitle}</div>
                <div className="text-xs text-muted-foreground">目標 {p.targetCount} / 底數 {p.baseCount} / 實際完成 {p.realCount} / 顯示總數 {p.currentCount}．幣別 {p.currency}．截止 {p.deadline.slice(0, 10)}</div>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => openEditProduct(p)}>編輯產品</Button>
                <Button size="sm" onClick={() => openCreatePlan(p.id)}>＋ 新增方案</Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="border rounded">
                <table className="w-full text-sm">
                  <thead className="bg-muted">
                    <tr>
                      <th className="text-left p-2">排序</th>
                      <th className="text-left p-2">方案代碼</th>
                      <th className="text-left p-2">標題</th>
                      <th className="text-right p-2">售價</th>
                      <th className="text-right p-2">原價</th>
                      <th className="text-center p-2">啟用</th>
                      <th className="text-right p-2">已售</th>
                      <th className="text-left p-2">授課</th>
                      <th className="text-left p-2">課程權限</th>
                      <th className="text-right p-2">操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {p.plans.length === 0 && <tr><td colSpan={10} className="p-4 text-center text-muted-foreground">尚無方案</td></tr>}
                    {p.plans.map((pl) => (
                      <tr key={pl.id} className="border-t">
                        <td className="p-2">{pl.sortOrder}</td>
                        <td className="p-2 font-mono text-xs">{pl.code}</td>
                        <td className="p-2">{pl.title}{pl.badge && <Badge className="ml-2" variant="secondary">{pl.badge}</Badge>}</td>
                        <td className="p-2 text-right">{p.currency} {pl.price.toLocaleString()}</td>
                        <td className="p-2 text-right text-muted-foreground">{pl.originalPrice ? `${p.currency} ${pl.originalPrice.toLocaleString()}` : "—"}</td>
                        <td className="p-2 text-center">{pl.isActive ? "✓" : "—"}</td>
                        <td className="p-2 text-right">{pl.paidCount}</td>
                        <td className="p-2 text-xs">{(pl.grantsCourseCodes || []).join(", ")}</td>
                        <td className="p-2 text-xs">
                          {pl.courseAccessLevels?.length
                            ? `已設定 ${pl.courseAccessLevels.length} 門課程`
                            : "沿用既有權限"}
                        </td>
                        <td className="p-2 text-right space-x-2">
                          <Button variant="outline" size="sm" onClick={() => openEditPlan(pl)}>編輯</Button>
                          <Button variant="ghost" size="sm" onClick={() => deletePlan(pl)}>刪除</Button>
                          {p.isActive && pl.isActive && (
                            <Button variant="outline" size="sm" onClick={() => copyCheckoutLink(p.slug, pl.code)}>
                              複製結帳連結
                            </Button>
                          )}
                          {p.isActive && pl.isActive && (
                            <div className="mt-1 break-all text-left font-mono text-[10px] text-muted-foreground">
                              {import.meta.env.VITE_SITE_BASE_URL?.trim().replace(/\/+$/, "") || ""}{checkoutPath(p.slug, pl.code)}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Product dialog */}
      <Dialog open={productDialog.open} onOpenChange={(o) => !o && setProductDialog({ open: false, mode: "create", data: {} })}>
        <DialogContent className="max-w-xl">
          <DialogHeader><DialogTitle>{productDialog.mode === "create" ? "新增產品" : "編輯產品"}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>產品代碼 (slug)</Label><Input value={productDialog.data.slug || ""} disabled={productDialog.mode === "edit"} onChange={(e) => setProductDialog((s) => ({ ...s, data: { ...s.data, slug: e.target.value } }))} placeholder="vibecoding" /></div>
            <div><Label>標題</Label><Input value={productDialog.data.title || ""} onChange={(e) => setProductDialog((s) => ({ ...s, data: { ...s.data, title: e.target.value } }))} /></div>
            <div><Label>副標</Label><Input value={productDialog.data.subtitle || ""} onChange={(e) => setProductDialog((s) => ({ ...s, data: { ...s.data, subtitle: e.target.value } }))} /></div>
            <div className="grid grid-cols-3 gap-3">
              <div><Label>品牌色</Label><Input value={productDialog.data.brandColor || ""} onChange={(e) => setProductDialog((s) => ({ ...s, data: { ...s.data, brandColor: e.target.value } }))} placeholder="violet / orange" /></div>
              <div><Label>幣別</Label><Input value={productDialog.data.currency || "TWD"} onChange={(e) => setProductDialog((s) => ({ ...s, data: { ...s.data, currency: e.target.value } }))} /></div>
              <div><Label>原價</Label><Input type="number" value={productDialog.data.originalPrice ?? 0} onChange={(e) => setProductDialog((s) => ({ ...s, data: { ...s.data, originalPrice: Number(e.target.value) } }))} /></div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div><Label>目標數</Label><Input type="number" value={productDialog.data.targetCount ?? 100} onChange={(e) => setProductDialog((s) => ({ ...s, data: { ...s.data, targetCount: Number(e.target.value) } }))} /></div>
              <div><Label>底數</Label><Input type="number" value={productDialog.data.baseCount ?? 0} onChange={(e) => setProductDialog((s) => ({ ...s, data: { ...s.data, baseCount: Number(e.target.value) } }))} /></div>
              <div><Label>截止日</Label><Input type="date" value={(productDialog.data.deadline || "").slice(0, 10)} onChange={(e) => setProductDialog((s) => ({ ...s, data: { ...s.data, deadline: e.target.value } }))} /></div>
            </div>
            <div className="flex items-center gap-2"><input type="checkbox" checked={!!productDialog.data.isActive} onChange={(e) => { const v = e.target.checked; setProductDialog((s) => ({ ...s, data: { ...s.data, isActive: v } })) }} /><Label>啟用</Label></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setProductDialog({ open: false, mode: "create", data: {} })}>取消</Button>
            <Button onClick={saveProduct}>儲存</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Plan dialog */}
      <Dialog open={planDialog.open} onOpenChange={(o) => !o && setPlanDialog({ open: false, mode: "create", productId: 0, data: {} })}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{planDialog.mode === "create" ? "新增方案" : "編輯方案"}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>方案代碼</Label><Input value={planDialog.data.code || ""} disabled={planDialog.mode === "edit"} onChange={(e) => setPlanDialog((s) => ({ ...s, data: { ...s.data, code: e.target.value } }))} placeholder="vibecoding-vsl" /></div>
            <div><Label>標題</Label><Input value={planDialog.data.title || ""} onChange={(e) => setPlanDialog((s) => ({ ...s, data: { ...s.data, title: e.target.value } }))} /></div>
            <div><Label>描述</Label><Textarea value={planDialog.data.description || ""} onChange={(e) => setPlanDialog((s) => ({ ...s, data: { ...s.data, description: e.target.value } }))} /></div>
            <div className="grid grid-cols-3 gap-3">
              <div><Label>售價</Label><Input type="number" value={planDialog.data.price ?? 0} onChange={(e) => setPlanDialog((s) => ({ ...s, data: { ...s.data, price: Number(e.target.value) } }))} /></div>
              <div><Label>原價 (可空)</Label><Input type="number" value={planDialog.data.originalPrice ?? ""} onChange={(e) => setPlanDialog((s) => ({ ...s, data: { ...s.data, originalPrice: e.target.value === "" ? null : Number(e.target.value) } }))} /></div>
              <div><Label>排序</Label><Input type="number" value={planDialog.data.sortOrder ?? 0} onChange={(e) => setPlanDialog((s) => ({ ...s, data: { ...s.data, sortOrder: Number(e.target.value) } }))} /></div>
            </div>
            <div><Label>徽章 (badge)</Label><Input value={planDialog.data.badge || ""} onChange={(e) => setPlanDialog((s) => ({ ...s, data: { ...s.data, badge: e.target.value } }))} placeholder="最划算" /></div>
            <div><Label>特色（每行一項）</Label><Textarea rows={4} value={planDialog.data.featuresText || ""} onChange={(e) => setPlanDialog((s) => ({ ...s, data: { ...s.data, featuresText: e.target.value } }))} /></div>
            <div><Label>授課 course code（逗號分隔）</Label><Input value={planDialog.data.grantsText || ""} onChange={(e) => setPlanDialog((s) => ({ ...s, data: { ...s.data, grantsText: e.target.value } }))} placeholder="ai-video, vibecoding" /></div>
            <div className="rounded-lg border border-border bg-muted/20 p-3 space-y-2">
              <div>
                <Label>每課程權限等級（選填）</Label>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  僅影響此方案的未來購買。所有下拉選單都留白時，會沿用既有完整課程權限；一旦指定任一課程等級，就必須為每個授課 course code 都指定等級，不可部分設定。不會自動重新對應任何舊方案或變更現有學員權益。
                </p>
              </div>
              {selectedGrantCodes.length === 0 ? (
                <p className="text-xs text-muted-foreground">請先在上方填入授課 course code，才可指定該課程的權限等級。</p>
              ) : courses.length === 0 ? (
                <p className="text-xs text-muted-foreground">課程資料載入後可設定權限等級。</p>
              ) : (
                <>
                  {selectedGrantCodes.map((slug) => {
                    const course = courses.find((item) => item.slug === slug);
                    if (!course) {
                      return <p key={slug} className="text-xs text-amber-700">找不到課程代碼「{slug}」，無法設定權限等級。</p>;
                    }
                    const selectedId = (planDialog.data.courseAccessLevels || []).find((mapping) => mapping.courseId === course.id)?.accessLevelId;
                    const levels = (accessLevelOptions[course.id] || []).filter((level) => level.isActive && !level.archivedAt);
                    const selectedUnavailable = selectedId && !levels.some((level) => level.id === selectedId);
                    return (
                      <div key={course.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] items-center gap-3">
                        <span className="min-w-0 truncate text-sm font-medium">{course.title}<span className="ml-1 font-mono text-xs text-muted-foreground">({course.slug})</span></span>
                        <select
                          className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
                          value={selectedId || ""}
                          onChange={(e) => setCourseAccessLevel(course.id, e.target.value ? Number(e.target.value) : null)}
                          disabled={accessLevelsLoading || !!accessLevelsError}
                        >
                          <option value="">（留白；全部留白時沿用既有完整權限）</option>
                          {selectedUnavailable && <option value={selectedId}>目前設定的等級已停用或封存</option>}
                          {levels.map((level) => <option key={level.id} value={level.id}>{level.title} ({level.code})</option>)}
                        </select>
                      </div>
                    );
                  })}
                  {accessLevelsLoading && <p className="text-xs text-muted-foreground">讀取可用權限等級…</p>}
                  {accessLevelsError && <p className="text-xs text-red-600">{accessLevelsError}</p>}
                  {!accessLevelsLoading && !accessLevelsError && selectedGrantCodes.some((slug) => {
                    const course = courses.find((item) => item.slug === slug);
                    return course && (accessLevelOptions[course.id] || []).filter((level) => level.isActive && !level.archivedAt).length === 0;
                  }) && <p className="text-xs text-muted-foreground">若要設定分級權限，每個授課課程都必須先有可選等級；請先至「課程系列」建立等級，或將所有下拉選單留白以沿用既有完整權限。</p>}
                </>
              )}
            </div>
            <div>
              <Label>歡迎信模板（選填，未設定則使用系統預設）</Label>
              <select
                className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
                value={planDialog.data.welcomeEmailTemplateCode || ""}
                onChange={(e) => setPlanDialog((s) => ({ ...s, data: { ...s.data, welcomeEmailTemplateCode: e.target.value || null } }))}
              >
                <option value="">（使用系統預設歡迎信）</option>
                {templates.map((t) => (
                  <option key={t.code} value={t.code} disabled={!t.isActive}>
                    {t.name} ({t.code}){t.isActive ? "" : " — 未啟用"}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2"><input type="checkbox" checked={!!planDialog.data.isActive} onChange={(e) => { const v = e.target.checked; setPlanDialog((s) => ({ ...s, data: { ...s.data, isActive: v } })) }} /><Label>啟用</Label></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPlanDialog({ open: false, mode: "create", productId: 0, data: {} })}>取消</Button>
            <Button onClick={savePlan}>儲存</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
