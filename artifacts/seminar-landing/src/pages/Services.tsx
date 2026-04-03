import { motion } from "framer-motion";
import { Code2, Users, Rocket, MessageCircle, ArrowRight, FileText, Palette, Settings, Zap, Globe, Shield, Clock, Headphones, Star } from "lucide-react";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";

const services = [
  {
    icon: Globe,
    title: "品牌官網 / 一頁式銷售頁",
    desc: "從設計到上線，打造專業形象網站或高轉換率的銷售頁面",
  },
  {
    icon: Settings,
    title: "AI 自動化系統建置",
    desc: "AI 客服、自動回覆、智能推薦等系統，讓你的業務 24 小時運作",
  },
  {
    icon: Zap,
    title: "金流 / 收款系統串接",
    desc: "Stripe、Airwallex、藍新等多元金流串接，支援全球收款",
  },
  {
    icon: Palette,
    title: "會員系統 / 後台管理",
    desc: "學員管理、訂單系統、積分模組等完整後台功能開發",
  },
  {
    icon: FileText,
    title: "SEO 優化 / 行銷工具",
    desc: "搜尋引擎優化、GA4 / GTM 追蹤、廣告像素整合",
  },
  {
    icon: Shield,
    title: "系統維護 / Bug 修復",
    desc: "現有網站的問題修復、功能升級、效能優化",
  },
];

const steps = [
  {
    num: "01",
    title: "需求諮詢",
    desc: "透過 LINE 或 WhatsApp 聯繫我們，描述你的需求與目標。我們會安排免費的初步諮詢，了解你的項目方向。",
    color: "from-blue-500 to-cyan-500",
  },
  {
    num: "02",
    title: "方案評估與報價",
    desc: "根據你的需求，我們會在 1-2 個工作日內提供詳細的方案說明與報價，包含功能範圍、時程與費用。",
    color: "from-primary to-accent",
  },
  {
    num: "03",
    title: "確認合作 & 簽約",
    desc: "雙方確認方案內容後簽訂合作協議，支付訂金即可啟動專案。我們會建立專屬的溝通群組，確保即時溝通。",
    color: "from-amber-500 to-orange-500",
  },
  {
    num: "04",
    title: "開發與設計",
    desc: "由 Vicoding 專業團隊與優秀畢業學員協作開發。過程中會定期向你展示進度，隨時可以提出修改意見。",
    color: "from-green-500 to-emerald-500",
  },
  {
    num: "05",
    title: "測試與驗收",
    desc: "完成開發後進行全面測試，邀請你進行驗收。我們會根據你的反饋進行調整，直到你滿意為止。",
    color: "from-purple-500 to-violet-500",
  },
  {
    num: "06",
    title: "上線與交付",
    desc: "正式上線部署，交付所有原始碼與文件。提供上線後的技術支援，確保系統穩定運作。",
    color: "from-rose-500 to-pink-500",
  },
];

const advantages = [
  { icon: Code2, title: "專業 Vicoding 團隊", desc: "豐富的 AI 無代碼開發經驗，快速交付高品質專案" },
  { icon: Users, title: "優秀畢業學員資源", desc: "經過實戰訓練的學員加入團隊，具備全棧開發能力" },
  { icon: Rocket, title: "快速交付", desc: "高效的開發流程，一般專案 1-4 週即可完成" },
  { icon: Clock, title: "彈性合作模式", desc: "一次性專案或長期維護皆可，依需求彈性安排" },
  { icon: Headphones, title: "全程溝通支援", desc: "專屬溝通群組，隨時掌握進度、即時反饋" },
  { icon: Shield, title: "售後技術支援", desc: "上線後提供技術支援，確保系統穩定運作" },
];

