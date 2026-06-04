import { useState, useRef, useEffect } from "react";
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
  MessageCircle,
  Rocket,
  Star,
  Target,
  TrendingUp,
  Layers,
  CalendarClock,
} from "lucide-react";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { tracking } from "../lib/tracking";

interface AnalysisSection {
  id: string;
  title: string;
  description: string;
  benefits: string[];
}

interface ExecutionStep {
  step: number;
  title: string;
  description: string;
}

interface RevenueFormula {
  label: string;
  formula: string;
  example: string;
}

interface RevenueLadderStep {
  stage: string;
  price: string;
  goal: string;
  example: string;
}

interface RevenueMilestone {
  phase: string;
  focus: string;
  action: string;
}

interface RevenueBlueprint {
  headline?: string;
  concept: string;
  formulas: RevenueFormula[];
  ladder: RevenueLadderStep[];
  milestones: RevenueMilestone[];
  note?: string;
}

interface AnalysisResult {
  industryName: string;
  headline: string;
  opening: string;
  summary: string;
  sections: AnalysisSection[];
  executionSteps: ExecutionStep[];
  bigPicture: string;
  andyReference: string;
  revenueBlueprint: RevenueBlueprint;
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
    description: "像小安老師一樣，架設個人企業級部落格，把你的服務內容和專業知識寫上去，成為你的產業權威發聲平台。",
    color: "from-blue-500 to-cyan-500",
  },
  {
    icon: Search,
    id: "seo",
    title: "AI 自動經營 Blog",
    subtitle: "設定好就不用管了",
    description: "透過自動化工具，每天幫你經營 Blog。設定好之後就不用管了，擺在那邊總有一天會有人找到你。",
    color: "from-primary to-accent",
  },
  {
    icon: Share2,
    id: "social",
    title: "社群機器人全自動",
    subtitle: "這就是你的「工作流」",
    description: "製作機器人自動在 Threads（脆）、IG 運作，回覆隨機貼文、經營圖文帳號，讓社群 24 小時持續運作。",
    color: "from-orange-500 to-pink-500",
  },
  {
    icon: Headphones,
    id: "service",
    title: "AI 全自動收單",
    subtitle: "你最後只需要去做成交",
    description: "收單全部交給 AI 機器人，製作 LINE 機器人蒐集客戶資訊，統整客人資料後轉接給你，你只要負責成交。",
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

  useEffect(() => {
    tracking.viewContent("ai_upgrade");
  }, []);
  const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

  const handleSubmit = async () => {
    if (!industry.trim()) return;
    tracking.aiUpgradeStart(industry.trim());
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
      tracking.aiUpgradeComplete(industry.trim());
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
                成為「AI 創業家」？
              </span>
            </h1>
            <p className="text-lg md:text-xl text-muted-foreground mb-10 max-w-2xl mx-auto leading-relaxed">
              輸入你的產業或產品，小安老師的 AI 顧問馬上幫你規劃<br className="hidden md:block" />
              專屬的全自動轉型方案，直接告訴你該怎麼做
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
                placeholder="例如：旅遊代理 + 貸款業務、房屋仲介、健身教練、企業培訓講師、保險經紀人、美甲美睫、線上英文教學..."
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
                      AI 顧問分析中...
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
          <motion.div
            ref={resultRef}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
          >
            <section className="py-16 bg-gradient-to-b from-primary/3 to-background">
              <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-4xl">
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 }}
                  className="mb-12"
                >
                  <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-green-500/10 text-green-600 text-sm font-semibold mb-6">
                    <Sparkles className="w-4 h-4" />
                    {result.industryName} — 專屬轉型方案
                  </div>
                  <h2 className="text-2xl md:text-4xl font-black text-foreground mb-6">
                    {result.headline}
                  </h2>

                  <div className="bg-card rounded-2xl border border-primary/20 p-6 md:p-8 shadow-sm">
                    <div className="flex items-start gap-3 mb-4">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center shrink-0 mt-0.5">
                        <MessageCircle className="w-5 h-5 text-white" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-primary mb-1">小安老師的建議</p>
                        <p className="text-foreground leading-relaxed text-lg">{result.opening}</p>
                      </div>
                    </div>
                    <p className="text-muted-foreground mt-4 pl-[52px]">{result.summary}</p>
                  </div>
                </motion.div>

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
                        <p className="text-sm text-muted-foreground mb-4 leading-relaxed">{section.description}</p>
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
                  <div className="flex items-center gap-3 mb-8">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center">
                      <Rocket className="w-5 h-5 text-white" />
                    </div>
                    <h3 className="text-xl md:text-2xl font-black text-foreground">
                      你的執行步驟
                    </h3>
                  </div>

                  <div className="space-y-0">
                    {result.executionSteps.map((step, idx) => (
                      <motion.div
                        key={step.step}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.8 + idx * 0.1 }}
                        className="flex gap-4"
                      >
                        <div className="flex flex-col items-center">
                          <div className="w-10 h-10 rounded-full bg-primary text-white flex items-center justify-center font-black text-sm shrink-0">
                            {step.step}
                          </div>
                          {idx < result.executionSteps.length - 1 && (
                            <div className="w-0.5 h-full bg-primary/20 my-1" />
                          )}
                        </div>
                        <div className={`pb-8 ${idx === result.executionSteps.length - 1 ? "pb-0" : ""}`}>
                          <h4 className="font-bold text-foreground text-base">{step.title}</h4>
                          <p className="text-sm text-muted-foreground mt-1 leading-relaxed">{step.description}</p>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </motion.div>

                {result.revenueBlueprint && (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.85 }}
                    className="rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/5 via-card to-accent/5 shadow-lg p-6 md:p-8 mb-16"
                  >
                    <div className="text-center mb-8">
                      <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary text-sm font-semibold mb-4">
                        <TrendingUp className="w-4 h-4" />
                        100 天賺到 100 萬拆解書
                      </div>
                      <h3 className="text-xl md:text-3xl font-black text-foreground mb-3">
                        {result.revenueBlueprint.headline || "微小化收入，創造最大量"}
                      </h3>
                      <p className="text-muted-foreground max-w-2xl mx-auto leading-relaxed">
                        {result.revenueBlueprint.concept}
                      </p>
                    </div>

                    <div className="grid md:grid-cols-2 gap-5 mb-10">
                      {result.revenueBlueprint.formulas.map((fm, idx) => (
                        <div
                          key={idx}
                          className="rounded-xl border border-primary/20 bg-background/70 p-5"
                        >
                          <p className="text-sm font-semibold text-primary mb-2">{fm.label}</p>
                          <p className="text-lg md:text-xl font-black text-foreground mb-3">{fm.formula}</p>
                          <p className="text-sm text-muted-foreground leading-relaxed">{fm.example}</p>
                        </div>
                      ))}
                    </div>

                    <div className="mb-10">
                      <div className="flex items-center gap-2 mb-5">
                        <Layers className="w-5 h-5 text-primary" />
                        <h4 className="text-lg font-bold text-foreground">你的產品階梯：從免費到高價，層層引導</h4>
                      </div>
                      <div className="space-y-3">
                        {result.revenueBlueprint.ladder.map((step, idx) => (
                          <div
                            key={idx}
                            className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 rounded-xl border border-border bg-background/60 p-4"
                          >
                            <div className="flex items-center gap-3 sm:w-56 shrink-0">
                              <div className="w-8 h-8 rounded-full bg-primary text-white flex items-center justify-center font-black text-sm shrink-0">
                                {idx + 1}
                              </div>
                              <div>
                                <p className="font-bold text-foreground leading-tight">{step.stage}</p>
                                <p className="text-xs font-semibold text-primary">{step.price}</p>
                              </div>
                            </div>
                            <div className="sm:flex-1 sm:pl-4 sm:border-l border-border">
                              <p className="text-sm font-medium text-foreground">{step.goal}</p>
                              <p className="text-sm text-muted-foreground leading-relaxed">{step.example}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="mb-6">
                      <div className="flex items-center gap-2 mb-5">
                        <CalendarClock className="w-5 h-5 text-primary" />
                        <h4 className="text-lg font-bold text-foreground">100 天執行時程</h4>
                      </div>
                      <div className="grid md:grid-cols-3 gap-4">
                        {result.revenueBlueprint.milestones.map((ms, idx) => (
                          <div
                            key={idx}
                            className="rounded-xl border border-border bg-background/60 p-5"
                          >
                            <p className="text-sm font-black text-primary mb-1">{ms.phase}</p>
                            <p className="font-bold text-foreground mb-2">{ms.focus}</p>
                            <p className="text-sm text-muted-foreground leading-relaxed">{ms.action}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {result.revenueBlueprint.note && (
                      <p className="text-xs text-muted-foreground text-center leading-relaxed border-t border-border pt-4">
                        {result.revenueBlueprint.note}
                      </p>
                    )}
                  </motion.div>
                )}

                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.9 }}
                  className="bg-gradient-to-br from-primary/5 to-accent/5 rounded-2xl border border-primary/20 p-6 md:p-8 mb-16"
                >
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center shrink-0">
                      <Target className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-foreground mb-3">做完之後的全貌</h3>
                      <p className="text-foreground leading-relaxed mb-4">{result.bigPicture}</p>
                      <div className="flex items-start gap-2 p-4 rounded-xl bg-background/60 border border-border">
                        <Star className="w-5 h-5 text-yellow-500 mt-0.5 shrink-0" />
                        <p className="text-sm text-muted-foreground leading-relaxed">{result.andyReference}</p>
                      </div>
                    </div>
                  </div>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 1.0 }}
                  className="bg-card rounded-2xl border border-border shadow-lg p-6 md:p-8 mb-16"
                >
                  <div className="text-center mb-8">
                    <DollarSign className="w-10 h-10 text-primary mx-auto mb-3" />
                    <h3 className="text-xl md:text-2xl font-black text-foreground mb-2">
                      成本對比：WordPress 套模板 vs 這堂課教你自己架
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
                        這堂課教你用 AI 自己架
                      </h4>
                      <ul className="space-y-3 text-sm">
                        <li className="flex justify-between"><span className="text-muted-foreground">課程費用</span><span className="font-semibold text-foreground">{result.costComparison.aiSystem.setup}</span></li>
                        <li className="flex justify-between"><span className="text-muted-foreground">AI 工具費用</span><span className="font-semibold text-foreground">{result.costComparison.aiSystem.monthly}</span></li>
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
                  transition={{ delay: 1.1 }}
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
                  <p className="text-sm text-muted-foreground mt-4">了解如何用 AI 打造你的第一個賺錢系統</p>
                </motion.div>
              </div>
            </section>
          </motion.div>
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
              WordPress 套模板 vs 這堂課教你自己架
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              傳統 WordPress 套模板費用昂貴，還要額外摸索。這堂課教你用 AI 工具自己架，更便宜、更快、不用踩坑。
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
                這堂課教你用 AI 自己架
              </h3>
              <ul className="space-y-4">
                {[
                  ["課程費用", "僅 NT$6,888 學會全套"],
                  ["網站 + Blog", "課程教你用 AI 自己架"],
                  ["SEO 優化", "學會後自己操作"],
                  ["社群經營", "學會後自己操作"],
                  ["客服系統", "學會後自己操作"],
                  ["AI 工具費用", "約模板費用的 1/10，自行負擔"],
                ].map(([label, cost], i) => (
                  <li key={i} className="flex justify-between items-center py-2 border-b border-border last:border-0">
                    <span className="text-muted-foreground">{label}</span>
                    <span className="font-semibold text-green-600 text-sm">{cost}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-6 p-4 rounded-xl bg-green-50 border border-green-200">
                <p className="text-center font-black text-green-700">整體花費約套模板的 1/10，還不用額外摸索</p>
                <p className="text-center text-xs text-green-600/70 mt-1">AI 工具使用費用由學員自行負擔</p>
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
              報名免費說明會，了解如何用 AI 打造你的第一個賺錢系統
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
