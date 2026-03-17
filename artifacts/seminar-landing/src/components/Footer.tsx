import { Sparkles } from "lucide-react";

export function Footer() {
  return (
    <footer className="bg-background py-12 border-t border-border">
      <div className="container mx-auto px-4">
        <div className="flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary" />
            <span className="text-xl font-black tracking-tight text-foreground">Vibe<span className="text-primary">Code</span> 學院</span>
          </div>
          
          <div className="flex gap-6">
            <a href="#" className="text-muted-foreground hover:text-foreground transition-colors">服務條款</a>
            <a href="#" className="text-muted-foreground hover:text-foreground transition-colors">隱私權政策</a>
            <a href="#" className="text-muted-foreground hover:text-foreground transition-colors">聯絡我們</a>
          </div>
        </div>
        
        <div className="mt-8 pt-8 border-t border-border/50 text-center md:text-left flex flex-col md:flex-row justify-between text-sm text-muted-foreground">
          <p>© {new Date().getFullYear()} Vibe Code AI 學院. All rights reserved.</p>
          <p className="mt-2 md:mt-0">用 AI 賦能每一個創意</p>
        </div>
      </div>
    </footer>
  );
}
