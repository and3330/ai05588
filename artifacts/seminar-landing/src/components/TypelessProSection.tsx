import { motion } from "framer-motion";
import { Download, ArrowRight, Mic, Zap, Globe } from "lucide-react";

export function TypelessProSection() {
  return (
    <section className="py-20 px-4 bg-gradient-to-b from-background to-primary/5">
      <div className="max-w-5xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center mb-12"
        >
          <span className="inline-block px-4 py-1.5 rounded-full bg-primary/10 text-primary font-medium text-sm mb-4">
            🎁 推薦工具
          </span>
          <h2 className="text-3xl sm:text-4xl font-black text-foreground mb-4">
            不會打字？也能學 AI！
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            有了 <span className="font-bold text-foreground">Typeless Pro</span>，你只要用「說」的就好。語音直接變文字，不管是操作 AI 工具還是日常打字，全都不用手打。
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="bg-card rounded-2xl p-6 border border-border/50 shadow-sm text-center"
          >
            <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <Mic className="w-6 h-6 text-primary" />
            </div>
            <h3 className="font-bold text-foreground mb-2">語音即輸入</h3>
            <p className="text-sm text-muted-foreground">用說的取代打字，效率提升 3 倍以上</p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.2 }}
            className="bg-card rounded-2xl p-6 border border-border/50 shadow-sm text-center"
          >
            <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <Zap className="w-6 h-6 text-primary" />
            </div>
            <h3 className="font-bold text-foreground mb-2">搭配 AI 更強大</h3>
            <p className="text-sm text-muted-foreground">語音 + AI 工具，從想法到成品一氣呵成</p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.3 }}
            className="bg-card rounded-2xl p-6 border border-border/50 shadow-sm text-center"
          >
            <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <Globe className="w-6 h-6 text-primary" />
            </div>
            <h3 className="font-bold text-foreground mb-2">多語言支援</h3>
            <p className="text-sm text-muted-foreground">中文、英文、日文…不限語言自動辨識</p>
          </motion.div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.4 }}
          className="bg-gradient-to-br from-primary/10 to-accent/10 rounded-2xl p-8 sm:p-10 border border-primary/20 text-center"
        >
          <div className="flex items-center justify-center gap-2 mb-4">
            <Download className="w-6 h-6 text-primary" />
            <h3 className="text-xl font-bold text-foreground">Typeless Pro</h3>
          </div>
          <p className="text-primary font-bold text-lg mb-6">
            想用但不會打字，也想學 AI 嗎？就下載它吧！
          </p>
          <a
            href="https://www.typeless.com/?via=anting"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-8 py-4 rounded-xl bg-gradient-to-r from-primary to-accent text-white font-bold text-lg shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 transition-all hover:-translate-y-0.5"
          >
            免費下載 Typeless Pro
            <ArrowRight className="w-5 h-5" />
          </a>
        </motion.div>
      </div>
    </section>
  );
}
