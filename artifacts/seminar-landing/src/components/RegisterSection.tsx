import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";
import { ArrowRight, Clock, Loader2, ShieldCheck } from "lucide-react";

export function RegisterSection() {
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    // Simulate network request
    setTimeout(() => {
      setIsSubmitting(false);
      toast({
        title: "報名成功！🎉",
        description: "我們已將說明會專屬連結寄至您的信箱，請留意查收。",
      });
      (e.target as HTMLFormElement).reset();
    }, 1500);
  };

  return (
    <section id="register" className="py-24 relative overflow-hidden">
      {/* Background styling */}
      <div className="absolute inset-0 bg-gradient-to-b from-background to-primary/10 z-0" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary/20 rounded-full blur-[120px] pointer-events-none z-0" />

      <div className="container mx-auto px-4 relative z-10">
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          className="max-w-4xl mx-auto glass-panel rounded-3xl p-8 md:p-12"
        >
          <div className="text-center mb-10">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-destructive/10 border border-destructive/20 text-destructive mb-6">
              <Clock className="w-4 h-4" />
              <span className="text-sm font-bold tracking-wide animate-pulse">最後倒數報名中</span>
            </div>
            <h2 className="text-3xl md:text-5xl font-black text-foreground mb-4">名額有限，立即免費報名！</h2>
            <p className="text-muted-foreground text-lg">
              下一場說明會即將額滿，目前僅剩 <span className="text-accent font-bold text-2xl px-1">12</span> 個免費名額
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5 max-w-md mx-auto">
            <div>
              <label htmlFor="name" className="block text-sm font-medium text-foreground mb-2">真實姓名</label>
              <input 
                id="name"
                type="text" 
                required
                className="w-full px-4 py-3 rounded-xl bg-background/50 border border-white/10 focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all outline-none text-foreground placeholder:text-muted-foreground"
                placeholder="例如：王小明"
              />
            </div>
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-foreground mb-2">聯絡信箱</label>
              <input 
                id="email"
                type="email" 
                required
                className="w-full px-4 py-3 rounded-xl bg-background/50 border border-white/10 focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all outline-none text-foreground placeholder:text-muted-foreground"
                placeholder="example@email.com"
              />
            </div>
            <div>
              <label htmlFor="phone" className="block text-sm font-medium text-foreground mb-2">聯絡電話</label>
              <input 
                id="phone"
                type="tel" 
                required
                className="w-full px-4 py-3 rounded-xl bg-background/50 border border-white/10 focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all outline-none text-foreground placeholder:text-muted-foreground"
                placeholder="0912-345-678"
              />
            </div>
            
            <button 
              type="submit"
              disabled={isSubmitting}
              className="w-full mt-4 group relative px-8 py-4 rounded-xl font-bold text-white bg-gradient-to-r from-primary to-accent shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 transition-all duration-300 disabled:opacity-70 disabled:cursor-not-allowed overflow-hidden"
            >
              <span className="relative flex items-center justify-center gap-2">
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    報名處理中...
                  </>
                ) : (
                  <>
                    保留我的免費名額
                    <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                  </>
                )}
              </span>
            </button>

            <div className="flex items-center justify-center gap-2 mt-6 text-sm text-muted-foreground">
              <ShieldCheck className="w-4 h-4 text-green-400" />
              <span>您的資料安全受 SSL 加密保護，絕不外洩</span>
            </div>
          </form>
        </motion.div>
      </div>
    </section>
  );
}
