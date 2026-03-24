import { motion } from "framer-motion";
import { ShieldCheck, Star } from "lucide-react";

export function GuaranteeSection() {
  return (
    <section className="py-20 bg-muted/30 relative overflow-hidden border-y border-border/50">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-primary/10 rounded-full blur-[150px] pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true, margin: "-50px" }}
          transition={{ duration: 0.6 }}
          className="max-w-3xl mx-auto text-center"
        >
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-br from-primary/20 to-accent/20 border-2 border-primary/30 mb-8">
            <ShieldCheck className="w-10 h-10 text-primary" />
          </div>

          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">
            我們的<span className="text-primary">保證承諾</span>
          </h2>

          <div className="relative p-8 md:p-10 rounded-2xl bg-card border-2 border-primary/30 shadow-xl shadow-primary/5">
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 flex gap-1">
              {[...Array(5)].map((_, i) => (
                <Star key={i} className="w-5 h-5 text-yellow-500 fill-yellow-500" />
              ))}
            </div>

            <h3 className="text-2xl md:text-3xl font-black text-foreground mb-4">
              學不會？<span className="text-primary">免費重來！</span>
            </h3>

            <p className="text-lg text-muted-foreground leading-relaxed mb-6 max-w-xl mx-auto">
              如果你認真學習完所有課程，仍然無法打造出你的 AI 系統，
              我們承諾讓你<span className="text-foreground font-bold">免費重新學習</span>，
              直到你真正學會為止。
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-8">
              {[
                { label: "認真學完", desc: "完成所有課程內容" },
                { label: "做不出來", desc: "系統未能成功上線" },
                { label: "免費重修", desc: "無條件重新學習" },
              ].map((step, i) => (
                <div key={i} className="flex flex-col items-center gap-2 p-4 rounded-xl bg-muted/50">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center">
                    <span className="text-xs font-black text-white">{i + 1}</span>
                  </div>
                  <span className="text-sm font-bold text-foreground">{step.label}</span>
                  <span className="text-xs text-muted-foreground">{step.desc}</span>
                </div>
              ))}
            </div>
          </div>

          <p className="text-sm text-muted-foreground mt-6">
            我們對教學品質有絕對信心，這是我們給你的承諾。
          </p>
        </motion.div>
      </div>
    </section>
  );
}
