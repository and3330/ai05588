import { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles,
  Send,
  BookOpen,
  Search,
  Share2,
  Headphones,
  ArrowRight,
  Loader2,
  DollarSign,
  Check,
  X,
  Lightbulb,
  Zap,
} from "lucide-react";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";

interface AnalysisSection {
  id: string;
  title: string;
  description: string;
  benefits: string[];
}

interface AnalysisResult {
  industryName: string;
  headline: string;
  summary: string;
  sections: AnalysisSection[];
  costComparison: {
    wordpress: {
      template: string;
      hosting: string;
      plugins: string;
      maintenance: string;
      total: string;
    };
    aiSystem: {
      setup: string;
      monthly: string;
      saving: string;
    };
    summary: string;
  };
  cta: string;
}

const features = [
  {
    icon: BookOpen,
    id: "blog",
    title: "個人資訊中心",
    subtitle: "打造你的專屬知識庫",
    description: "針對旅遊、貸款、保險等各類專業知識產業，打造個人化的文章部落格，成為你的產業權威發聲平台。",
    color: "from-blue-500 to-cyan-500",
  },
  {
    icon: Search,
    id: "seo",
    title: "自動化內容 × SEO",
    subtitle: "讓流量主動找上你",
    description: "AI 機器人自動撰寫高品質部落格文章並優化 SEO，讓搜尋引擎流量自動推播到你的平台。",
    color: "from-primary to-accent",
  },
  {
    icon: Share2,
    id: "social",
    title: "社群全自動經營",
    subtitle: "多平台同步曝光",
    description: "在 IG、Facebook、Threads 上自動發布貼文，自動留言互動、分析數據，讓社群 24 小時持續運作。",
    color: "from-orange-500 to-pink-500",
  },
  {
    icon: Headphones,
    id: "service",
    title: "全自動客服 × 轉單",
    subtitle: "你只需要負責收單",
    description: "引流後透過全自動 AI 機器人處理客服回覆、篩選需求、智能轉單，你只需專注在核心業務。",
    color: "from-green-500 to-emerald-500",
  },
];

const sectionIcons: Record<string, typeof BookOpen> = {
  blog: BookOpen,
  seo: Search,
  social: Share2,
  service: Headphones,
};
const sectionColors: Record<string, string> = {
  blog: "from-blue-500 to-cyan-500",
  seo: "from-primary to-accent",
  social: "from-orange-500 to-pink-500",
  service: "from-green-500 to-emerald-500",
};

