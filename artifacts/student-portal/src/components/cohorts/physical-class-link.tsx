import { Link } from "wouter";
import { MapPin } from "lucide-react";
import { cn } from "@/lib/utils";

/** Entry point from an enrolled online course to add a physical class. Never re-charges the online course. */
export function PhysicalClassLink({ courseSlug, className, variant = "chip" }: { courseSlug: string; className?: string; variant?: "chip" | "banner" }) {
  const href = `/my-cohorts?courseSlug=${encodeURIComponent(courseSlug)}`;
  if (variant === "banner") {
    return (
      <Link href={href} className={cn("flex items-center gap-3 rounded-2xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm hover:bg-primary/10 transition-colors", className)}>
        <MapPin className="w-5 h-5 text-primary shrink-0" />
        <span className="flex-1">
          <b className="text-foreground">加報實體課</b>
          <span className="block text-xs text-muted-foreground">已購線上課程不會重複收費，只需支付實體課費用。</span>
        </span>
        <span className="text-xs font-bold text-primary">查看梯次</span>
      </Link>
    );
  }
  return (
    <Link href={href} className={cn("inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:underline", className)}>
      <MapPin className="w-3 h-3" /> 加報實體課
    </Link>
  );
}
