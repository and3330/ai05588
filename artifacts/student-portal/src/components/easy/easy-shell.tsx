import React from "react";
import { Link, useLocation } from "wouter";
import { BookOpen, ChevronLeft, Home, User } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TextSize } from "@/lib/easy-mode";

const TABS = [
  { href: "/dashboard", label: "首頁", icon: Home, match: ["/dashboard"] },
  { href: "/my-courses", label: "課程", icon: BookOpen, match: ["/my-courses", "/courses", "/lessons", "/assignments", "/cohort-replays"] },
  { href: "/settings", label: "我的", icon: User, match: ["/settings"] },
];

/**
 * Frame of 簡易版. Pages made for it are one narrow column; every other student page is shown as it is,
 * enlarged through the root font size (index.css, html[data-easy]), with a way back to the home page.
 */
export function EasyShell({ size, easyPage, children }: { size: TextSize; easyPage: boolean; children: React.ReactNode }) {
  const [location] = useLocation();
  React.useLayoutEffect(() => {
    document.documentElement.dataset.easy = size;
    return () => { delete document.documentElement.dataset.easy; };
  }, [size]);
  React.useEffect(() => { window.scrollTo(0, 0); }, [location]);
  const active = (paths: string[]) => paths.some((path) => location === path || location.startsWith(`${path}/`));
  const hasOwnWayBack = TABS.some((tab) => tab.href === location) || location.startsWith("/lessons/");

  return (
    <div className="min-h-screen bg-background font-sans text-foreground" data-testid="easy-shell">
      <main className={cn("mx-auto px-4 pt-5 pb-[calc(6rem+env(safe-area-inset-bottom))]", easyPage ? "max-w-[30rem]" : "max-w-5xl")}>
        {!hasOwnWayBack && (
          <Link href="/dashboard" data-testid="link-easy-home"
            className="mb-4 inline-flex min-h-[2.6rem] items-center gap-1 rounded-xl bg-primary/10 py-1 pl-2 pr-4 text-base font-black text-primary">
            <ChevronLeft className="h-7 w-7" aria-hidden />回首頁
          </Link>
        )}
        {children}
      </main>
      <nav aria-label="主選單" className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-border bg-card pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto grid max-w-[30rem] grid-cols-3">
          {TABS.map((tab) => {
            const on = active(tab.match);
            return (
              <Link key={tab.href} href={tab.href} aria-current={on ? "page" : undefined} data-testid={`easy-tab-${tab.href.slice(1)}`}
                className={cn("flex min-h-[3.9rem] flex-col items-center justify-center gap-0.5 border-t-[5px] text-base leading-tight",
                  on ? "border-primary font-black text-primary" : "border-transparent font-bold text-foreground/70")}>
                <tab.icon className="h-7 w-7" aria-hidden />{tab.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
