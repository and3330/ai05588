import { motion } from "framer-motion";
import { Award, Star, Terminal } from "lucide-react";

export function InstructorSection() {
  return (
    <section id="instructor" className="py-24 bg-muted/20 border-y border-border/50 overflow-hidden">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto bg-card rounded-3xl border border-border p-8 md:p-12 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-primary/10 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/3 pointer-events-none" />
          
          <div className="grid grid-cols-1 md:grid-cols-12 gap-12 items-center relative z-10">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              className="md:col-span-5"
            >
              <div className="relative flex items-end justify-center">
                <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[85%] h-[85%] rounded-full bg-gradient-to-br from-violet-500/20 via-purple-400/15 to-blue-500/10 blur-2xl" />
                <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[70%] h-[30%] rounded-full bg-violet-500/10 blur-xl" />
                <img 
                  src={`${import.meta.env.BASE_URL}images/instructor.png?v=2`} 
                  alt="ANDY 小安老師" 
                  className="relative z-10 w-full max-w-[340px] h-auto object-contain drop-shadow-2xl"
                  onError={(e) => { console.error('Instructor image failed to load'); }}
                />
              </div>
            </motion.div>
            
            <motion.div 
              initial={{ opacity: 0, x: 30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              className="md:col-span-7"
            >
              <div className="inline-block px-3 py-1 rounded-full bg-accent/10 border border-accent/20 text-accent text-sm font-semibold mb-4">你的AI教練</div>
              <h2 className="text-3xl md:text-5xl font-black text-foreground mb-1">ANDY 小安老師</h2>
              <p className="text-lg text-muted-foreground mb-6">Andy Cheng</p>
              <p className="text-lg text-muted-foreground mb-8 leading-relaxed">10年資深多產業行銷、教育顧問，連續創業12年創立與合夥15間品牌，現為 AI 專業轉型輔導顧問。成功整合千名會員完整平台系統，打造超過8位數的收入，「未來的生意落在發會問問題的人」，致力於幫助非技術背景者創造自己的未來。</p>
              
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-primary/10">
                    <Terminal className="w-5 h-5 text-primary" />
                  </div>
                  <span className="text-foreground font-medium">10+ 年連續創業者、資訊工程背景，轉型 AI 輔導顧問</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-primary/10">
                    <Star className="w-5 h-5 text-primary" />
                  </div>
                  <span className="text-foreground font-medium">輔導超過數十位學員陪跑成功上線產品</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-primary/10">
                    <Award className="w-5 h-5 text-primary" />
                  </div>
                  <span className="text-foreground font-medium">資深企業內部 AI 行銷轉型顧問</span>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
