import React, { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Link, useLocation, useSearch } from "wouter";
import { ArrowLeft, ExternalLink, LockKeyhole } from "lucide-react";
import { MONTHLY_LIVE_SALE_PATH, STAFF_COURSE_SLUG, STAFF_SALES_HREF, courseWorkspaceHref, isCentralPricedPlanCode, isManagedPlanCode, isManagedProductSlug } from "@/lib/course-center";
import { PlanEditorDialog, formatPlanPrice, type CourseOption, type Plan, type PlanDependencies, type TmplOption } from "@/components/products/plan-editor";
import { CommercePricingPanel } from "@/components/products/commerce-pricing-panel";
import { SeminarOfferPanel } from "@/components/products/seminar-offer-panel";
import { StaffContentConfig } from "@/components/cohorts/staff-content-config";

function Badge({ children, variant, className = "" }: { children: React.ReactNode; variant?: "outline" | "secondary" | "destructive"; className?: string }) {
  const base = "inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border";
  const cls = variant === "destructive" ? "bg-red-100 text-red-700 border-red-200"
    : variant === "secondary" ? "bg-slate-100 text-slate-700 border-slate-200"
    : variant === "outline" ? "bg-transparent text-foreground border-border"
    : "bg-slate-100 text-slate-700 border-slate-200";
  return <span className={`${base} ${cls} ${className}`}>{children}</span>;
}


const DEP_LABELS: Array<[keyof PlanDependencies, string]> = [
  ["orderCount", "訂單"], ["purchaseCount", "購買"], ["pendingCount", "待付款"], ["bundleCount", "組合"],
  ["registrationCount", "報名"], ["seatCount", "座位"], ["entitlementCount", "權益"],
];

function PlanDependencyCell({ plan }: { plan: Plan }) {
  const d = plan.dependencies;
  if (!d) return <span className="text-muted-foreground">—</span>;
  const items = DEP_LABELS.filter(([k]) => Number(d[k]) > 0);
  return (
    <div className="space-y-1" data-testid={`deps-plan-${plan.id}`}>
      <div className="flex flex-wrap gap-1">
        {d.rightsLocked && <Badge className="bg-amber-50 text-amber-800 border-amber-200" ><LockKeyhole className="mr-1 h-3 w-3" aria-hidden />權益鎖定</Badge>}
        {items.length === 0 ? <span className="text-muted-foreground">無引用</span> : items.map(([k, label]) => (
          <Badge key={k} variant="outline">{label} {Number(d[k]).toLocaleString()}</Badge>
        ))}
      </div>
      {d.legacyUnsnapshottedCount > 0 && (
        <p className="text-[11px] text-amber-700" data-testid={`text-legacy-unsnapshotted-${plan.id}`}>
          {d.legacyUnsnapshottedCount} 筆舊資料無權益快照，依現行方案設定判讀
        </p>
      )}
    </div>
  );
}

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

type Service = {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  price: number;
  currency: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
};

type ServicePurchase = {
  id: number;
  orderId: number;
  userId: number;
  serviceId: number;
  serviceName: string;
  status: "paid" | "in_progress" | "fulfilled" | "cancelled";
  purchasedAt: string;
  updatedAt: string;
};

type DualCourseOffer = { enabled: boolean; discountTwd: number; tripleDiscountTwd: number; quadDiscountTwd: number; starterAddonPriceTwd: number; starterFreeFromCourses: number };

function parseDualCourseOffer(data: unknown): DualCourseOffer {
  const offer = data as Partial<DualCourseOffer> | null;
  if (!offer || typeof offer.enabled !== "boolean" || typeof offer.discountTwd !== "number"
    || !Number.isSafeInteger(offer.discountTwd) || offer.discountTwd < 0) {
    throw new Error("雙課優惠設定格式不正確：啟用狀態須為布林值，折扣須為 0 以上的 TWD 整數。");
  }
  const tier = (value: unknown, fallback: number) => (typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : fallback);
  const tripleDiscountTwd = tier(offer.tripleDiscountTwd, offer.discountTwd);
  const freeFrom = offer.starterFreeFromCourses;
  return { enabled: offer.enabled, discountTwd: offer.discountTwd, tripleDiscountTwd, quadDiscountTwd: tier(offer.quadDiscountTwd, tripleDiscountTwd),
    starterAddonPriceTwd: tier(offer.starterAddonPriceTwd, 1000),
    starterFreeFromCourses: typeof freeFrom === "number" && Number.isSafeInteger(freeFrom) && freeFrom >= 2 ? freeFrom : 3 };
}

const FULFILMENT_STATUSES: Array<{ value: ServicePurchase["status"]; label: string }> = [
  { value: "paid", label: "已付款，待處理" },
  { value: "in_progress", label: "處理中" },
  { value: "fulfilled", label: "已完成" },
  { value: "cancelled", label: "已取消" },
];