export default function AiUpgrade() {
  const [industry, setIndustry] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState("");
  const resultRef = useRef<HTMLDivElement>(null);
  const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

  const handleSubmit = async () => {
    if (!industry.trim()) return;
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const r = await fetch("/api/ai-upgrade/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ industry: industry.trim() }),
      });
      if (!r.ok) {
        const data = await r.json().catch(() => ({}));
        throw new Error(data.message || "分析失敗");
      }
      const data = await r.json();
      setResult(data);
      setTimeout(() => {
        resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 300);
    } catch (err: any) {
      setError(err.message || "分析失敗，請稍後再試");
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      <section className="relative pt-32 pb-20 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-primary/5 via-background to-background" />
        <div className="absolute top-20 left-1/4 w-72 h-72 bg-primary/10 rounded-full blur-3xl" />
        <div className="absolute top-40 right-1/4 w-60 h-60 bg-accent/10 rounded-full blur-3xl" />

        <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-center max-w-3xl mx-auto"
          >
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary text-sm font-medium mb-6">
              <Sparkles className="w-4 h-4" />
              AI 產業轉型分析
            </div>
            <h1 className="text-3xl md:text-5xl lg:text-6xl font-black text-foreground mb-6 leading-tight">
              你的產業，如何用 AI<br />
              <span className="bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-transparent">
                變成「一人公司」？
              </span>
            </h1>
            <p className="text-lg md:text-xl text-muted-foreground mb-10 max-w-2xl mx-auto leading-relaxed">
              輸入你的產業或產品，AI 馬上幫你分析專屬的自動化轉型方案，<br className="hidden md:block" />
              告訴你如何用十分之一的成本，打造全自動賺錢系統
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.6 }}
            className="max-w-2xl mx-auto"
          >
            <div className="bg-card rounded-2xl border border-border shadow-xl p-6 md:p-8">
              <label className="block text-sm font-semibold text-foreground mb-3">
                <Lightbulb className="w-4 h-4 inline mr-1.5 text-primary" />
                告訴我們你的產業、行業或產品
              </label>
              <textarea
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                placeholder="例如：旅遊代理、房屋仲介、手工飾品、健身教練、保險經紀人、餐飲外送、美甲美睫、線上英文教學..."
                className="w-full h-28 px-4 py-3 rounded-xl border border-border bg-background text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary resize-none text-base"
                maxLength={500}
                disabled={loading}
              />
              <div className="flex items-center justify-between mt-4">
                <span className="text-xs text-muted-foreground">{industry.length}/500</span>
                <button
                  onClick={handleSubmit}
                  disabled={loading || !industry.trim()}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-white bg-gradient-to-r from-primary to-accent shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 transition-all duration-300 hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      AI 正在分析中...
                    </>
                  ) : (
                    <>
                      <Send className="w-5 h-5" />
                      開始分析
                    </>
                  )}
                </button>
              </div>
              {error && (
                <p className="mt-3 text-sm text-red-500 flex items-center gap-1.5">
                  <X className="w-4 h-4" />
                  {error}
                </p>
              )}
            </div>
          </motion.div>
        </div>
      </section>

      <AnimatePresence>
        {result && (
          <motion.section
            ref={resultRef}
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.6 }}
            className="py-16 bg-gradient-to-b from-primary/3 to-background"
          >
            <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-5xl">
              <div className="text-center mb-12">
                <motion.div
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.2 }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-green-500/10 text-green-600 text-sm font-semibold mb-4"
                >
                  <Sparkles className="w-4 h-4" />
                  {result.industryName} — 專屬轉型方案
                </motion.div>
                <h2 className="text-2xl md:text-4xl font-black text-foreground mb-4">
                  {result.headline}
                </h2>
                <p className="text-muted-foreground text-lg max-w-2xl mx-auto">{result.summary}</p>
              </div>

              <div className="grid md:grid-cols-2 gap-6 mb-16">
                {result.sections.map((section, idx) => {
                  const Icon = sectionIcons[section.id] || Zap;
                  const color = sectionColors[section.id] || "from-primary to-accent";
                  return (
                    <motion.div
                      key={section.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.3 + idx * 0.1 }}
                      className="bg-card rounded-2xl border border-border p-6 shadow-sm hover:shadow-md transition-shadow"
                    >
                      <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${color} flex items-center justify-center mb-4`}>
                        <Icon className="w-6 h-6 text-white" />
                      </div>
                      <h3 className="text-lg font-bold text-foreground mb-2">{section.title}</h3>
                      <p className="text-sm text-muted-foreground mb-4">{section.description}</p>
                      <ul className="space-y-2">
                        {section.benefits.map((b, i) => (
                          <li key={i} className="flex items-start gap-2 text-sm">
                            <Check className="w-4 h-4 text-green-500 mt-0.5 shrink-0" />
                            <span className="text-foreground">{b}</span>
                          </li>
                        ))}
                      </ul>
                    </motion.div>
                  );
                })}
              </div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.7 }}
                className="bg-card rounded-2xl border border-border shadow-lg p-6 md:p-8 mb-16"
              >
                <div className="text-center mb-8">
                  <DollarSign className="w-10 h-10 text-primary mx-auto mb-3" />
                  <h3 className="text-xl md:text-2xl font-black text-foreground mb-2">
                    成本對比：WordPress vs AI 全自動系統
                  </h3>
                  <p className="text-muted-foreground">{result.costComparison.summary}</p>
                </div>

                <div className="grid md:grid-cols-2 gap-6">
                  <div className="rounded-xl border border-red-200 bg-red-50/50 p-5">
                    <h4 className="font-bold text-red-700 mb-4 flex items-center gap-2">
                      <X className="w-5 h-5" />
                      傳統 WordPress 方案
                    </h4>
                    <ul className="space-y-3 text-sm">
                      <li className="flex justify-between"><span className="text-muted-foreground">模板/主題費用</span><span className="font-semibold text-foreground">{result.costComparison.wordpress.template}</span></li>
                      <li className="flex justify-between"><span className="text-muted-foreground">主機托管</span><span className="font-semibold text-foreground">{result.costComparison.wordpress.hosting}</span></li>
                      <li className="flex justify-between"><span className="text-muted-foreground">外掛程式</span><span className="font-semibold text-foreground">{result.costComparison.wordpress.plugins}</span></li>
                      <li className="flex justify-between"><span className="text-muted-foreground">維護費用</span><span className="font-semibold text-foreground">{result.costComparison.wordpress.maintenance}</span></li>
                      <li className="flex justify-between border-t border-red-200 pt-3 mt-3">
                        <span className="font-bold text-red-700">總計</span>
                        <span className="font-black text-red-700">{result.costComparison.wordpress.total}</span>
                      </li>
                    </ul>
                  </div>

                  <div className="rounded-xl border border-green-200 bg-green-50/50 p-5">
                    <h4 className="font-bold text-green-700 mb-4 flex items-center gap-2">
                      <Check className="w-5 h-5" />
                      AI 全自動系統
                    </h4>
                    <ul className="space-y-3 text-sm">
                      <li className="flex justify-between"><span className="text-muted-foreground">一次性費用</span><span className="font-semibold text-foreground">{result.costComparison.aiSystem.setup}</span></li>
                      <li className="flex justify-between"><span className="text-muted-foreground">每月額外成本</span><span className="font-semibold text-foreground">{result.costComparison.aiSystem.monthly}</span></li>
                      <li className="flex justify-between border-t border-green-200 pt-3 mt-3">
                        <span className="font-bold text-green-700">節省幅度</span>
                        <span className="font-black text-green-700 text-lg">{result.costComparison.aiSystem.saving}</span>
                      </li>
                    </ul>
                  </div>
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.9 }}
                className="text-center"
              >
                <p className="text-lg md:text-xl font-bold text-foreground mb-6">{result.cta}</p>
                <a
                  href={`${basePath}/#register`}
                  className="group inline-flex items-center gap-2 px-8 py-4 rounded-xl font-bold text-white bg-gradient-to-r from-primary to-accent shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 transition-all duration-300 hover:-translate-y-1 text-lg"
                >
                  免費報名說明會
                  <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </a>
                <p className="text-sm text-muted-foreground mt-4">了解如何打造你的 AI 一人公司自動賺錢系統</p>
              </motion.div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      <section className="py-20 bg-background">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-5xl">
          <div className="text-center mb-14">
            <h2 className="text-2xl md:text-4xl font-black text-foreground mb-4">
              四大 AI 自動化系統，<span className="text-primary">讓你的產業全面升級</span>
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              不管你是哪個行業，這套系統都能幫你打造全自動的獲客、內容、社群、客服引擎
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-8">
            {features.map((f, idx) => (
              <motion.div
                key={f.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.1 }}
                className="bg-card rounded-2xl border border-border p-6 md:p-8 shadow-sm hover:shadow-lg transition-all duration-300 group"
              >
                <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${f.color} flex items-center justify-center mb-5 group-hover:scale-110 transition-transform`}>
                  <f.icon className="w-7 h-7 text-white" />
                </div>
                <h3 className="text-xl font-bold text-foreground mb-1">{f.title}</h3>
                <p className="text-sm font-medium text-primary mb-3">{f.subtitle}</p>
                <p className="text-muted-foreground leading-relaxed">{f.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-20 bg-gradient-to-b from-background to-primary/5">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-4xl">
          <div className="text-center mb-12">
            <DollarSign className="w-12 h-12 text-primary mx-auto mb-4" />
            <h2 className="text-2xl md:text-4xl font-black text-foreground mb-4">
              WordPress 費用 vs AI 全自動系統
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              傳統 WordPress 模板費用昂貴，維護成本高。改用 AI 全自動系統，費用僅需十分之一。
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-8">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              className="bg-card rounded-2xl border border-red-200 p-6 md:p-8"
            >
              <h3 className="text-lg font-bold text-red-600 mb-6 flex items-center gap-2">
                <X className="w-5 h-5" />
                傳統 WordPress
              </h3>
              <ul className="space-y-4">
                {[
                  ["模板/主題", "NT$15,000 ~ 50,000"],
                  ["主機托管", "NT$3,000 ~ 8,000/年"],
                  ["外掛費用", "NT$5,000 ~ 20,000/年"],
                  ["維護人力", "NT$2,000 ~ 5,000/月"],
                  ["SEO 優化", "另外請人，費用另計"],
                  ["社群管理", "另外請人，費用另計"],
                ].map(([label, cost], i) => (
                  <li key={i} className="flex justify-between items-center py-2 border-b border-border last:border-0">
                    <span className="text-muted-foreground">{label}</span>
                    <span className="font-semibold text-foreground text-sm">{cost}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-6 p-4 rounded-xl bg-red-50 border border-red-200">
                <p className="text-center font-black text-red-700">首年約 NT$80,000 ~ 200,000+</p>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              className="bg-card rounded-2xl border border-green-200 p-6 md:p-8"
            >
              <h3 className="text-lg font-bold text-green-600 mb-6 flex items-center gap-2">
                <Check className="w-5 h-5" />
                AI 全自動系統
              </h3>
              <ul className="space-y-4">
                {[
                  ["完整系統建置", "包含在課程中"],
                  ["網站 + Blog", "AI 自動生成"],
                  ["SEO 優化", "AI 全自動處理"],
                  ["社群經營", "AI 自動發文+互動"],
                  ["客服系統", "AI 24 小時全自動"],
                  ["系統維護", "幾乎零額外成本"],
                ].map(([label, cost], i) => (
                  <li key={i} className="flex justify-between items-center py-2 border-b border-border last:border-0">
                    <span className="text-muted-foreground">{label}</span>
                    <span className="font-semibold text-green-600 text-sm">{cost}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-6 p-4 rounded-xl bg-green-50 border border-green-200">
                <p className="text-center font-black text-green-700">僅需 NT$7,980，省下 90% 以上</p>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      <section className="py-20 bg-background">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 text-center max-w-3xl">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <Sparkles className="w-12 h-12 text-primary mx-auto mb-6" />
            <h2 className="text-2xl md:text-4xl font-black text-foreground mb-4">
              準備好讓 AI 幫你的產業升級了嗎？
            </h2>
            <p className="text-muted-foreground text-lg mb-8">
              報名免費說明會，了解如何用 AI 打造你的一人公司自動賺錢系統
            </p>
            <a
              href={`${basePath}/#register`}
              className="group inline-flex items-center gap-2 px-8 py-4 rounded-xl font-bold text-white bg-gradient-to-r from-primary to-accent shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 transition-all duration-300 hover:-translate-y-1 text-lg"
            >
              免費報名說明會
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </a>
          </motion.div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
