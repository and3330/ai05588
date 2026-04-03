import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");
  const isHome = window.location.pathname === basePath || window.location.pathname === basePath + "/";

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 50);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const homeHref = (hash: string) => isHome ? hash : `${basePath}/${hash}`;

  return (
    <>
      <motion.header
        initial={{ y: -100 }}
        animate={{ y: 0 }}
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          scrolled ? "bg-background/80 backdrop-blur-md border-b border-border py-4" : "bg-transparent py-6"
        }`}
      >
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between">
          <a href={basePath + "/"} className="flex items-center gap-2">
            <img src={basePath + "/logo-nobg.png"} alt="Nocoding AI 大學" className="w-9 h-9 object-contain" />
            <span className="text-xl font-black tracking-tight">Nocoding <span className="text-primary">AI</span> 大學</span>
          </a>

          <nav className="hidden md:flex items-center gap-8">
            <a href={homeHref("#preview")} className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">課程內容</a>
            <a href={homeHref("#instructor")} className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">講師介紹</a>
            <a href={homeHref("#testimonials")} className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">學員見證</a>
            <a href={`${basePath}/services`} className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">開發服務</a>
          </nav>

          <div className="flex items-center gap-3">
            <a
              href={homeHref("#register")}
              className="hidden sm:inline-block px-5 py-2.5 rounded-full font-semibold text-sm bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer"
            >
              免費報名
            </a>
            <button
              onClick={() => setMobileOpen(true)}
              className="md:hidden p-2 rounded-lg hover:bg-muted transition-colors"
              aria-label="開啟選單"
            >
              <Menu className="w-5 h-5 text-foreground" />
            </button>
          </div>
        </div>
      </motion.header>

      {mobileOpen && (
        <div className="fixed inset-0 z-[100] md:hidden">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            className="absolute top-0 right-0 w-72 h-full bg-background border-l border-border shadow-2xl p-6"
          >
            <div className="flex items-center justify-between mb-8">
              <span className="font-bold text-foreground">選單</span>
              <button onClick={() => setMobileOpen(false)} className="p-2 rounded-lg hover:bg-muted transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex flex-col gap-4">
              <a onClick={() => setMobileOpen(false)} href={homeHref("#preview")} className="text-base font-medium text-foreground hover:text-primary transition-colors py-2">課程內容</a>
              <a onClick={() => setMobileOpen(false)} href={homeHref("#instructor")} className="text-base font-medium text-foreground hover:text-primary transition-colors py-2">講師介紹</a>
              <a onClick={() => setMobileOpen(false)} href={homeHref("#testimonials")} className="text-base font-medium text-foreground hover:text-primary transition-colors py-2">學員見證</a>
              <a onClick={() => setMobileOpen(false)} href={`${basePath}/services`} className="text-base font-medium text-foreground hover:text-primary transition-colors py-2">開發服務</a>
              <hr className="border-border" />
              <a
                href={homeHref("#register")}
                onClick={() => setMobileOpen(false)}
                className="inline-flex items-center justify-center px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:bg-primary/90 transition-colors"
              >
                免費報名
              </a>
            </nav>
          </motion.div>
        </div>
      )}
    </>
  );
}