function formatServiceMoney(priceMinor: number, currency: string) {
  try {
    return new Intl.NumberFormat("zh-TW", {
      style: "currency",
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(priceMinor / 100);
  } catch {
    return `${currency} ${(priceMinor / 100).toLocaleString()}`;
  }
}

export default function AdminProducts() {
  const { toast } = useToast();
  const search = useSearch();
  const [, setLocation] = useLocation();
  const urlCourse = React.useMemo(() => new URLSearchParams(search).get("course") || "", [search]);
  const scope = urlCourse;
  function setUrlCourse(next: string) {
    const params = new URLSearchParams(search);
    if (next) params.set("course", next); else params.delete("course");
    const qs = params.toString();
    setLocation(`/admin/products${qs ? `?${qs}` : ""}`, { replace: true });
  }
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [templates, setTemplates] = useState<TmplOption[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [servicePurchases, setServicePurchases] = useState<ServicePurchase[]>([]);
  const [servicesLoading, setServicesLoading] = useState(true);
  const [servicesError, setServicesError] = useState("");
  const [serviceDialog, setServiceDialog] = useState<{ open: boolean; mode: "create" | "edit"; data: Partial<Service> & { id?: number } }>({
    open: false, mode: "create", data: {},
  });
  const [serviceSaving, setServiceSaving] = useState(false);
  const [dualCourseOffer, setDualCourseOffer] = useState<DualCourseOffer | null>(null);
  const [dualCourseEnabled, setDualCourseEnabled] = useState(false);
  const [dualCourseDiscount, setDualCourseDiscount] = useState("");
  const [tripleCourseDiscount, setTripleCourseDiscount] = useState("");
  const [quadCourseDiscount, setQuadCourseDiscount] = useState("");
  const [starterAddonPrice, setStarterAddonPrice] = useState("");
  const [starterFreeFrom, setStarterFreeFrom] = useState("");
  const [dualCourseLoading, setDualCourseLoading] = useState(true);
  const [dualCourseSaving, setDualCourseSaving] = useState(false);
  const [dualCourseError, setDualCourseError] = useState("");
  const [dualCourseSaved, setDualCourseSaved] = useState(false);

  const [productDialog, setProductDialog] = useState<{ open: boolean; mode: "create" | "edit"; data: Partial<Product> & { id?: number } }>({
    open: false, mode: "create", data: {},
  });

  const [planEditor, setPlanEditor] = useState<{ mode: "create" | "edit"; productId: number; plan: Plan | null; key: number } | null>(null);
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [planNotice, setPlanNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  async function load() {
    setLoading(true);
    try {
      const r = await fetch("/api/admin/products", { credentials: "include" });
      if (!r.ok) throw new Error("讀取失敗");
      const data: Product[] = await r.json();
      setProducts(data.map((product) => ({
        ...product,
        plans: product.plans.map((plan) => ({ ...plan, includesPhysicalClass: plan.includesPhysicalClass ?? false, allowPhysicalAddon: plan.allowPhysicalAddon ?? true })),
      })));
    } catch (e) {
      toast({ title: "錯誤", description: String(e), variant: "destructive" });
    } finally { setLoading(false); }
  }

  async function loadServices() {
    setServicesLoading(true);
    try {
      const [servicesResponse, purchasesResponse] = await Promise.all([
        fetch("/api/admin/services", { credentials: "include" }),
        fetch("/api/admin/service-purchases", { credentials: "include" }),
      ]);
      const servicesData = await servicesResponse.json().catch(() => ({}));
      const purchasesData = await purchasesResponse.json().catch(() => ({}));
      if (!servicesResponse.ok) throw new Error(servicesData.message || "讀取加購服務失敗");
      if (!purchasesResponse.ok) throw new Error(purchasesData.message || "讀取服務履約紀錄失敗");
      setServices(Array.isArray(servicesData.services) ? servicesData.services : []);
      setServicePurchases(Array.isArray(purchasesData.purchases) ? purchasesData.purchases : []);
      setServicesError("");
    } catch (e) {
      setServicesError(e instanceof Error ? e.message : "讀取加購服務失敗");
    } finally {
      setServicesLoading(false);
    }
  }

  async function loadDualCourseOffer() {
    setDualCourseLoading(true);
    setDualCourseOffer(null);
    setDualCourseError("");
    setDualCourseSaved(false);
    try {
      const response = await fetch("/api/admin/dual-course-offer", { credentials: "include" });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.message || `讀取雙課優惠失敗（HTTP ${response.status}）`);
      const offer = parseDualCourseOffer(data);
      setDualCourseOffer(offer);
      setDualCourseEnabled(offer.enabled);
      setDualCourseDiscount(String(offer.discountTwd));
      setTripleCourseDiscount(String(offer.tripleDiscountTwd));
      setQuadCourseDiscount(String(offer.quadDiscountTwd));
      setStarterAddonPrice(String(offer.starterAddonPriceTwd));
      setStarterFreeFrom(String(offer.starterFreeFromCourses));
    } catch (e) {
      setDualCourseError(e instanceof Error ? e.message : "讀取雙課優惠失敗");
    } finally {
      setDualCourseLoading(false);
    }
  }

  async function saveDualCourseOffer() {
    if (!dualCourseOffer || dualCourseLoading || dualCourseSaving) return;
    setDualCourseSaved(false);
    const discountTwd = Number(dualCourseDiscount);
    if (!dualCourseDiscount.trim() || !Number.isSafeInteger(discountTwd) || discountTwd < 0) {
      setDualCourseError("請輸入 0 以上的 TWD 整數折扣金額，不可留白或輸入小數。");
      return;
    }
    const tripleDiscountTwd = Number(tripleCourseDiscount);
    if (!tripleCourseDiscount.trim() || !Number.isSafeInteger(tripleDiscountTwd) || tripleDiscountTwd < 0) {
      setDualCourseError("三門課的折扣也請輸入 0 以上的 TWD 整數。");
      return;
    }
    const quadDiscountTwd = Number(quadCourseDiscount);
    if (!quadCourseDiscount.trim() || !Number.isSafeInteger(quadDiscountTwd) || quadDiscountTwd < 0) {
      setDualCourseError("四門以上的折扣也請輸入 0 以上的 TWD 整數。");
      return;
    }
    const starterAddonPriceTwd = Number(starterAddonPrice);
    if (!starterAddonPrice.trim() || !Number.isSafeInteger(starterAddonPriceTwd) || starterAddonPriceTwd < 0) {
      setDualCourseError("AI 小學加購價請輸入 0 以上的 TWD 整數。");
      return;
    }
    const starterFreeFromCourses = Number(starterFreeFrom);
    if (!starterFreeFrom.trim() || !Number.isSafeInteger(starterFreeFromCourses) || starterFreeFromCourses < 2 || starterFreeFromCourses > 20) {
      setDualCourseError("AI 小學免費的門數請輸入 2 到 20 的整數。");
      return;
    }
    setDualCourseSaving(true);
    setDualCourseError("");
    try {
      const response = await fetch("/api/admin/dual-course-offer", {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: dualCourseEnabled, discountTwd, tripleDiscountTwd, quadDiscountTwd, starterAddonPriceTwd, starterFreeFromCourses }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.message || `儲存雙課優惠失敗（HTTP ${response.status}）`);
      const offer = parseDualCourseOffer(data);
      setDualCourseOffer(offer);
      setDualCourseEnabled(offer.enabled);
      setDualCourseDiscount(String(offer.discountTwd));
      setTripleCourseDiscount(String(offer.tripleDiscountTwd));
      setQuadCourseDiscount(String(offer.quadDiscountTwd));
      setStarterAddonPrice(String(offer.starterAddonPriceTwd));
      setStarterFreeFrom(String(offer.starterFreeFromCourses));
      setDualCourseSaved(true);
    } catch (e) {
      setDualCourseError(e instanceof Error ? e.message : "儲存雙課優惠失敗");
    } finally {
      setDualCourseSaving(false);
    }
  }

  useEffect(() => {
    load();
    loadServices();
    loadDualCourseOffer();
  }, []);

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

  function openCreateProduct() {
    setProductDialog({ open: true, mode: "create", data: { slug: "", title: "", subtitle: "", brandColor: "violet", targetCount: 100, baseCount: 0, deadline: new Date("2099-12-31").toISOString().slice(0, 10), originalPrice: 0, currency: "TWD", isActive: true } });
  }
  function openEditProduct(p: Product) {
    setProductDialog({ open: true, mode: "edit", data: { ...p, deadline: p.deadline.slice(0, 10) } });
  }

  async function toggleProductActive(product: Product) {
    const body = {
      slug: product.slug, title: product.title, subtitle: product.subtitle, brandColor: product.brandColor,
      targetCount: product.targetCount, baseCount: product.baseCount, deadline: product.deadline,
      originalPrice: product.originalPrice, currency: product.currency, isActive: !product.isActive,
    };
    try {
      const response = await fetch(`/api/admin/products/${product.id}`, {
        method: "PUT", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
      if (!response.ok) throw new Error((await response.json().catch(() => ({}))).message || "更新產品狀態失敗");
      toast({ title: product.isActive ? "產品已停用" : "產品已啟用" });
      load();
    } catch (e: any) {
      toast({ title: "錯誤", description: e.message, variant: "destructive" });
    }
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
    setPlanEditor({ mode: "create", productId, plan: null, key: Date.now() });
  }
  function openEditPlan(plan: Plan) {
    setPlanEditor({ mode: "edit", productId: plan.productId, plan: { ...plan, includesPhysicalClass: plan.includesPhysicalClass ?? false, allowPhysicalAddon: plan.allowPhysicalAddon ?? true }, key: Date.now() });
  }

  async function togglePlanActive(plan: Plan) {
    const body: Record<string, unknown> = {
      code: plan.code, title: plan.title, description: plan.description, price: plan.price,
      originalPrice: plan.originalPrice, badge: plan.badge, features: plan.features,
      grantsCourseCodes: plan.grantsCourseCodes, welcomeEmailTemplateCode: plan.welcomeEmailTemplateCode,
      sortOrder: plan.sortOrder, isActive: !plan.isActive,
      includesPhysicalClass: !!plan.includesPhysicalClass,
      allowPhysicalAddon: plan.allowPhysicalAddon ?? true,
    };
    if (plan.courseAccessLevels) body.courseAccessLevels = plan.courseAccessLevels;
    try {
      const response = await fetch(`/api/admin/plans/${plan.id}`, {
        method: "PUT", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
      if (!response.ok) throw new Error((await response.json().catch(() => ({}))).message || "更新方案狀態失敗");
      toast({ title: plan.isActive ? "方案已停用" : "方案已啟用" });
      load();
    } catch (e: any) {
      toast({ title: "錯誤", description: e.message, variant: "destructive" });
    }
  }

  function openCreateService() {
    setServiceDialog({
      open: true, mode: "create",
      data: { slug: "", name: "", description: "", price: 0, currency: "TWD", active: true },
    });
  }

  function openEditService(service: Service) {
    setServiceDialog({ open: true, mode: "edit", data: { ...service, price: service.price / 100 } });
  }

  async function saveService() {
    const service = serviceDialog.data;
    const slug = service.slug?.trim();
    const name = service.name?.trim();
    const majorPrice = Number(service.price);
    if (!slug || !name || !Number.isFinite(majorPrice) || majorPrice < 0) {
      toast({ title: "無法儲存", description: "請填寫服務代碼、名稱與 0 以上的價格。", variant: "destructive" });
      return;
    }
    const price = Math.round(majorPrice * 100);
    setServiceSaving(true);
    try {
      const body = {
        slug, name, description: service.description?.trim() || null, price,
        currency: service.currency?.trim().toUpperCase() || "TWD", active: service.active !== false,
      };
      const response = await fetch(
        serviceDialog.mode === "create" ? "/api/admin/services" : `/api/admin/services/${service.id}`,
        {
          method: serviceDialog.mode === "create" ? "POST" : "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || "儲存加購服務失敗");
      toast({ title: "加購服務已儲存" });
      setServiceDialog({ open: false, mode: "create", data: {} });
      loadServices();
    } catch (e: any) {
      toast({ title: "錯誤", description: e.message, variant: "destructive" });
    } finally {
      setServiceSaving(false);
    }
  }

  async function toggleServiceActive(service: Service) {
    try {
      const response = await fetch(`/api/admin/services/${service.id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !service.active }),
      });
      if (!response.ok) throw new Error((await response.json().catch(() => ({}))).message || "更新服務狀態失敗");
      toast({ title: service.active ? "加購服務已停用" : "加購服務已啟用" });
      loadServices();
    } catch (e: any) {
      toast({ title: "錯誤", description: e.message, variant: "destructive" });
    }
  }

  async function deleteService(service: Service) {
    if (!confirm(`確定要刪除加購服務「${service.name}」？有訂單紀錄的服務不可刪除。`)) return;
    try {
      const response = await fetch(`/api/admin/services/${service.id}`, { method: "DELETE", credentials: "include" });
      if (!response.ok) throw new Error((await response.json().catch(() => ({}))).message || "刪除加購服務失敗");
      toast({ title: "加購服務已刪除" });
      loadServices();
    } catch (e: any) {
      toast({ title: "錯誤", description: e.message, variant: "destructive" });
    }
  }

  async function updateFulfilmentStatus(purchase: ServicePurchase, status: ServicePurchase["status"]) {
    if (purchase.status === status) return;
    try {
      const response = await fetch(`/api/admin/service-purchases/${purchase.id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!response.ok) throw new Error((await response.json().catch(() => ({}))).message || "更新履約狀態失敗");
      toast({ title: "履約狀態已更新" });
      loadServices();
    } catch (e: any) {
      toast({ title: "錯誤", description: e.message, variant: "destructive" });
    }
  }

  async function archivePlan(plan: Plan) {
    if (!confirm(`封存方案「${plan.title}」(${plan.code})？\n封存會停止新銷售，所有訂單、報名與權益紀錄完整保留，不會刪除任何資料。之後可用「啟用」重新上架。`)) return;
    try {
      const r = await fetch(`/api/admin/plans/${plan.id}`, { method: "DELETE", credentials: "include" });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.message || `封存失敗（HTTP ${r.status}）`);
      setPlanNotice({ kind: "ok", text: `方案「${plan.title}」已封存：已停止新銷售，歷史紀錄保留。` });
      toast({ title: "方案已封存", description: "已停止新銷售，歷史紀錄保留。" });
      load();
    } catch (e: any) {
      setPlanNotice({ kind: "error", text: e.message });
      toast({ title: "錯誤", description: e.message, variant: "destructive" });
    }
  }

  const visibleProducts = React.useMemo(() => {
    if (!scope) return products;
    return products
      .map((p) => p.slug === scope ? p : { ...p, plans: p.plans.filter((pl) => (pl.grantsCourseCodes || []).includes(scope)) })
      .filter((p) => p.slug === scope || p.plans.length > 0);
  }, [products, scope]);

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
      <div className="space-y-6 p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            {scope && (
              <Link href={courseWorkspaceHref(scope, "sales")} className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-primary" data-testid="link-back-course-workspace">
                <ArrowLeft className="h-4 w-4" />返回課程工作區
              </Link>
            )}
            <p className="text-xs font-bold tracking-[0.2em] text-primary">SALES PLANS</p>
            <h1 className="text-2xl font-bold">方案總覽</h1>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">這裡是跨課程的方案總表。單一課程的方案也可以在課程中心該課程的「銷售方案」分頁直接新增與修改，兩邊改的是同一份資料。AI 超級員工套裝與「統一價格管理」控管的方案只能在這一頁修改。</p>
            <p className="mt-1 text-xs text-muted-foreground">相依數量彼此重疊（同一筆購買可能同時計入訂單與權益），請勿加總視為不重複人數。<Link href="/admin/crowdfunding" className="ml-1 font-medium text-primary underline-offset-2 hover:underline" data-testid="link-legacy-crowdfunding-history">檢視舊版募資資料（唯讀）</Link></p>
          </div>
          <Button onClick={openCreateProduct} data-testid="button-create-product">新增銷售專區</Button>
        </div>
        <section aria-labelledby="authoritative-edit-h" className="rounded-xl border border-primary/20 bg-primary/5 p-4 text-sm" data-testid="panel-authoritative-editing">
          <h2 id="authoritative-edit-h" className="font-bold">名詞與編輯位置</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-foreground/80">
            <li><b>銷售專區（方案群組）</b>：一組一起販售、共用幣別與結帳頁網址的方案，例如某課程的銷售頁。下方每張卡片就是一個銷售專區。</li>
            <li><b>方案</b>：學員實際購買的選項，決定售價、開通哪些課程與是否含選課券。單課或跨課程套裝都在這裡新增與編輯。</li>
            <li>AI創業家、入門版、AI 超級員工、每月直播年度方案與合購的<b>售價與上架</b>，只在下方 <a href="#commerce-pricing" className="font-medium text-primary underline-offset-2 hover:underline" data-testid="link-authority-pricing">統一價格管理</a> 設定；主理人課程內容在 <Link href={STAFF_SALES_HREF} className="font-medium text-primary underline-offset-2 hover:underline" data-testid="link-authority-staff">AI 超級員工專屬設定</Link>。</li>
            <li>舊版跨課加購價以 USD 計價，與此處 TWD 等方案是另一套仍在使用的機制，位於各課程工作區「銷售方案」分頁的「進階：舊版跨課加購價（USD）」。</li>
          </ul>
        </section>
        <CommercePricingPanel />
        {planNotice && (
          <div role={planNotice.kind === "error" ? "alert" : "status"} className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm ${planNotice.kind === "error" ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-900"}`} data-testid="plan-action-notice">
            <span>{planNotice.text}</span>
            <button type="button" onClick={() => setPlanNotice(null)} className="text-xs underline" aria-label="關閉通知">關閉</button>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-muted/30 px-4 py-3" data-testid="panel-product-filter">
          <Label htmlFor="product-course-filter" className="text-sm">依包含的課程篩選</Label>
          <select id="product-course-filter" value={scope} onChange={(e) => setUrlCourse(e.target.value)} className="h-9 max-w-full rounded-md border border-input bg-background px-2 text-sm" data-testid="select-product-course-filter">
            <option value="">全部課程</option>
            {courses.map((c) => <option key={c.id} value={c.slug}>{c.title}（{c.slug}）</option>)}
            {scope && !courses.some((c) => c.slug === scope) && <option value={scope}>{scope}</option>}
          </select>
          {scope && <Button variant="ghost" size="sm" onClick={() => setUrlCourse("")} data-testid="button-clear-product-filter">清除篩選</Button>}
          {scope && <span className="text-xs text-muted-foreground">新增方案時會預先勾選此課程。</span>}
        </div>

        {scope === STAFF_COURSE_SLUG && (
          <section id="staff-managed" aria-labelledby="staff-managed-h" className="space-y-4 rounded-2xl border border-primary/25 p-4" data-testid="section-staff-managed">
            <div>
              <h2 id="staff-managed-h" className="text-lg font-bold">AI 超級員工專屬設定</h2>
              <p className="mt-1 text-sm text-muted-foreground">AI 超級員工實體版、直播版與每月直播年度方案的售價在上方「統一價格管理」設定；此處編輯課程內容。下方方案表為唯讀；舊直播方案保留歷史查詢，不再販售。</p>
            </div>
            <StaffContentConfig />
          </section>
        )}

        {(<>
        <SeminarOfferPanel />

        <Card data-testid="dual-course-offer-section">
          <CardHeader>
            <CardTitle className="text-lg">多門課合購優惠（結帳頁購物車）</CardTitle>
            <p id="dual-course-offer-help" className="mt-1 text-sm text-muted-foreground">
              學員在購物車一次買兩門以上的課時，整筆訂單折抵的金額。門數<b>不算</b>AI 小學，AI 小學用下方的加購價。<b>不含</b> AI 超級員工，它的套裝與合購在上方統一價格管理設定。
              各門課的售價仍由各自的方案管理；這裡只設定合購折多少，不會改動方案價格。合購不能再併用合作折扣碼。
            </p>
          </CardHeader>
          <CardContent className="space-y-4" aria-busy={dualCourseLoading || dualCourseSaving}>
            {dualCourseLoading && <p role="status" className="text-sm text-muted-foreground" data-testid="dual-course-offer-loading">讀取雙課優惠中…</p>}
            {dualCourseError && <p id="dual-course-offer-error" role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive" data-testid="dual-course-offer-error">{dualCourseError}</p>}
            {!dualCourseLoading && !dualCourseOffer && (
              <Button variant="outline" onClick={loadDualCourseOffer} data-testid="button-retry-dual-course-offer">重新讀取</Button>
            )}
            {dualCourseOffer && !dualCourseLoading && (
              <form noValidate className="space-y-4" onSubmit={(event) => { event.preventDefault(); void saveDualCourseOffer(); }}>
                <div className="flex items-center gap-2">
                  <input
                    id="dual-course-offer-enabled"
                    type="checkbox"
                    checked={dualCourseEnabled}
                    disabled={dualCourseSaving}
                    aria-describedby="dual-course-offer-help"
                    onChange={(event) => { setDualCourseEnabled(event.target.checked); setDualCourseError(""); setDualCourseSaved(false); }}
                    data-testid="checkbox-dual-course-offer-enabled"
                  />
                  <Label htmlFor="dual-course-offer-enabled">開放一次買多門課</Label>
                </div>
                <div className="max-w-sm space-y-2">
                  <Label htmlFor="dual-course-offer-discount">買兩門課，整筆折（TWD 元）</Label>
                  <Input
                    id="dual-course-offer-discount"
                    type="number"
                    min="0"
                    step="1"
                    inputMode="numeric"
                    value={dualCourseDiscount}
                    disabled={dualCourseSaving}
                    aria-invalid={!!dualCourseError}
                    aria-describedby={`dual-course-offer-help${dualCourseError ? " dual-course-offer-error" : ""}`}
                    onChange={(event) => { setDualCourseDiscount(event.target.value); setDualCourseError(""); setDualCourseSaved(false); }}
                    data-testid="input-dual-course-offer-discount"
                  />
                  <p className="text-xs text-muted-foreground">以新台幣整數元輸入，須大於或等於 0，不轉換為分。停用時仍保留此金額。</p>
                </div>
                <div className="max-w-sm space-y-2">
                  <Label htmlFor="triple-course-offer-discount">買三門課，整筆折（TWD 元）</Label>
                  <Input
                    id="triple-course-offer-discount"
                    type="number"
                    min="0"
                    step="1"
                    inputMode="numeric"
                    value={tripleCourseDiscount}
                    disabled={dualCourseSaving}
                    onChange={(event) => { setTripleCourseDiscount(event.target.value); setDualCourseError(""); setDualCourseSaved(false); }}
                    data-testid="input-triple-course-offer-discount"
                  />
                  <p className="text-xs text-muted-foreground">這是三門課整筆的折扣，不是在兩門的折扣上再加。</p>
                </div>
                <div className="max-w-sm space-y-2">
                  <Label htmlFor="quad-course-offer-discount">買四門以上（全套），整筆折（TWD 元）</Label>
                  <Input
                    id="quad-course-offer-discount"
                    type="number"
                    min="0"
                    step="1"
                    inputMode="numeric"
                    value={quadCourseDiscount}
                    disabled={dualCourseSaving}
                    onChange={(event) => { setQuadCourseDiscount(event.target.value); setDualCourseError(""); setDualCourseSaved(false); }}
                    data-testid="input-quad-course-offer-discount"
                  />
                  <p className="text-xs text-muted-foreground">想讓全套賣某個價錢，這裡填「四門課各自售價加起來，減掉全套要賣的價錢」。例如四門加起來 25,944、全套要賣 19,800，就填 6144。之後改了任何一門的售價，這個數字要跟著重算。</p>
                </div>
                <div className="max-w-sm space-y-2 border-t pt-4">
                  <Label htmlFor="starter-addon-price">AI 小學加購價（TWD 元）</Label>
                  <Input
                    id="starter-addon-price"
                    type="number"
                    min="0"
                    step="1"
                    inputMode="numeric"
                    value={starterAddonPrice}
                    disabled={dualCourseSaving}
                    onChange={(event) => { setStarterAddonPrice(event.target.value); setDualCourseError(""); setDualCourseSaved(false); }}
                    data-testid="input-starter-addon-price"
                  />
                  <p className="text-xs text-muted-foreground">AI 小學跟任何其他課一起買時，AI 小學改收這個價錢（線上課、實體課都適用）。單買AI 小學仍照方案原價。</p>
                </div>
                <div className="max-w-sm space-y-2">
                  <Label htmlFor="starter-free-from">一張訂單滿幾門課，AI 小學免費</Label>
                  <Input
                    id="starter-free-from"
                    type="number"
                    min="2"
                    max="20"
                    step="1"
                    inputMode="numeric"
                    value={starterFreeFrom}
                    disabled={dualCourseSaving}
                    onChange={(event) => { setStarterFreeFrom(event.target.value); setDualCourseError(""); setDualCourseSaved(false); }}
                    data-testid="input-starter-free-from"
                  />
                  <p className="text-xs text-muted-foreground">這個門數<b>含</b>AI 小學。填 3 表示：兩門其他課加AI 小學，AI 小學就是 0 元。</p>
                </div>
                <Button type="submit" disabled={dualCourseSaving} data-testid="button-save-dual-course-offer">{dualCourseSaving ? "儲存中…" : "儲存雙課優惠"}</Button>
                {dualCourseSaved && <p role="status" className="text-sm text-muted-foreground" data-testid="dual-course-offer-saved">雙課優惠已儲存。</p>}
              </form>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="text-lg">加購服務目錄</CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">價格以一般顯示金額輸入（例如 TWD 1,200 請填 1200），系統會在送出時轉為付款所需的最小貨幣單位。停用後不再出現在學員購買清單，也不可綁定方案。</p>
            </div>
            <Button size="sm" onClick={openCreateService} data-testid="button-create-service">＋ 新增加購服務</Button>
          </CardHeader>
          <CardContent className="space-y-5">
            {servicesError && <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{servicesError}</p>}
            {servicesLoading ? (
              <p className="text-sm text-muted-foreground">讀取加購服務中…</p>
            ) : services.length === 0 ? (
              <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">尚無加購服務。請由管理員自行建立，系統不會建立範例服務。</p>
            ) : (
              <div className="overflow-x-auto rounded-md border">
                <table className="w-full text-sm">
                  <thead className="bg-muted">
                    <tr>
                      <th className="p-2 text-left">名稱 / 代碼</th>
                      <th className="p-2 text-left">說明</th>
                      <th className="p-2 text-right">價格（最小單位）</th>
                      <th className="p-2 text-center">狀態</th>
                      <th className="p-2 text-right">操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {services.map((service) => (
                      <tr key={service.id} className="border-t">
                        <td className="p-2">
                          <div className="font-medium">{service.name}</div>
                          <div className="font-mono text-xs text-muted-foreground">{service.slug}</div>
                        </td>
                        <td className="max-w-xs p-2 text-muted-foreground">{service.description || "—"}</td>
                        <td className="p-2 text-right">{formatServiceMoney(service.price, service.currency)}</td>
                        <td className="p-2 text-center">
                          <Badge variant={service.active ? "secondary" : "destructive"}>{service.active ? "啟用中" : "已停用"}</Badge>
                        </td>
                        <td className="space-x-2 whitespace-nowrap p-2 text-right">
                          <Button variant="outline" size="sm" onClick={() => openEditService(service)} data-testid={`button-edit-service-${service.id}`}>編輯</Button>
                          <Button variant={service.active ? "outline" : "default"} size="sm" onClick={() => toggleServiceActive(service)} data-testid={`button-toggle-service-active-${service.id}`}>
                            {service.active ? "停用" : "啟用"}
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => deleteService(service)}>刪除</Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div>
              <h3 className="mb-2 font-medium">已付款服務履約</h3>
              {servicesLoading ? null : servicePurchases.length === 0 ? (
                <p className="rounded-md bg-muted/40 p-4 text-sm text-muted-foreground">目前沒有已付款的加購服務紀錄。</p>
              ) : (
                <div className="overflow-x-auto rounded-md border">
                  <table className="w-full text-sm">
                    <thead className="bg-muted">
                      <tr>
                        <th className="p-2 text-left">服務</th>
                        <th className="p-2 text-left">訂單 / 學員</th>
                        <th className="p-2 text-left">購買時間</th>
                        <th className="p-2 text-right">履約狀態</th>
                      </tr>
                    </thead>
                    <tbody>
                      {servicePurchases.map((purchase) => (
                        <tr key={purchase.id} className="border-t">
                          <td className="p-2 font-medium">{purchase.serviceName}</td>
                          <td className="p-2 text-xs text-muted-foreground">訂單 #{purchase.orderId} · 學員 #{purchase.userId}</td>
                          <td className="p-2 text-xs text-muted-foreground">{new Date(purchase.purchasedAt).toLocaleString("zh-TW")}</td>
                          <td className="p-2 text-right">
                            <select
                              className="h-9 rounded-md border border-input bg-background px-2 text-sm"
                              value={purchase.status}
                              onChange={(event) => updateFulfilmentStatus(purchase, event.target.value as ServicePurchase["status"])}
                              data-testid={`select-service-purchase-status-${purchase.id}`}
                            >
                              {FULFILMENT_STATUSES.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        </>)}

        {loading ? <div className="h-32 rounded-xl bg-muted animate-pulse" aria-label="讀取中" /> : visibleProducts.length === 0 ? <Card><CardContent className="p-6 text-muted-foreground" data-testid="text-products-empty">{scope ? "目前沒有包含此課程的方案。可在既有銷售專區下新增方案，系統不會自動建立。" : "尚無銷售專區，請先新增。"}</CardContent></Card> : visibleProducts.map((p) => (
          <Card key={p.id} data-testid={`card-product-${p.slug}`}>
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
              {isManagedProductSlug(p.slug) ? (
                <ManagedLink testId={`link-managed-product-${p.id}`} />
              ) : (
              <div className="flex gap-2">
                <Button variant={p.isActive ? "outline" : "default"} size="sm" onClick={() => toggleProductActive(p)} data-testid={`button-toggle-product-active-${p.id}`}>
                  {p.isActive ? "停用專區" : "啟用專區"}
                </Button>
                <Button variant="outline" size="sm" onClick={() => openEditProduct(p)} data-testid={`button-edit-product-${p.id}`}>編輯專區</Button>
                <Button size="sm" onClick={() => openCreatePlan(p.id)} data-testid={`button-create-plan-${p.id}`}>新增方案</Button>
              </div>
              )}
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
                      <th className="text-left p-2">包含課程</th>
                      <th className="text-left p-2">課程權限</th>
                      <th className="text-left p-2">可加購項目</th>
                      <th className="text-left p-2">實體課</th>
                      <th className="text-left p-2">相依紀錄</th>
                      <th className="text-right p-2">操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {p.plans.length === 0 && <tr><td colSpan={12} className="p-4 text-center text-muted-foreground">尚無方案</td></tr>}
                    {p.plans.map((pl) => (
                      <tr key={pl.id} className="border-t">
                        <td className="p-2">{pl.sortOrder}</td>
                        <td className="p-2 font-mono text-xs">{pl.code}</td>
                        <td className="p-2">{pl.title}{pl.badge && <Badge className="ml-2" variant="secondary">{pl.badge}</Badge>}</td>
                        <td className="p-2 text-right">{formatPlanPrice(pl.price, p.currency)}</td>
                        <td className="p-2 text-right text-muted-foreground">{pl.originalPrice ? formatPlanPrice(pl.originalPrice, p.currency) : "—"}</td>
                        <td className="p-2 text-center">{pl.isActive ? "啟用" : "—"}</td>
                        <td className="p-2 text-right">{pl.paidCount}</td>
                        <td className="p-2 text-xs">{(pl.grantsCourseCodes || []).map((code) => courses.find((c) => c.slug === code)?.title || `${code}（舊代碼）`).join("、") || "—"}</td>
                        <td className="p-2 text-xs">
                          {pl.courseAccessLevels?.length
                            ? `已設定 ${pl.courseAccessLevels.length} 門課程`
                            : "沿用既有權限"}
                        </td>
                        <td className="p-2 text-xs">
                          {pl.allowedServiceIds?.length
                            ? services.filter((service) => pl.allowedServiceIds?.includes(service.id)).map((service) => service.name).join("、") || `已設定 ${pl.allowedServiceIds.length} 項`
                            : "無"}
                        </td>
                        <td className="p-2 text-xs" data-testid={`text-plan-physical-mode-${pl.id}`}>
                          {pl.includesPhysicalClass ? "已包含（不另收費）" : !pl.allowPhysicalAddon ? "不開放加購" : p.currency.trim().toUpperCase() !== "TWD" ? "加購僅支援 TWD" : "可加購"}
                        </td>
                        <td className="p-2 text-xs"><PlanDependencyCell plan={pl} /></td>
                        <td className="p-2 text-right space-x-2" data-testid={`cell-plan-actions-${pl.code}`}>
                          {isManagedProductSlug(p.slug) || isManagedPlanCode(pl.code) ? (
                            <div className="space-y-1 text-left">
                              <ManagedLink testId={`link-managed-plan-${pl.id}`} />
                              {pl.code === "ai-staff-monthly-live-year" && (
                                <div className="break-all font-mono text-[10px] text-muted-foreground" data-testid="text-monthly-live-sale-path">銷售連結：{MONTHLY_LIVE_SALE_PATH}</div>
                              )}
                            </div>
                          ) : (<>
                          {isCentralPricedPlanCode(pl.code) ? (
                            <a href="#commerce-pricing" className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-medium text-amber-900" data-testid={`link-central-price-${pl.id}`}><LockKeyhole className="h-3 w-3" aria-hidden />售價／上架由統一價格管理</a>
                          ) : <Button variant={pl.isActive ? "outline" : "default"} size="sm" onClick={() => togglePlanActive(pl)} data-testid={`button-toggle-plan-active-${pl.id}`}>
                            {pl.isActive ? "停用" : "啟用"}
                          </Button>}
                          <Button variant="outline" size="sm" onClick={() => openEditPlan(pl)} data-testid={`button-edit-plan-${pl.id}`}>編輯</Button>
                          {pl.isActive && <Button variant="ghost" size="sm" onClick={() => archivePlan(pl)} data-testid={`button-archive-plan-${pl.id}`}>封存</Button>}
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
                          </>)}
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
          <DialogHeader><DialogTitle>{productDialog.mode === "create" ? "新增銷售專區" : "編輯銷售專區"}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>專區代碼（slug，建立後不可改）</Label><Input value={productDialog.data.slug || ""} disabled={productDialog.mode === "edit"} onChange={(e) => setProductDialog((s) => ({ ...s, data: { ...s.data, slug: e.target.value } }))} placeholder="vibecoding" /></div>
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

      {planEditor && (() => {
        const product = products.find((p) => p.id === planEditor.productId);
        if (!product) return null;
        return (
          <PlanEditorDialog
            key={planEditor.key}
            mode={planEditor.mode}
            product={{ id: product.id, slug: product.slug, title: product.title, currency: product.currency }}
            plan={planEditor.plan}
            scopeCourseSlug={scope}
            courses={courses}
            services={services}
            servicesLoading={servicesLoading}
            templates={templates}
            takenCodes={products.flatMap((p) => p.plans.map((pl) => pl.code))}
            onClose={() => setPlanEditor(null)}
            onSaved={() => { setPlanEditor(null); toast({ title: "方案已儲存" }); setPlanNotice({ kind: "ok", text: "方案已儲存。" }); load(); }}
          />
        );
      })()}

      <Dialog open={serviceDialog.open} onOpenChange={(open) => !open && setServiceDialog({ open: false, mode: "create", data: {} })}>
        <DialogContent className="max-w-xl">
          <DialogHeader><DialogTitle>{serviceDialog.mode === "create" ? "新增加購服務" : "編輯加購服務"}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>服務代碼（slug）</Label>
              <Input
                value={serviceDialog.data.slug || ""}
                onChange={(event) => setServiceDialog((state) => ({ ...state, data: { ...state.data, slug: event.target.value } }))}
                placeholder="website-design"
                data-testid="input-service-slug"
              />
            </div>
            <div>
              <Label>服務名稱</Label>
              <Input
                value={serviceDialog.data.name || ""}
                onChange={(event) => setServiceDialog((state) => ({ ...state, data: { ...state.data, name: event.target.value } }))}
                data-testid="input-service-name"
              />
            </div>
            <div>
              <Label>服務說明（選填）</Label>
              <Textarea
                value={serviceDialog.data.description || ""}
                onChange={(event) => setServiceDialog((state) => ({ ...state, data: { ...state.data, description: event.target.value } }))}
                data-testid="input-service-description"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>價格</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={serviceDialog.data.price ?? 0}
                  onChange={(event) => setServiceDialog((state) => ({ ...state, data: { ...state.data, price: Number(event.target.value) } }))}
                  data-testid="input-service-price"
                />
                <p className="mt-1 text-xs text-muted-foreground">以一般顯示金額輸入；例如 TWD 1,200 請填 1200。</p>
              </div>
              <div>
                <Label>幣別</Label>
                <Input
                  value={serviceDialog.data.currency || "TWD"}
                  maxLength={3}
                  onChange={(event) => setServiceDialog((state) => ({ ...state, data: { ...state.data, currency: event.target.value } }))}
                  data-testid="input-service-currency"
                />
              </div>
            </div>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={serviceDialog.data.active !== false}
                onChange={(event) => setServiceDialog((state) => ({ ...state, data: { ...state.data, active: event.target.checked } }))}
              />
              <span className="text-sm font-medium">啟用此服務</span>
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setServiceDialog({ open: false, mode: "create", data: {} })}>取消</Button>
            <Button onClick={saveService} disabled={serviceSaving} data-testid="button-save-service">{serviceSaving ? "儲存中…" : "儲存服務"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function ManagedLink({ testId }: { testId: string }) {
  return (
    <div className="inline-flex flex-col items-start gap-1 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-left text-xs text-amber-900">
      <span className="inline-flex items-center gap-1 font-medium"><LockKeyhole className="h-3.5 w-3.5" />售價由統一價格管理</span>
      <a href="#commerce-pricing" className="font-bold text-primary underline-offset-2 hover:underline">前往統一價格管理</a>
      <Link href={STAFF_SALES_HREF} className="inline-flex items-center gap-1 font-bold text-primary underline-offset-2 hover:underline" data-testid={testId}>
        前往 AI 超級員工專屬設定<ExternalLink className="h-3 w-3" />
      </Link>
    </div>
  );
}
