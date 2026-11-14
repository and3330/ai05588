import { motion } from "framer-motion";
import { useEffect, useState, type ReactNode } from "react";
import { Menu, X } from "lucide-react";
import { CourseNav } from "./CourseNav";

/** `actions` are extra controls shown at the right of the bar, before the menu button. */
export function Navbar({ actions }: { actions?: ReactNode } = {}) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 50);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);


  return (
    <>
      <motion.header
        initial={{ y: -100 }}
        animate={{ y: 0 }}
        style={{ top: "var(--price-banner-h, 0px)" }}
        className={`fixed left-0 right-0 z-50 transition-all duration-300 ${
          scrolled ? "bg-background/80 backdrop-blur-md border-b border-border py-4" : "bg-transparent py-6"
        }`}
      >
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between">
          <a href={basePath + "/"} className="flex items-center gap-2 whitespace-nowrap">
            <img src={basePath + "/logo-nobg.png"} alt="AI大學|AI University" className="w-9 h-9 object-contain" />
            <span className="text-xl font-black tracking-tight"><span className="text-primary">AI</span>大學|AI University</span>
          </a>

          <nav aria-label="主選單" className="hidden xl:flex items-center gap-5 whitespace-nowrap">
            <CourseNav basePath={basePath} />
            <a href="/articles" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">AI 知識庫</a>
            <a href={`${basePath}/showcase`} className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">學員作品區</a>
            <a href={`${basePath}/ai-upgrade`} className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">AI產業升級</a>
            <a href={`${basePath}/ai-team`} className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">AI員工配置</a>
            <a href={`${basePath}/services`} className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">開發服務</a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            {actions}
            <button
              onClick={() => setMobileOpen(true)}
              className="xl:hidden p-2 rounded-lg hover:bg-muted transition-colors"
              aria-label="開啟選單"
            >
              <Menu className="w-5 h-5 text-foreground" />
            </button>
          </div>
        </div>
      </motion.header>
      {mobileOpen && (
        <div className="fixed inset-0 z-[100] xl:hidden">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            className="absolute top-0 right-0 w-72 h-full overflow-y-auto bg-background border-l border-border shadow-2xl p-6"
          >
            <div className="flex items-center justify-between mb-8">
              <span className="font-bold text-foreground">選單</span>
              <button aria-label="關閉選單" onClick={() => setMobileOpen(false)} className="p-2 rounded-lg hover:bg-muted transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex flex-col gap-4">
              <CourseNav basePath={basePath} mobile onNavigate={() => setMobileOpen(false)} />
              <a onClick={() => setMobileOpen(false)} href="/articles" className="text-base font-medium text-foreground hover:text-primary transition-colors py-2 rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">AI 知識庫</a>
              <a onClick={() => setMobileOpen(false)} href={`${basePath}/showcase`} className="text-base font-medium text-foreground hover:text-primary transition-colors py-2">學員作品區</a>
              <a onClick={() => setMobileOpen(false)} href={`${basePath}/ai-upgrade`} className="text-base font-medium text-foreground hover:text-primary transition-colors py-2">AI產業升級</a>
              <a onClick={() => setMobileOpen(false)} href={`${basePath}/ai-team`} className="text-base font-medium text-foreground hover:text-primary transition-colors py-2">AI員工配置</a>
              <a onClick={() => setMobileOpen(false)} href={`${basePath}/services`} className="text-base font-medium text-foreground hover:text-primary transition-colors py-2">開發服務</a>
            </nav>
          </motion.div>
        </div>
      )}
    </>
  );
}
