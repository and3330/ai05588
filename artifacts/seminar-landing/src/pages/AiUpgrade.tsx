import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import { Sparkles, Send, ArrowRight, Loader2, Lightbulb, RotateCcw } from "lucide-react";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { tracking } from "../lib/tracking";

export default function AiUpgrade() {
  const [industry, setIndustry] = useState("");
  const [loading, setLoading] = useState(false);
  const [reply, setReply] = useState("");
  const [error, setError] = useState("");
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    tracking.viewContent("ai_upgrade");
  }, []);

  const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

  const handleSubmit = async () => {
    const text = industry.trim();
    if (!text || loading) return;
    tracking.aiUpgradeStart(text);
    setLoading(true);
    setError("");
    setReply("");
    try {
      const r = await fetch("/api/ai-upgrade/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ industry: text }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.message || "分析失敗，請稍後再試");
      setReply(data.reply);
      tracking.aiUpgradeComplete(text);
      setTimeout(() => {
        resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 300);
    } catch (err) {
      setError(err instanceof Error ? err.message : "分析失敗，請稍後再試");
    }
    setLoading(false);
  };

  const handleReset = () => {
    if (loading) return;
    setIndustry("");
    setReply("");
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      <section className="relative pt-32 pb-16 overflow-hidden">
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
            className="max-w-3xl mx-auto"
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
              {error && <p className="mt-2 text-sm text-red-500">{error}</p>}
              <div className="flex items-center justify-between mt-4">
                <span className="text-xs text-muted-foreground">{industry.length}/500</span>
                <div className="flex items-center gap-2">
                  {reply && (
                    <button
                      onClick={handleReset}
                      disabled={loading}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold text-muted-foreground border border-border hover:bg-muted transition-colors disabled:opacity-50"
                    >
                      <RotateCcw className="w-4 h-4" />
                      重新開始
                    </button>
                  )}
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
                        <Send className="w-4 h-4" />
                        開始分析
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {reply && (
              <motion.div
                ref={resultRef}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
                className="mt-8 bg-card rounded-2xl border border-border shadow-xl p-6 md:p-8"
              >
                <div className="flex items-center gap-2 mb-4">
                  <Sparkles className="w-5 h-5 text-primary" />
                  <h2 className="text-lg font-bold text-foreground">你的專屬 AI 轉型建議</h2>
                </div>
                <p className="text-foreground whitespace-pre-wrap leading-relaxed text-sm md:text-base">
                  {reply}
                </p>
                <div className="mt-8 pt-6 border-t border-border text-center">
                  <p className="text-muted-foreground mb-4">想知道具體怎麼做？免費參加 75 分鐘線上說明會</p>
                  <a
                    href={`${basePath}/#register`}
                    className="group inline-flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-white bg-gradient-to-r from-primary to-accent shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 transition-all duration-300 hover:-translate-y-0.5"
                  >
                    免費報名說明會
                    <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                  </a>
                </div>
              </motion.div>
            )}
          </motion.div>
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
              免費報名 75 分鐘線上說明會，了解如何用 AI 打造你的第一個賺錢系統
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
