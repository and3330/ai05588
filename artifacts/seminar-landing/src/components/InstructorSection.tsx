import { motion } from "framer-motion";
import { Award, Star, Terminal } from "lucide-react";

export function InstructorSection() {
  return (
    <section id="instructor" className="py-24 bg-muted/20 border-y border-border/50 overflow-hidden">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto bg-card rounded-3xl border border-border p-8 md:p-12 shadow-2xl relative overflow-hidden">
          {/* Decorative background element */}
          <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-primary/10 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/3 pointer-events-none" />
          
          <div className="grid grid-cols-1 md:grid-cols-12 gap-12 items-center relative z-10">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              className="md:col-span-5"
            >
              <div className="relative">
                <div className="absolute inset-0 bg-gradient-to-t from-background to-transparent z-10 rounded-2xl" />
                <img 
                  src={`${import.meta.env.BASE_URL}images/instructor.png`} 
                  alt="Instructor" 
                  className="w-full h-auto rounded-2xl object-cover border border-white/10"
                />
              </div>
            </motion.div>
            
            <motion.div 
              initial={{ opacity: 0, x: 30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              className="md:col-span-7"
            >
              <div className="inline-block px-3 py-1 rounded-full bg-accent/10 border border-accent/20 text-accent text-sm font-semibold mb-4">
                首席 AI 建站教練
              </div>
              <h2 className="text-3xl md:text-5xl font-black text-foreground mb-4">Andy Cheng
</h2>
              <p className="text-xl text-muted-foreground mb-8">
                10年資深多產業行銷顧問，現為 AI 無代碼技術推廣者。成功整合3000名會員完整平台系統，打造超過8位數的收入，「未來的生意落在發會問問題的人」，致力於幫助非技術背景者創造自己的未來。
              </p>
              
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-primary/10">
                    <Terminal className="w-5 h-5 text-primary" />
                  </div>
                  <span className="text-foreground font-medium">10+ 年軟體開發經驗，轉型 AI 架構師</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-primary/10">
                    <Star className="w-5 h-5 text-primary" />
                  </div>
                  <span className="text-foreground font-medium">輔導超過 500 名非本科生成功上線產品</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-primary/10">
                    <Award className="w-5 h-5 text-primary" />
                  </div>
                  <span className="text-foreground font-medium">知名企業內部 AI 轉型顧問</span>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
