import { Link, useLocation, useSearch } from "wouter";
import { Info } from "lucide-react";
import { cn } from "@/lib/utils";
import { findAdminChild, sectionChildHref, visibleChildren, type AdminRole } from "@/lib/admin-nav";

/** Shared section sub-navigation rendered once by SidebarLayout above admin pages. */
export function AdminSectionNav({ role }: { role: AdminRole }) {
  const [location] = useLocation();
  const search = useSearch();
  const hit = findAdminChild(location);
  if (!hit) return null;
  if (!hit.child.roles.includes(role)) return null;
  // 新建課後台打開某一門課時只留「所有課程」返回鍵。
  if (hit.child.href === "/student-new" && new URLSearchParams(search).has("course")) return null;
  const { group, section, child } = hit;
  const kids = visibleChildren(section, role);
  if (kids.length < 2 && !section.note) return null;

  return (
    <div className="mb-6 space-y-3" data-testid="admin-section-nav" data-section={section.id}>
      <p className="text-xs font-bold tracking-wider text-muted-foreground">
        {group.title}<span aria-hidden> / </span><span className="text-foreground">{section.label}</span>
      </p>
      {kids.length >= 2 && (
        <nav aria-label={`${section.label} 子選單`} className="flex gap-1 overflow-x-auto border-b border-border">
          {kids.map((k) => {
            const active = k.href === child.href;
            return (
              <Link
                key={k.href}
                href={sectionChildHref(section, k, search)}
                aria-current={active ? "page" : undefined}
                data-testid={`subnav-${k.href.replace(/\//g, "-").slice(1)}`}
                className={cn(
                  "relative shrink-0 rounded-t-lg px-4 py-2.5 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active ? "text-primary after:absolute after:inset-x-2 after:-bottom-px after:h-0.5 after:rounded-full after:bg-primary" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {k.label}
              </Link>
            );
          })}
        </nav>
      )}
      {section.note && (
        <p className="flex items-start gap-2 rounded-xl border border-primary/15 bg-primary/5 px-3 py-2 text-sm text-foreground/80" data-testid="admin-section-note">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
          {section.note}
        </p>
      )}
    </div>
  );
}
