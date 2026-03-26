import React from "react";
import { Link, useLocation } from "wouter";
import { useGetMe, useLogout, getGetMeQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { BookOpen, Settings, LogOut, Menu, X, Loader2, Sparkles, Award, Bot, ShieldCheck, Wand2, Coins, ClipboardList, FileCheck, Wrench, Users } from "lucide-react";
import { cn } from "@/lib/utils";

interface SidebarLayoutProps {
  children: React.ReactNode;
}

export function SidebarLayout({ children }: SidebarLayoutProps) {
  const [location, setLocation] = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);
  const queryClient = useQueryClient();
  
  const { data: user, isLoading, isError } = useGetMe({
    query: {
      queryKey: getGetMeQueryKey(),
      retry: false,
    },
  });
  
  const logoutMutation = useLogout({
    mutation: {
      onSuccess: () => {
        queryClient.removeQueries({ queryKey: getGetMeQueryKey() });
        setLocation("/login");
      }
    }
  });

  React.useEffect(() => {
    if (!isLoading && isError) {
      setLocation("/login");
    }
  }, [isLoading, isError, setLocation]);

  if (isLoading || !user) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-background">
        <Loader2 className="w-12 h-12 text-primary animate-spin mb-4" />
        <p className="text-muted-foreground font-medium animate-pulse">正在載入您的學習空間...</p>
      </div>
    );
  }

  const navItems = [
    { href: "/dashboard", label: "我的課程", icon: BookOpen },
    { href: "/tools", label: "AI 工具", icon: Wand2 },
    { href: "/results", label: "我的成果", icon: Award },
    { href: "/ai-chat", label: "AI 助教", icon: Bot },
    { href: "/ai-tools", label: "AI 創作工具", icon: Wand2 },
    { href: "/shared-tools", label: "AI 助手共享池", icon: Users },
    { href: "/settings", label: "個人設定", icon: Settings },
    ...(user.role === "admin"
      ? [
          { href: "/admin/lessons", label: "課程管理", icon: ShieldCheck },
          { href: "/admin/orders", label: "訂單管理", icon: ClipboardList },
          { href: "/admin/assignments", label: "作業審核", icon: FileCheck },
          { href: "/admin/all-tools", label: "AI 工具中心", icon: Wrench },
          { href: "/admin/ai-tools", label: "自訂工具編輯", icon: Wrench },
          { href: "/admin/shared-tools", label: "助手審核", icon: Sparkles },
        ]
      : []),
  ];

  const handleLogout = () => {
    logoutMutation.mutate();
  };

  const SidebarContent = () => (
    <>
      <div className="flex items-center gap-3 px-6 py-8">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center shadow-lg shadow-primary/30">
          <Sparkles className="w-5 h-5 text-white" />
        </div>
        <span className="font-display font-bold text-xl text-foreground">
          Nocoding AI 大學
        </span>
      </div>

      <div className="px-4 mb-4">
        <div className="p-4 rounded-2xl bg-primary/5 border border-primary/10">
          <p className="text-sm text-muted-foreground mb-1">歡迎回來，</p>
          <p className="font-bold text-foreground truncate">{user.name}</p>
        </div>
      </div>

      <div className="px-4 mb-6">
        <Link href="/topup">
          <div className="flex items-center justify-between p-3 rounded-xl bg-amber-50 border border-amber-200 cursor-pointer hover:bg-amber-100 transition-colors">
            <div className="flex items-center gap-2">
              <Coins className="w-4 h-4 text-amber-600" />
              <span className="text-sm font-bold text-amber-700">
                {user.credits ?? 0} 點積分
              </span>
            </div>
            <span className="text-xs font-bold text-amber-600 bg-amber-100 px-2 py-0.5 rounded-full">充值</span>
          </div>
        </Link>
      </div>

      <nav className="flex-1 px-4 space-y-2">
        {navItems.map((item) => {
          const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href + "/"));
          return (
            <Link key={item.href} href={item.href}>
              <span
                className={cn(
                  "flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-all duration-200 group cursor-pointer",
                  isActive 
                    ? "bg-primary text-primary-foreground shadow-md shadow-primary/20" 
                    : "text-muted-foreground hover:bg-primary/10 hover:text-primary"
                )}
                onClick={() => setIsMobileMenuOpen(false)}
              >
                <item.icon className={cn("w-5 h-5 transition-transform duration-200", !isActive && "group-hover:scale-110")} />
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 mt-auto">
        <button
          onClick={handleLogout}
          disabled={logoutMutation.isPending}
          className="flex w-full items-center gap-3 px-4 py-3 rounded-xl font-medium text-destructive/80 hover:bg-destructive/10 hover:text-destructive transition-all duration-200"
        >
          {logoutMutation.isPending ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <LogOut className="w-5 h-5" />
          )}
          登出系統
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-background flex flex-col md:flex-row font-sans">
      <div className="md:hidden flex items-center justify-between p-4 bg-white/80 backdrop-blur-md border-b border-border sticky top-0 z-40">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-secondary flex items-center justify-center">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <span className="font-display font-bold text-lg">AI 大學</span>
        </div>
        <button 
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          className="p-2 text-foreground/70 hover:bg-muted rounded-lg transition-colors"
        >
          {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="md:hidden fixed inset-0 top-[73px] bg-white z-30 flex flex-col"
          >
            <SidebarContent />
          </motion.div>
        )}
      </AnimatePresence>

      <div className="hidden md:flex w-72 flex-col bg-white border-r border-border/60 shadow-xl shadow-black/5 z-10">
        <SidebarContent />
      </div>

      <main className="flex-1 p-4 sm:p-6 lg:p-10 overflow-auto">
        <div className="max-w-5xl mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
}
