import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Bot, Loader2, RotateCcw, Send, Users } from "lucide-react";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { tracking } from "../lib/tracking";

type Turn = { role: "user" | "assistant"; content: string };

const MAX_CHARS = 500;
const MAX_TURNS = 6;
const EXAMPLES = ["美甲美睫工作室", "房屋仲介", "線上英文家教", "早午餐店", "保險業務", "電商賣家"];

// Chat advisor: the visitor names their industry and gets a report on which
// AI employees (built on Grok Bot) the business needs, then the AI 超級主理人
// course is introduced below.
export default function AiTeam() {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");
  const userTurns = turns.filter((turn) => turn.role === "user").length;
  const reachedLimit = userTurns >= MAX_TURNS;

  useEffect(() => {
    document.title = "你的行業需要哪些 AI 員工？｜AI大學|AI University";
    tracking.viewContent("ai_team");
  }, []);

  useEffect(() => {
    if (turns.length || loading) endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [turns.length, loading]);

  const send = async (value?: string) => {
    const text = (value ?? input).trim();
    if (!text || loading || reachedLimit) return;
    const next: Turn[] = [...turns, { role: "user", content: text }];
    if (!turns.length) tracking.aiUpgradeStart(`ai-team:${text}`);
    setTurns(next);
    setInput("");
    setError("");
    setLoading(true);
    try {
      const response = await fetch("/api/ai-team/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || "分析失敗，請稍後再試");
      setTurns([...next, { role: "assistant", content: String(data.reply || "") }]);
    } catch (err) {
      // Take the unanswered message back out so the visitor can edit and resend it.
      setTurns(turns);
      setInput(text);
      setError(err instanceof Error ? err.message : "分析失敗，請稍後再試");
    }
    setLoading(false);
  };

  const reset = () => {
    if (loading) return;
    setTurns([]);
    setInput("");
    setError("");
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      <section className="relative pt-32 pb-16 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-primary/5 via-background to-background" />
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="text-center max-w-3xl mx-auto">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary text-sm font-medium mb-6">
              <Users className="w-4 h-4" />
              AI 員工配置顧問
            </div>
            <h1 className="text-3xl md:text-5xl font-black text-foreground mb-6 leading-tight">
              你的行業，需要哪些<br />
              <span className="bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-transparent">AI 員工？</span>
            </h1>
            <p className="text-lg text-muted-foreground mb-10 max-w-2xl mx-auto leading-relaxed">
              告訴我你做哪一行，馬上給你一份 AI 團隊配置報告：
              該請哪幾位 AI 員工、各自負責什麼、先上哪一位。
            </p>
          </motion.div>

          <div className="max-w-3xl mx-auto bg-card rounded-2xl border border-border shadow-xl" data-testid="ai-team-chat">
            <div className="p-4 md:p-6 space-y-4 max-h-[70vh] overflow-y-auto" aria-live="polite">
              <div className="flex gap-3">
                <div className="shrink-0 w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center"><Bot className="w-5 h-5" /></div>
                <div className="rounded-2xl rounded-tl-sm bg-muted px-4 py-3 text-sm md:text-base text-foreground leading-relaxed">
                  你好，我是 AI 員工配置顧問。請告訴我你的行業、工作或產品，例如「美甲工作室」或「賣手工皂的電商」，我來幫你規劃 AI 團隊。
                </div>
              </div>
              {turns.map((turn, index) => turn.role === "user" ? (
                <div key={index} className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-primary text-primary-foreground px-4 py-3 text-sm md:text-base whitespace-pre-wrap break-words">{turn.content}</div>
                </div>
              ) : (
                <div key={index} className="flex gap-3">
                  <div className="shrink-0 w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center"><Bot className="w-5 h-5" /></div>
                  <div className="min-w-0 rounded-2xl rounded-tl-sm bg-muted px-4 py-3 text-sm md:text-base text-foreground whitespace-pre-wrap break-words leading-relaxed" data-testid="ai-team-reply">{turn.content}</div>
                </div>
              ))}
              {loading && (
                <div className="flex gap-3 items-center text-muted-foreground text-sm">
                  <div className="shrink-0 w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center"><Loader2 className="w-5 h-5 animate-spin" /></div>
                  {userTurns <= 1 ? "正在規劃你的 AI 團隊，大約需要半分鐘…" : "思考中…"}
                </div>
              )}
              <div ref={endRef} />
            </div>

            <div className="border-t border-border p-4 md:p-6">
              {!turns.length && !loading && (
                <div className="flex flex-wrap gap-2 mb-3">
                  {EXAMPLES.map((example) => (
                    <button key={example} type="button" onClick={() => send(example)} className="px-3 py-1.5 rounded-full border border-border text-sm text-muted-foreground hover:bg-muted hover:text-foreground transition-colors">
                      {example}
                    </button>
                  ))}
                </div>
              )}
              {error && <p className="mb-2 text-sm text-red-500" role="alert">{error}</p>}
              {reachedLimit ? (
                <p className="text-sm text-muted-foreground">這次對話已達 {MAX_TURNS} 則上限。想問別的行業，可以按「重新開始」。</p>
              ) : (
                <div className="flex gap-2 items-end">
                  <textarea
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); send(); }
                    }}
                    placeholder={turns.length ? "還想知道什麼？例如：第一位 AI 員工要怎麼開始" : "輸入你的行業、工作或產品"}
                    aria-label="輸入訊息"
                    rows={2}
                    maxLength={MAX_CHARS}
                    disabled={loading}
                    className="flex-1 px-4 py-3 rounded-xl border border-border bg-background text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none text-base"
                  />
                  <button type="button" onClick={() => send()} disabled={loading || !input.trim()} aria-label="送出" className="inline-flex items-center gap-2 px-5 py-3 rounded-xl font-bold text-white bg-gradient-to-r from-primary to-accent shadow-lg disabled:opacity-50 disabled:cursor-not-allowed">
                    <Send className="w-4 h-4" />
                    <span className="hidden sm:inline">送出</span>
                  </button>
                </div>
              )}
              <div className="flex items-center justify-between mt-3 text-xs text-muted-foreground">
                <span>內容由 AI 產生，僅供規劃參考，不保證收入或獲利。</span>
                {turns.length > 0 && (
                  <button type="button" onClick={reset} disabled={loading} className="inline-flex items-center gap-1 hover:text-foreground disabled:opacity-50">
                    <RotateCcw className="w-3.5 h-3.5" />重新開始
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="py-20 bg-muted/40" data-testid="ai-team-course">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-4xl">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center">
            <p className="text-primary font-semibold mb-3">有了配置藍圖，下一步是把 AI 員工真的架起來</p>
            <h2 className="text-2xl md:text-4xl font-black text-foreground mb-4">AI 超級主理人｜打造你的第一支 AI 數位軍團</h2>
            <p className="text-muted-foreground text-lg mb-10 max-w-2xl mx-auto">
              小安老師帶你用 Grok Bot 建立有職務、有工作說明書的 AI 員工，由你指揮、由你把關。
            </p>
          </motion.div>
          <div className="grid gap-4 md:grid-cols-3 mb-10">
            {[
              ["訂目標", "把你的生意拆成 AI 員工可以接手的工作，訂出接下來 30 到 90 天的目標。"],
              ["寫工作說明書", "替每位 AI 員工寫清楚職務、流程和交付標準，讓它知道該做什麼。"],
              ["架設與把關", "在 Grok Bot 上把 AI 員工架起來，並設好由你審核的關鍵決定。"],
            ].map(([title, body]) => (
              <div key={title} className="bg-card rounded-2xl border border-border p-6">
                <h3 className="font-bold text-foreground mb-2">{title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{body}</p>
              </div>
            ))}
          </div>
          <div className="text-center">
            <a href={`${basePath}/physical-classes`} data-testid="ai-team-course-cta" className="group inline-flex items-center gap-2 px-8 py-4 rounded-xl font-bold text-white bg-gradient-to-r from-primary to-accent shadow-lg shadow-primary/25 hover:shadow-xl transition-all duration-300 hover:-translate-y-1 text-lg">
              看 AI 超級主理人課程介紹
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </a>
            <p className="mt-4 text-xs text-muted-foreground">不保證收入或獲利；AI 員工執行，關鍵決定由你審核。</p>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
