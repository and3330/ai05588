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
import { MONTHLY_LIVE_SALE_PATH, STAFF_SALES_HREF, courseWorkspaceHref, isManagedPlanCode, isManagedProductSlug } from "@/lib/course-center";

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
  includesPhysicalClass: boolean;
  seatDeliveryMode?: "physical" | "live" | null;
  allowPhysicalAddon: boolean;
  paidCount: number;
  courseAccessLevels?: CourseAccessLevelMapping[];
  allowedServiceIds?: number[];
  dependencies?: PlanDependencies;
};

type PlanDependencies = {
  purchaseCount: number; orderCount: number; bundleCount: number; registrationCount: number;
  seatCount: number; entitlementCount: number; pendingCount: number; legacyUnsnapshottedCount: number;
  hasReferences: boolean; rightsLocked: boolean;
};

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

type DualCourseOffer = { enabled: boolean; discountTwd: number };

function parseDualCourseOffer(data: unknown): DualCourseOffer {
  const offer = data as Partial<DualCourseOffer> | null;
  if (!offer || typeof offer.enabled !== "boolean" || typeof offer.discountTwd !== "number"
    || !Number.isSafeInteger(offer.discountTwd) || offer.discountTwd < 0) {
    throw new Error("雙課優惠設定格式不正確：啟用狀態須為布林值，折扣須為 0 以上的 TWD 整數。");
  }
  return { enabled: offer.enabled, discountTwd: offer.discountTwd };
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

export default function AdminProducts({ scopeCourseSlug, embedded = false }: { scopeCourseSlug?: string; embedded?: boolean } = {}) {
  const { toast } = useToast();
  const search = useSearch();
  const [, setLocation] = useLocation();
  const urlCourse = React.useMemo(() => new URLSearchParams(search).get("course") || "", [search]);
  const scope = embedded ? (scopeCourseSlug || "") : urlCourse;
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
  const [dualCourseLoading, setDualCourseLoading] = useState(true);
  const [dualCourseSaving, setDualCourseSaving] = useState(false);
  const [dualCourseError, setDualCourseError] = useState("");
  const [dualCourseSaved, setDualCourseSaved] = useState(false);

  const [productDialog, setProductDialog] = useState<{ open: boolean; mode: "create" | "edit"; data: Partial<Product> & { id?: number } }>({
    open: false, mode: "create", data: {},
  });

  const [planDialog, setPlanDialog] = useState<{ open: boolean; mode: "create" | "edit"; productId: number; data: Partial<Plan> & { id?: number; featuresText?: string; grantsText?: string; accessLevelsTouched?: boolean; physicalClassError?: string; saveError?: string } }>({
    open: false, mode: "create", productId: 0, data: { includesPhysicalClass: false, allowPhysicalAddon: true },
  });
  const planProductCurrency = products.find((product) => product.id === planDialog.productId)?.currency?.trim().toUpperCase();
  const canIncludePhysicalClass = planProductCurrency === "TWD";
  const rightsLocked = planDialog.mode === "edit" && !!planDialog.data.dependencies?.rightsLocked;
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [planNotice, setPlanNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [accessLevelOptions, setAccessLevelOptions] = useState<Record<number, CourseAccessLevelOption[]>>({});
  const [accessLevelsLoading, setAccessLevelsLoading] = useState(false);
  const [accessLevelsError, setAccessLevelsError] = useState<string | null>(null);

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
    setDualCourseSaving(true);
    setDualCourseError("");
    try {
      const response = await fetch("/api/admin/dual-course-offer", {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: dualCourseEnabled, discountTwd }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.message || `儲存雙課優惠失敗（HTTP ${response.status}）`);
      const offer = parseDualCourseOffer(data);
      setDualCourseOffer(offer);
      setDualCourseEnabled(offer.enabled);
      setDualCourseDiscount(String(offer.discountTwd));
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
    setPlanDialog({ open: true, mode: "create", productId, data: { code: "", title: "", price: 0, sortOrder: 100, isActive: true, includesPhysicalClass: false, allowPhysicalAddon: true, featuresText: "", grantsText: scope || "", allowedServiceIds: [] } });
  }
  function openEditPlan(plan: Plan) {
    setPlanDialog({
      open: true, mode: "edit", productId: plan.productId,
      data: {
        ...plan,
        includesPhysicalClass: plan.includesPhysicalClass ?? false,
        allowPhysicalAddon: plan.allowPhysicalAddon ?? true,
        featuresText: (plan.features || []).join("\n"),
        grantsText: (plan.grantsCourseCodes || []).join(","),
        accessLevelsTouched: false,
      },
    });
  }

  async function savePlan() {
    const d = planDialog.data;
    if (d.includesPhysicalClass && !canIncludePhysicalClass) {
      const physicalClassError = "包含實體課的方案僅支援 TWD 幣別，請先將產品幣別設為 TWD，或取消「方案包含實體課」。";
      setPlanDialog((s) => ({ ...s, data: { ...s.data, physicalClassError } }));
      toast({ title: "無法儲存", description: physicalClassError, variant: "destructive" });
      return;
    }
    const grantsCourseCodes = (d.grantsText || "").split(",").map((s) => s.trim()).filter(Boolean);
    if (d.seatDeliveryMode && !rightsLocked) {
      const seatError = !canIncludePhysicalClass ? "選課券方案僅支援 TWD 幣別。"
        : !d.includesPhysicalClass ? "選課券方案必須勾選「方案包含課程」。"
        : grantsCourseCodes.length !== 1 ? "選課券方案必須剛好授課一個 course code。" : null;
      if (seatError) {
        setPlanDialog((s) => ({ ...s, data: { ...s.data, physicalClassError: seatError } }));
        toast({ title: "無法儲存", description: seatError, variant: "destructive" });
        return;
      }
    }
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
      includesPhysicalClass: !!d.includesPhysicalClass,
      allowPhysicalAddon: d.allowPhysicalAddon ?? true,
    };
    // Only send seatDeliveryMode when not locked; locked plans keep their snapshot.
    if (!rightsLocked) body.seatDeliveryMode = d.seatDeliveryMode ?? null;
    // Leave existing legacy plans untouched unless an admin explicitly chooses
    // or clears an access level. This avoids any automatic old-plan remapping.
    if (mappings.length > 0 || d.accessLevelsTouched) body.courseAccessLevels = mappings;
    try {
      const r = planDialog.mode === "create"
        ? await fetch(`/api/admin/products/${planDialog.productId}/plans`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
        : await fetch(`/api/admin/plans/${d.id}`, { method: "PUT", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const savedPlan = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(savedPlan.message || "儲存方案失敗");
      const planId = planDialog.mode === "edit" ? d.id : savedPlan.id;
      if (!Number.isInteger(planId)) throw new Error("方案已儲存，但找不到方案編號，無法設定可加購服務");
      const mappingResponse = await fetch(`/api/admin/plans/${planId}/services`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ allowedServiceIds: d.allowedServiceIds || [] }),
      });
      const mappingData = await mappingResponse.json().catch(() => ({}));
      if (!mappingResponse.ok) throw new Error(mappingData.message || "方案已儲存，但加購服務設定失敗");
      toast({ title: "已儲存" });
      setPlanDialog({ open: false, mode: "create", productId: 0, data: {} });
      load();
    } catch (e: any) {
      setPlanDialog((s) => ({ ...s, data: { ...s.data, saveError: e.message } }));
      toast({ title: "錯誤", description: e.message, variant: "destructive" });
    }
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
      <div className={embedded ? "space-y-6" : "p-6 space-y-6"}>
        {!embedded && (
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              {scope && (
                <Link href={courseWorkspaceHref(scope, "sales")} className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-primary" data-testid="link-back-course-workspace">
                  <ArrowLeft className="h-4 w-4" />返回課程工作區
                </Link>
              )}
              <h1 className="text-2xl font-bold">方案與套裝</h1>
              <p className="text-sm text-muted-foreground mt-1">跨課程的銷售總覽。所有訂單的 plan_code 都對應到這裡的方案；與課程中心「方案與售價」使用同一份資料與表單。</p>
              <p className="mt-1 text-xs text-muted-foreground">相依數量彼此重疊（同一筆購買可能同時計入訂單與權益），請勿加總視為不重複人數。<Link href="/admin/crowdfunding" className="ml-1 font-medium text-primary underline-offset-2 hover:underline" data-testid="link-legacy-crowdfunding-history">檢視舊版募資資料（唯讀）</Link></p>
            </div>
            <Button onClick={openCreateProduct} data-testid="button-create-product">新增產品</Button>
          </div>
        )}
        {planNotice && (
          <div role={planNotice.kind === "error" ? "alert" : "status"} className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm ${planNotice.kind === "error" ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-900"}`} data-testid="plan-action-notice">
            <span>{planNotice.text}</span>
            <button type="button" onClick={() => setPlanNotice(null)} className="text-xs underline" aria-label="關閉通知">關閉</button>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-muted/30 px-4 py-3" data-testid="panel-product-filter">
          {embedded ? (
            <p className="text-sm text-muted-foreground">只顯示授課給此課程的方案。新增方案時會預先帶入此課程代碼，儲存前仍可調整。</p>
          ) : (
            <>
              <Label htmlFor="product-course-filter" className="text-sm">依授課課程篩選</Label>
              <select id="product-course-filter" value={scope} onChange={(e) => setUrlCourse(e.target.value)} className="h-9 rounded-md border border-input bg-background px-2 text-sm" data-testid="select-product-course-filter">
                <option value="">全部課程</option>
                {courses.map((c) => <option key={c.id} value={c.slug}>{c.title}（{c.slug}）</option>)}
                {scope && !courses.some((c) => c.slug === scope) && <option value={scope}>{scope}</option>}
              </select>
              {scope && <Button variant="ghost" size="sm" onClick={() => setUrlCourse("")} data-testid="button-clear-product-filter">清除篩選</Button>}
            </>
          )}
          {embedded && <Button size="sm" variant="outline" onClick={openCreateProduct} className="ml-auto" data-testid="button-create-product">新增產品</Button>}
        </div>

        {!embedded && (<>
        <Card data-testid="dual-course-offer-section">
          <CardHeader>
            <CardTitle className="text-lg">雙課合購優惠</CardTitle>
            <p id="dual-course-offer-help" className="mt-1 text-sm text-muted-foreground">
              同一筆訂單同時購買 vibecoding ＋ ai-video 時，整筆訂單只折抵一次，不按課程或品項重複折抵，且不可與合作夥伴優惠碼疊加。
              線上課與包含實體課的售價仍由各自方案管理；此設定只調整合購折扣，不會改動產品或方案價格。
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
                  <Label htmlFor="dual-course-offer-enabled">啟用雙課合購優惠</Label>
                </div>
                <div className="max-w-sm space-y-2">
                  <Label htmlFor="dual-course-offer-discount">每筆訂單折扣金額（TWD 元）</Label>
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

        {loading ? <div className="h-32 rounded-xl bg-muted animate-pulse" aria-label="讀取中" /> : visibleProducts.length === 0 ? <Card><CardContent className="p-6 text-muted-foreground" data-testid="text-products-empty">{scope ? "目前沒有授課給此課程的方案。可在既有產品下新增方案，系統不會自動建立。" : "尚無產品，請先新增。"}</CardContent></Card> : visibleProducts.map((p) => (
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
                  {p.isActive ? "停用產品" : "啟用產品"}
                </Button>
                <Button variant="outline" size="sm" onClick={() => openEditProduct(p)} data-testid={`button-edit-product-${p.id}`}>編輯產品</Button>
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
                      <th className="text-left p-2">授課</th>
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
                        <td className="p-2 text-right">{p.currency} {pl.price.toLocaleString()}</td>
                        <td className="p-2 text-right text-muted-foreground">{pl.originalPrice ? `${p.currency} ${pl.originalPrice.toLocaleString()}` : "—"}</td>
                        <td className="p-2 text-center">{pl.isActive ? "啟用" : "—"}</td>
                        <td className="p-2 text-right">{pl.paidCount}</td>
                        <td className="p-2 text-xs">{(pl.grantsCourseCodes || []).join(", ")}</td>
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
                          <Button variant={pl.isActive ? "outline" : "default"} size="sm" onClick={() => togglePlanActive(pl)} data-testid={`button-toggle-plan-active-${pl.id}`}>
                            {pl.isActive ? "停用" : "啟用"}
                          </Button>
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
            <div className="rounded-lg border border-border bg-muted/20 p-3 space-y-2">
              <div className="flex items-center gap-2">
                <input
                  id="plan-includes-physical-class"
                  type="checkbox"
                  checked={!!planDialog.data.includesPhysicalClass}
                  disabled={rightsLocked || (!canIncludePhysicalClass && !planDialog.data.includesPhysicalClass)}
                  aria-describedby="plan-includes-physical-class-help"
                  onChange={(e) => {
                    const checked = e.target.checked;
                    if (checked && !canIncludePhysicalClass) return;
                    setPlanDialog((s) => ({ ...s, data: { ...s.data, includesPhysicalClass: checked, seatDeliveryMode: checked ? s.data.seatDeliveryMode : null, physicalClassError: undefined } }));
                  }}
                  data-testid="checkbox-plan-includes-physical-class"
                />
                <Label htmlFor="plan-includes-physical-class">方案包含課程（實體或直播）</Label>
              </div>
              <p id="plan-includes-physical-class-help" className="text-xs leading-relaxed text-muted-foreground">
                {planDialog.data.seatDeliveryMode ? "方案價格已含一張選課券，結帳不選日期，學員付款後到學員後台自行選梯次。" : "方案價格已含實體課，學員結帳須選擇梯次，不會另加實體課費用"}
              </p>
              <div className="grid gap-1 sm:grid-cols-[auto_1fr] sm:items-center sm:gap-3">
                <Label htmlFor="plan-seat-delivery-mode">選課券</Label>
                <select
                  id="plan-seat-delivery-mode"
                  value={planDialog.data.seatDeliveryMode ?? ""}
                  disabled={rightsLocked || !canIncludePhysicalClass}
                  aria-describedby="plan-seat-delivery-mode-help"
                  onChange={(e) => {
                    const v = e.target.value === "physical" || e.target.value === "live" ? e.target.value : null;
                    setPlanDialog((s) => ({ ...s, data: { ...s.data, seatDeliveryMode: v, includesPhysicalClass: v ? true : s.data.includesPhysicalClass, physicalClassError: undefined } }));
                  }}
                  className="h-9 rounded-md border border-input bg-background px-2 text-sm disabled:opacity-60"
                  data-testid="select-plan-seat-delivery-mode"
                >
                  <option value="">選課券：無</option>
                  <option value="physical">選課券：實體</option>
                  <option value="live">選課券：直播</option>
                </select>
              </div>
              <p id="plan-seat-delivery-mode-help" className="text-xs leading-relaxed text-muted-foreground" data-testid="text-plan-seat-mode-help">
                {rightsLocked
                  ? "此方案已有訂單或權益紀錄，授課方式已鎖定，不可修改選課券設定。"
                  : planDialog.data.seatDeliveryMode
                    ? `付款後發一張${planDialog.data.seatDeliveryMode === "live" ? "直播" : "實體"}選課券（效期一年）。需勾選包含課程、剛好一個授課 course code、TWD 幣別。${selectedGrantCodes.length !== 1 ? `目前授課 ${selectedGrantCodes.length} 個 course code，請調整為一個。` : ""}`
                    : "不發選課券：依上方設定在結帳時選梯次或加購。"}
              </p>
              <div className="flex items-center gap-2">
                <input
                  id="plan-allow-physical-addon"
                  type="checkbox"
                  checked={planDialog.data.allowPhysicalAddon ?? true}
                  disabled={rightsLocked || !!planDialog.data.includesPhysicalClass || !canIncludePhysicalClass}
                  aria-describedby="plan-allow-physical-addon-help"
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setPlanDialog((s) => ({ ...s, data: { ...s.data, allowPhysicalAddon: checked } }));
                  }}
                  data-testid="checkbox-plan-allow-physical-addon"
                />
                <Label htmlFor="plan-allow-physical-addon">允許加購實體課</Label>
              </div>
              <p id="plan-allow-physical-addon-help" className="text-xs leading-relaxed text-muted-foreground" data-testid="text-plan-allow-physical-addon-help">
                {planDialog.data.includesPhysicalClass
                  ? "此方案已包含實體課，不另收費；加購設定暫不適用，取消包含後會恢復原設定。即使關閉加購也不會移除已包含的實體課。"
                  : !canIncludePhysicalClass
                    ? "實體課加購僅支援 TWD 幣別；目前保留此設定，但不開放加購。"
                    : planDialog.data.allowPhysicalAddon === false
                      ? "此方案不開放加購實體課，結帳僅購買線上課。既有實體課報名不受影響。"
                      : "此方案結帳可選擇加購實體課，費用依梯次的新生價計算；已擁有該課程權限的學員依舊生價計算。"}
              </p>
              {!canIncludePhysicalClass && <p className="text-xs text-amber-700">包含實體課僅支援 TWD 幣別，請先將產品幣別設為 TWD；已勾選的方案可取消勾選。</p>}
              {planDialog.data.physicalClassError && <p role="alert" className="text-xs text-destructive" data-testid="plan-physical-class-error">{planDialog.data.physicalClassError}</p>}
            </div>
            <div><Label>徽章 (badge)</Label><Input value={planDialog.data.badge || ""} onChange={(e) => setPlanDialog((s) => ({ ...s, data: { ...s.data, badge: e.target.value } }))} placeholder="最划算" /></div>
            <div><Label>特色（每行一項）</Label><Textarea rows={4} value={planDialog.data.featuresText || ""} onChange={(e) => setPlanDialog((s) => ({ ...s, data: { ...s.data, featuresText: e.target.value } }))} /></div>
            {rightsLocked && (
              <div role="note" className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900" data-testid="notice-plan-rights-locked">
                <LockKeyhole className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <span>此方案已有購買、報名或權益紀錄，授課課程、課程權限等級、包含實體課與加購實體課設定已鎖定。如需不同權益，請新增方案並停用或封存此方案。售價、標題、排序與啟用狀態仍可修改。</span>
              </div>
            )}
            <div><Label htmlFor="plan-grants-text">授課 course code（逗號分隔）</Label><Input id="plan-grants-text" data-testid="input-plan-grants" disabled={rightsLocked} value={planDialog.data.grantsText || ""} onChange={(e) => setPlanDialog((s) => ({ ...s, data: { ...s.data, grantsText: e.target.value } }))} placeholder="ai-video, vibecoding" /></div>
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
                          disabled={rightsLocked || accessLevelsLoading || !!accessLevelsError}
                          aria-label={`${course.title} 權限等級`}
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
            <div className="rounded-lg border border-border bg-muted/20 p-3 space-y-2">
              <div>
                <Label>方案可加購項目（選填）</Label>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  勾選後，學員僅能在這個課程方案的結帳頁加購所選服務。此設定不影響既有學員、課程權限或獨立服務購買。
                </p>
              </div>
              {servicesLoading ? (
                <p className="text-xs text-muted-foreground">讀取可加購服務中…</p>
              ) : services.filter((service) => service.active).length === 0 ? (
                <p className="text-xs text-muted-foreground">沒有啟用中的加購服務。請先在上方服務目錄建立並啟用服務。</p>
              ) : (
                <div className="space-y-2">
                  {services.filter((service) => service.active).map((service) => {
                    const checked = (planDialog.data.allowedServiceIds || []).includes(service.id);
                    return (
                      <label key={service.id} className="flex cursor-pointer items-start gap-2 rounded-md bg-background p-2 text-sm">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(event) => setPlanDialog((state) => {
                            const current = state.data.allowedServiceIds || [];
                            const allowedServiceIds = event.target.checked
                              ? [...current, service.id]
                              : current.filter((id) => id !== service.id);
                            return { ...state, data: { ...state.data, allowedServiceIds } };
                          })}
                          data-testid={`checkbox-plan-service-${service.id}`}
                        />
                        <span>
                          <span className="font-medium">{service.name}</span>
                          <span className="ml-2 text-xs text-muted-foreground">{formatServiceMoney(service.price, service.currency)}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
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
            {planDialog.data.saveError && <p role="alert" className="w-full rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive" data-testid="plan-save-error">{planDialog.data.saveError}</p>}
            <Button onClick={savePlan} data-testid="button-save-plan">儲存</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
      <span className="inline-flex items-center gap-1 font-medium"><LockKeyhole className="h-3.5 w-3.5" />由課程銷售設定管理</span>
      <Link href={STAFF_SALES_HREF} className="inline-flex items-center gap-1 font-bold text-primary underline-offset-2 hover:underline" data-testid={testId}>
        前往 AI 超級主理人「方案與售價」<ExternalLink className="h-3 w-3" />
      </Link>
    </div>
  );
}
