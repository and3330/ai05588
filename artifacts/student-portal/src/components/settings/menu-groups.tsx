import React from "react";
import { Link } from "wouter";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export interface MenuItem {
  icon: React.ElementType;
  label: string;
  href?: string;
  onClick?: () => void;
  value?: React.ReactNode;
  iconColor?: string;
  iconBg?: string;
}

export interface MenuGroup {
  title: string;
  items: MenuItem[];
}

export function MenuGroups({ groups }: { groups: MenuGroup[] }) {
  return (
    <div className="space-y-6 mb-8">
      {groups.map((group, gIdx) => (
        <div key={gIdx}>
          <h3 className="text-sm font-semibold text-muted-foreground px-4 mb-3 font-display">
            {group.title}
          </h3>
          <div className="bg-card rounded-[1.5rem] shadow-sm border border-border/60 overflow-hidden">
            {group.items.map((item, iIdx) => {
              const isLast = iIdx === group.items.length - 1;
              const content = (
                <div className={cn(
                  "flex items-center gap-4 p-4 transition-colors hover:bg-muted/50 cursor-pointer",
                  !isLast && "border-b border-border/50"
                )}>
                  <div className={cn(
                    "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
                    item.iconBg || "bg-primary/10",
                    item.iconColor || "text-primary"
                  )}>
                    <item.icon className="w-5 h-5" />
                  </div>
                  <span className="flex-1 font-medium text-foreground text-sm sm:text-base">
                    {item.label}
                  </span>
                  {item.value && (
                    <span className="text-sm text-muted-foreground font-medium mr-1">
                      {item.value}
                    </span>
                  )}
                  <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0 opacity-50" />
                </div>
              );

              if (item.onClick) {
                return (
                  <button 
                    key={iIdx} 
                    onClick={item.onClick}
                    className="w-full text-left"
                  >
                    {content}
                  </button>
                );
              }

              return (
                <Link key={iIdx} href={item.href || "#"} className="block w-full">
                  {content}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
