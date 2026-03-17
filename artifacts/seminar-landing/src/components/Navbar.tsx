import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";
import { useEffect, useState } from "react";

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 50);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const scrollToRegister = () => {
    document.getElementById("register")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <motion.header
      initial={{ y: -100 }}
      animate={{ y: 0 }}
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled ? "bg-background/80 backdrop-blur-md border-b border-border py-4" : "bg-transparent py-6"
      }`}
    >
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-lg bg-gradient-to-br from-primary to-accent">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <span className="text-xl font-black tracking-tight">Nocoding <span className="text-primary">AI</span> 大學</span>
        </div>
        
        <nav className="hidden md:flex items-center gap-8">
          <a href="#preview" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">課程內容</a>
          <a href="#instructor" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">講師介紹</a>
          <a href="#testimonials" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">學員見證</a>
        </nav>

        <button 
          onClick={scrollToRegister}
          className="px-5 py-2.5 rounded-full font-semibold text-sm bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm transition-all duration-200 hover:scale-105 active:scale-95"
        >
          免費報名
        </button>
      </div>
    </motion.header>
  );
}