export default function Services() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />

      <section className="pt-32 pb-20 relative overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[800px] bg-primary/5 rounded-full blur-[150px] pointer-events-none" />
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
            className="text-center max-w-3xl mx-auto"
          >
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-accent/10 border border-accent/20 text-accent text-sm font-medium mb-6">
              <Code2 className="w-4 h-4" />
              Vicoding 開發服務
            </div>
            <h1 className="text-4xl md:text-6xl font-bold mb-6">
              不想自己做？<br />
              <span className="text-primary">讓我們幫你打造！</span>
            </h1>
            <p className="text-lg md:text-xl text-muted-foreground mb-8 leading-relaxed">
              不論你是企業主、創業者，還是有想法但不想自己動手的人，<br className="hidden md:block" />
              我們的 Vicoding 團隊加上優秀的畢業學員，都能幫你從零開始打造完整的網站與自動化系統。
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <a
                href="https://lin.ee/xTi1XBz"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-8 py-4 rounded-xl bg-gradient-to-r from-[#06C755] to-[#05b34d] text-white font-bold text-lg hover:opacity-90 transition-opacity shadow-lg shadow-[#06C755]/20"
              >
                <MessageCircle className="w-5 h-5" />
                LINE 免費諮詢
                <ArrowRight className="w-5 h-5" />
              </a>
              <a
                href="https://wa.me/85251648207"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-8 py-4 rounded-xl border-2 border-[#25D366]/30 text-foreground font-bold text-lg hover:bg-[#25D366]/5 transition-colors"
              >
                <MessageCircle className="w-5 h-5 text-[#25D366]" />
                WhatsApp 諮詢
              </a>
            </div>
          </motion.div>
        </div>
      </section>

      <section className="py-20 bg-muted/30 border-y border-border/50">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="text-center mb-14"
          >
            <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">我們提供的服務</h2>
            <p className="text-muted-foreground max-w-xl mx-auto">
              從網站開發到 AI 系統建置，一站式解決你的所有需求
            </p>
          </motion.div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-5xl mx-auto">
            {services.map((item, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: i * 0.1 }}
                className="p-6 rounded-2xl bg-card border border-border hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5 transition-all group"
              >
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary/15 to-accent/15 flex items-center justify-center mb-4 group-hover:from-primary/25 group-hover:to-accent/25 transition-colors">
                  <item.icon className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-lg font-bold text-foreground mb-2">{item.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-20">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="text-center mb-14"
          >
            <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">訂做流程</h2>
            <p className="text-muted-foreground max-w-xl mx-auto">
              清楚透明的合作流程，讓你放心把專案交給我們
            </p>
          </motion.div>

          <div className="max-w-3xl mx-auto space-y-0">
            {steps.map((step, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: i % 2 === 0 ? -30 : 30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: i * 0.1 }}
                className="relative flex gap-6 pb-10 last:pb-0"
              >
                <div className="flex flex-col items-center">
                  <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${step.color} flex items-center justify-center text-white font-black text-lg shadow-lg shrink-0`}>
                    {step.num}
                  </div>
                  {i < steps.length - 1 && (
                    <div className="w-0.5 flex-1 bg-gradient-to-b from-border to-transparent mt-3" />
                  )}
                </div>
                <div className="pt-2 pb-4">
                  <h3 className="text-xl font-bold text-foreground mb-2">{step.title}</h3>
                  <p className="text-muted-foreground leading-relaxed">{step.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-20 bg-muted/30 border-y border-border/50">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="text-center mb-14"
          >
            <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">為什麼選擇我們？</h2>
          </motion.div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-5xl mx-auto">
            {advantages.map((item, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: i * 0.1 }}
                className="flex gap-4 p-5 rounded-2xl bg-card border border-border"
              >
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                  <item.icon className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <h3 className="font-bold text-foreground mb-1">{item.title}</h3>
                  <p className="text-sm text-muted-foreground">{item.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-20">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="max-w-2xl mx-auto text-center"
          >
            <div className="flex justify-center mb-4">
              {[...Array(5)].map((_, i) => (
                <Star key={i} className="w-6 h-6 text-yellow-500 fill-yellow-500" />
              ))}
            </div>
            <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
              準備好了嗎？
            </h2>
            <p className="text-lg text-muted-foreground mb-8">
              免費諮詢不收任何費用，歡迎先聊聊你的想法，我們會給你最專業的建議。
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <a
                href="https://lin.ee/xTi1XBz"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-8 py-4 rounded-xl bg-gradient-to-r from-[#06C755] to-[#05b34d] text-white font-bold text-lg hover:opacity-90 transition-opacity shadow-lg shadow-[#06C755]/20"
              >
                <MessageCircle className="w-5 h-5" />
                LINE 免費諮詢
                <ArrowRight className="w-5 h-5" />
              </a>
              <a
                href="https://wa.me/85251648207"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-8 py-4 rounded-xl border-2 border-[#25D366]/30 text-foreground font-bold text-lg hover:bg-[#25D366]/5 transition-colors"
              >
                <MessageCircle className="w-5 h-5 text-[#25D366]" />
                WhatsApp 諮詢
              </a>
            </div>
          </motion.div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
