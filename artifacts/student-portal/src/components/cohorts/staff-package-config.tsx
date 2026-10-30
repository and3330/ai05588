import { Link } from "wouter";
import { Package, ExternalLink } from "lucide-react";

/** 舊主理人套裝價格表單已移除；售價統一在「銷售方案」頁的統一價格管理設定。 */
export function StaffPackageConfig() {
  return (
    <section aria-labelledby="staff-pkg-h" className="rounded-2xl border border-border bg-card p-5" data-testid="panel-staff-packages">
      <h2 id="staff-pkg-h" className="flex items-center gap-2 text-lg font-bold"><Package className="h-5 w-5 text-primary" aria-hidden />AI 超級主理人套裝價格</h2>
      <p className="mt-1 text-sm text-muted-foreground">新客價、實體／直播舊生價與上架狀態已集中到統一價格管理，此處不再提供編輯。</p>
      <Link href="/admin/products#commerce-pricing" className="mt-3 inline-flex items-center gap-1.5 text-sm font-bold text-primary underline-offset-2 hover:underline" data-testid="link-central-pricing">前往統一價格管理<ExternalLink className="h-3.5 w-3.5" aria-hidden /></Link>
    </section>
  );
}
