export function Footer() {
  return (
    <footer className="bg-background py-12 border-t border-border">
      <div className="container mx-auto px-4">
        <div className="flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-2 whitespace-nowrap">
            <img src="/logo-nobg.png" alt="AI大學|AI University" className="w-8 h-8 object-contain" />
            <span className="text-xl font-black tracking-tight text-foreground"><span className="text-primary">AI</span>大學|AI University</span>
          </div>
          
          <div className="flex gap-6">
            <a href={`${import.meta.env.BASE_URL}terms`} className="text-muted-foreground hover:text-foreground transition-colors">服務條款</a>
            <a href={`${import.meta.env.BASE_URL}privacy`} className="text-muted-foreground hover:text-foreground transition-colors">隱私權政策</a>
            <a href="https://lin.ee/xTi1XBz" target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-foreground transition-colors">LINE 聯絡</a>
            <a href="https://wa.me/85251648207" target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-foreground transition-colors">WhatsApp</a>
            <a href="/student-portal/login" className="text-xs text-muted-foreground/60 hover:text-muted-foreground transition-colors">學員後台</a>
          </div>
        </div>
        
        <div className="mt-8 pt-8 border-t border-border/50 text-center md:text-left flex flex-col md:flex-row justify-between text-sm text-muted-foreground">
          <p>© {new Date().getFullYear()} AI大學|AI University 版權所有</p>
          <p className="mt-2 md:mt-0">用 AI 賦能每一個創意</p>
        </div>
      </div>
    </footer>
  );
}
