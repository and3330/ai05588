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


type SalesPage = {
  id: number;
  path: string;
  label: string;
  productId: number | null;
  productSlug: string | null;
  productTitle: string | null;
  defaultPlanCode: string | null;
  matchPlanCodes: string | null;
  notes: string | null;
  isActive: boolean;
  orders30d: number;
  revenue30d: number;
  lastOrderAt: string | null;
  aggregatedPlanCodes: string[];
};

type PlanRow = { code: string; title: string; productSlug: string | null };
type ProductRow = { id: number; slug: string; title: string };

export default function AdminSalesPages() {
  const { toast } = useToast();
  const [pages, setPages] = useState<SalesPage[]>([]);
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [planList, setPlanList] = useState<PlanRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialog, setDialog] = useState<{ open: boolean; mode: "create" | "edit"; data: Partial<SalesPage> }>({ open: false, mode: "create", data: {} });

  async function load() {
    setLoading(true);
    try {
      const [pagesR, productsR, plansR] = await Promise.all([
        fetch("/api/admin/sales-pages", { credentials: "include" }),
        fetch("/api/admin/products", { credentials: "include" }),
        fetch("/api/admin/products/plans-list", { credentials: "include" }),
      ]);
      setPages(pagesR.ok ? await pagesR.json() : []);
      setProducts(productsR.ok ? (await productsR.json()).map((p: any) => ({ id: p.id, slug: p.slug, title: p.title })) : []);
      setPlanList(plansR.ok ? await plansR.json() : []);
    } catch (e) { toast({ title: "錯誤", description: String(e), variant: "destructive" }); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  function openCreate() { setDialog({ open: true, mode: "create", data: { path: "/", label: "", productId: null, defaultPlanCode: "", matchPlanCodes: "", notes: "", isActive: true } }); }
  function openEdit(p: SalesPage) { setDialog({ open: true, mode: "edit", data: { ...p } }); }

  async function save() {
    const d = dialog.data;
    const body = {
      path: d.path, label: d.label,
      productId: d.productId ?? null,
      defaultPlanCode: d.defaultPlanCode || null,
      matchPlanCodes: d.matchPlanCodes || null,
      notes: d.notes || null,
      isActive: !!d.isActive,
    };
    try {
      const r = dialog.mode === "create"
        ? await fetch("/api/admin/sales-pages", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
        : await fetch(`/api/admin/sales-pages/${d.id}`, { method: "PUT", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!r.ok) throw new Error((await r.json()).message || "失敗");
      toast({ title: "已儲存" });
      setDialog({ open: false, mode: "create", data: {} });
      load();
    } catch (e: any) { toast({ title: "錯誤", description: e.message, variant: "destructive" }); }
  }

  async function remove(p: SalesPage) {
    if (!confirm(`刪除銷售頁「${p.label}」(${p.path})？`)) return;
    try {
      const r = await fetch(`/api/admin/sales-pages/${p.id}`, { method: "DELETE", credentials: "include" });
      if (!r.ok) throw new Error((await r.json()).message || "失敗");
      toast({ title: "已刪除" });
      load();
    } catch (e: any) { toast({ title: "錯誤", description: e.message, variant: "destructive" }); }
  }

  function formatLastOrder(iso: string | null) {
    if (!iso) return "—";
    const d = new Date(iso);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  // For the dialog: only show plan codes belonging to selected product
  const dialogProductSlug = products.find((x) => x.id === dialog.data.productId)?.slug;
  const availablePlans = dialogProductSlug ? planList.filter((pl) => pl.productSlug === dialogProductSlug) : planList;

  return (
    <>
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">銷售頁總覽</h1>
            <p className="text-sm text-muted-foreground mt-1">所有對外的銷售頁路徑、對應的產品/預設方案、近 30 日成交概況。</p>
          </div>
          <Button onClick={openCreate}>＋ 新增銷售頁</Button>
        </div>

        <Card>
          <CardHeader><CardTitle>已登錄頁面</CardTitle></CardHeader>
          <CardContent>
            {loading ? <div>讀取中…</div> : (
              <div className="border rounded overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted">
                    <tr>
                      <th className="text-left p-2">路徑</th>
                      <th className="text-left p-2">名稱</th>
                      <th className="text-left p-2">產品</th>
                      <th className="text-left p-2">預設方案 / 聚合</th>
                      <th className="text-right p-2">30 日訂單</th>
                      <th className="text-right p-2">30 日金額（粗計）</th>
                      <th className="text-left p-2">最近成交</th>
                      <th className="text-center p-2">啟用</th>
                      <th className="text-right p-2">操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pages.length === 0 && <tr><td colSpan={9} className="p-4 text-center text-muted-foreground">尚無銷售頁</td></tr>}
                    {pages.map((p) => (
                      <tr key={p.id} className="border-t">
                        <td className="p-2 font-mono text-xs"><a href={p.path} target="_blank" rel="noreferrer" className="underline">{p.path}</a></td>
                        <td className="p-2">{p.label}</td>
                        <td className="p-2">{p.productTitle ? <span>{p.productTitle} <Badge variant="outline" className="ml-1">{p.productSlug}</Badge></span> : <span className="text-muted-foreground">—</span>}</td>
                        <td className="p-2 text-xs">
                          {p.defaultPlanCode ? <Badge variant="secondary">{p.defaultPlanCode}</Badge> : <span className="text-muted-foreground">(聚合產品所有方案)</span>}
                          {p.aggregatedPlanCodes.length > 0 && <div className="text-muted-foreground mt-1 truncate max-w-xs" title={p.aggregatedPlanCodes.join(", ")}>計入: {p.aggregatedPlanCodes.join(", ")}</div>}
                        </td>
                        <td className="p-2 text-right">{p.orders30d}</td>
                        <td className="p-2 text-right">{p.revenue30d.toLocaleString()}</td>
                        <td className="p-2 text-xs">{formatLastOrder(p.lastOrderAt)}</td>
                        <td className="p-2 text-center">{p.isActive ? "✓" : "—"}</td>
                        <td className="p-2 text-right space-x-2">
                          <Button variant="outline" size="sm" onClick={() => openEdit(p)}>編輯</Button>
                          <Button variant="ghost" size="sm" onClick={() => remove(p)}>刪除</Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="text-xs text-muted-foreground mt-3">注：金額將 purchases.amount（最小幣別單位/分）與 orders.amount（TWD 直接金額）粗略加總供比較，請以實際發票/損益報表為準。</p>
          </CardContent>
        </Card>
      </div>

      <Dialog open={dialog.open} onOpenChange={(o) => !o && setDialog({ open: false, mode: "create", data: {} })}>
        <DialogContent>
          <DialogHeader><DialogTitle>{dialog.mode === "create" ? "新增銷售頁" : "編輯銷售頁"}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>路徑</Label><Input value={dialog.data.path || ""} disabled={dialog.mode === "edit"} onChange={(e) => setDialog((s) => ({ ...s, data: { ...s.data, path: e.target.value } }))} placeholder="/vsl" /></div>
            <div><Label>名稱</Label><Input value={dialog.data.label || ""} onChange={(e) => setDialog((s) => ({ ...s, data: { ...s.data, label: e.target.value } }))} /></div>
            <div>
              <Label>對應產品</Label>
              <select className="w-full border rounded px-2 py-2 bg-background" value={dialog.data.productId ?? ""} onChange={(e) => setDialog((s) => ({ ...s, data: { ...s.data, productId: e.target.value === "" ? null : Number(e.target.value), defaultPlanCode: "" } }))}>
                <option value="">(無)</option>
                {products.map((p) => <option key={p.id} value={p.id}>{p.title} ({p.slug})</option>)}
              </select>
            </div>
            <div>
              <Label>預設方案代碼（不填 = 聚合該產品所有方案）</Label>
              <select className="w-full border rounded px-2 py-2 bg-background" value={dialog.data.defaultPlanCode || ""} onChange={(e) => setDialog((s) => ({ ...s, data: { ...s.data, defaultPlanCode: e.target.value } }))}>
                <option value="">(聚合)</option>
                {availablePlans.map((pl) => <option key={pl.code} value={pl.code}>{pl.code} — {pl.title}</option>)}
              </select>
            </div>
            <div>
              <Label>成交比對方案代碼（多個用逗號分隔，優先採用）</Label>
              <Input value={dialog.data.matchPlanCodes || ""} onChange={(e) => setDialog((s) => ({ ...s, data: { ...s.data, matchPlanCodes: e.target.value } }))} placeholder="例：seminar 或 global-starter,global-full" />
              <p className="text-xs text-muted-foreground mt-1">填了之後，本頁成交數只計算 plan_code 等於這些代碼的已完成付款，可精準分頁追蹤。</p>
            </div>
            <div><Label>備註</Label><Textarea value={dialog.data.notes || ""} onChange={(e) => setDialog((s) => ({ ...s, data: { ...s.data, notes: e.target.value } }))} /></div>
            <div className="flex items-center gap-2"><input type="checkbox" checked={!!dialog.data.isActive} onChange={(e) => { const v = e.target.checked; setDialog((s) => ({ ...s, data: { ...s.data, isActive: v } })) }} /><Label>啟用</Label></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog({ open: false, mode: "create", data: {} })}>取消</Button>
            <Button onClick={save}>儲存</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
