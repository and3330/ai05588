import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import { Sparkles, Send, ArrowRight, Loader2, Lightbulb, RotateCcw } from "lucide-react";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { tracking } from "../lib/tracking";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export default function AiUpgrade() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const started = messages.length > 0;

  useEffect(() => {
    tracking.viewContent("ai_upgrade");
  }, []);

  useEffect(() => {
    if (started) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [messages, loading, started]);

  const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

  const handleSend = async () => {
    const text = input.trim();
    if (!text || loading) return;
    const isFirst = messages.length === 0;
    if (isFirst) tracking.aiUpgradeStart(text);

    const nextMessages: ChatMessage[] = [...messages, { role: "user", content: text }];
    setMessages(nextMessages);
    setInput("");
    setLoading(true);
    setError("");
    try {
      const r = await fetch("/api/ai-upgrade/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: nextMessages }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.message || "分析失敗，請稍後再試");
      setMessages([...nextMessages, { role: "assistant", content: data.reply }]);
      if (isFirst) tracking.aiUpgradeComplete(text);
    } catch (err) {
      setError(err instanceof Error ? err.message : "分析失敗，請稍後再試");
    }
    setLoading(false);
  };

  const handleReset = () => {
    if (loading) return;
    setMessages([]);
    setInput("");
    setError("");
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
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
              告訴小安老師的 AI 顧問你的產業或產品，馬上得到專屬的轉型建議，
              <br className="hidden md:block" />
              有問題可以直接繼續追問
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.6 }}
            className="max-w-3xl mx-auto"
          >
            <div className="bg-card rounded-2xl border border-border shadow-xl overflow-hidden">
              {started && (
                <div className="max-h-[60vh] overflow-y-auto p-4 md:p-6 space-y-4">
                  {messages.map((m, i) =>
                    m.role === "user" ? (
                      <div key={i} className="flex justify-end">
                        <div className="max-w-[85%] rounded-2xl rounded-br-md bg-gradient-to-r from-primary to-accent text-white px-4 py-3 text-sm md:text-base whitespace-pre-wrap leading-relaxed">
                          {m.content}
                        </div>
                      </div>
                    ) : (
                      <div key={i} className="flex justify-start">
                        <div className="max-w-[90%] rounded-2xl rounded-bl-md bg-muted text-foreground px-4 py-3 text-sm md:text-base whitespace-pre-wrap leading-relaxed">
                          {m.content}
                        </div>
                      </div>
                    ),
                  )}
                  {loading && (
                    <div className="flex justify-start">
                      <div className="rounded-2xl rounded-bl-md bg-muted text-muted-foreground px-4 py-3 text-sm inline-flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        AI 顧問思考中...
                      </div>
                    </div>
                  )}
                  <div ref={bottomRef} />
                </div>
              )}

              <div className={`p-4 md:p-6 ${started ? "border-t border-border" : ""}`}>
                {!started && (
                  <label className="block text-sm font-semibold text-foreground mb-3">
                    <Lightbulb className="w-4 h-4 inline mr-1.5 text-primary" />
                    告訴我們你的產業、行業或產品
                  </label>
                )}
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={
                    started
                      ? "繼續追問，例如：第一步的部落格要怎麼開始？"
                      : "例如：旅遊代理 + 貸款業務、房屋仲介、健身教練、企業培訓講師、保險經紀人..."
                  }
                  className={`w-full ${started ? "h-20" : "h-28"} px-4 py-3 rounded-xl border border-border bg-background text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary resize-none text-base`}
                  maxLength={started ? 1000 : 500}
                  disabled={loading}
                />
                {error && <p className="mt-2 text-sm text-red-500">{error}</p>}
                <div className="flex items-center justify-between mt-3">
                  <span className="text-xs text-muted-foreground">
                    {input.length}/{started ? 1000 : 500}
                  </span>
                  <div className="flex items-center gap-2">
                    {started && (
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
                      onClick={handleSend}
                      disabled={loading || !input.trim()}
                      className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold text-white bg-gradient-to-r from-primary to-accent shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 transition-all duration-300 hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0"
                    >
                      {loading ? (
                        <>
                          <Loader2 className="w-5 h-5 animate-spin" />
                          分析中...
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4" />
                          {started ? "送出" : "開始分析"}
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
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
