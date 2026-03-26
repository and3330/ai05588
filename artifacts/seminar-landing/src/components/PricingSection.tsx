import { motion } from "framer-motion";
import { Check, ArrowRight, Crown, Zap, Gift, Loader2, Eye, EyeOff } from "lucide-react";

import { useState } from "react";

export function PricingSection() {
  return (
    <section id="pricing" className="py-24 bg-background relative overflow-hidden">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[800px] bg-primary/8 rounded-full blur-[150px] pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          className="text-center mb-16"
        >
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">
            選擇你的<span className="text-primary">起步方式</span>
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            先聽說明會拿最低價，或直接購買馬上開始
          </p>
          <div className="w-24 h-1.5 bg-gradient-to-r from-primary to-accent mx-auto rounded-full mt-8" />
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
          <SeminarCard />
          <DirectPurchaseCard />
        </div>
      </div>
    </section>
  );
}

function SeminarCard() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-50px" }}
      transition={{ delay: 0, duration: 0.5 }}
      className="relative rounded-2xl border-2 border-blue-500/30 hover:border-blue-500/60 bg-card p-8 transition-all duration-300 hover:shadow-xl"
    >
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center">
          <Zap className="w-5 h-5 text-white" />
        </div>
        <h3 className="text-xl font-bold text-foreground">免費說明會 + 限定優惠</h3>
      </div>

      <div className="mb-2">
        <span className="text-sm text-muted-foreground line-through mr-2">NT$ 15,800</span>
      </div>
      <div className="mb-1">
        <span className="text-4xl font-black text-foreground">NT$ 0</span>
        <span className="text-sm text-muted-foreground ml-2">說明會免費</span>
      </div>
      <div className="mb-2">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-green-500/10 text-green-600 text-sm font-bold">
          <Gift className="w-3.5 h-3.5" />
          說明會限定價：NT$ 5,980
        </span>
      </div>
      <p className="text-xs text-muted-foreground mb-6">
        約 HK$1,460 ／ MYR 810 ／ SGD 245
      </p>

      <ul className="space-y-3 mb-8">
        {[
          "90 分鐘線上直播說明會",
          "AI 一人公司完整藍圖",
          "現場示範系統搭建",
          "說明會後獨享最低價 NT$5,980",
          "所有素材包全部贈送",
        ].map((feature, fi) => (
          <li key={fi} className="flex items-start gap-3">
            <div className="w-5 h-5 rounded-full bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center shrink-0 mt-0.5">
              <Check className="w-3 h-3 text-white" />
            </div>
            <span className="text-sm text-foreground">{feature}</span>
          </li>
        ))}
      </ul>

      <a
        href="#register"
        className="group w-full inline-flex items-center justify-center gap-2 px-6 py-4 rounded-xl font-bold transition-all duration-300 hover:-translate-y-1 cursor-pointer bg-card border-2 border-blue-500/50 text-foreground hover:bg-blue-500/10"
      >
        先免費聽說明會
        <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
      </a>
    </motion.div>
  );
}

function DirectPurchaseCard() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const apiBase = "/api";

  async function handlePurchase(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!name.trim() || !email.trim() || !password) {
      setError("請填寫所有欄位");
      return;
    }

    if (password.length < 6) {
      setError("密碼至少需要 6 個字元");
      return;
    }

    setLoading(true);
    try {
      if (typeof window.fbq === "function") {
        window.fbq("track", "InitiateCheckout", {
          content_name: "AI一人公司｜打造你的自動賺錢系統",
          currency: "TWD",
          value: 6980,
        });
      }
      if (typeof window.gtag === "function") {
        window.gtag("event", "begin_checkout", {
          currency: "TWD",
          value: 6980,
          items: [{ item_name: "AI一人公司｜打造你的自動賺錢系統", price: 6980 }],
        });
      }

      const res = await fetch(`${apiBase}/stripe/landing-checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), password, plan: "direct" }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "建立付款連結失敗");
        return;
      }

      if (data.url) {
        window.location.href = data.url;
      }
    } catch {
      setError("網路錯誤，請稍後再試");
    } finally {
      setLoading(false);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-50px" }}
      transition={{ delay: 0.15, duration: 0.5 }}
      className="relative rounded-2xl border-2 border-primary/40 hover:border-primary bg-card p-8 transition-all duration-300 hover:shadow-xl ring-2 ring-primary/20"
    >
      <div className="absolute -top-4 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full bg-gradient-to-r from-primary to-accent text-white text-sm font-bold shadow-lg">
        不想等，直接開始
      </div>

      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center">
          <Crown className="w-5 h-5 text-white" />
        </div>
        <h3 className="text-xl font-bold text-foreground">直接購買完整課程</h3>
      </div>

      <div className="mb-2">
        <span className="text-sm text-muted-foreground line-through mr-2">NT$ 15,800</span>
        <span className="inline-flex items-center px-2 py-0.5 rounded bg-red-500/10 text-red-500 text-xs font-bold">省 NT$8,820</span>
      </div>
      <div className="mb-1">
        <span className="text-4xl font-black text-foreground">NT$ 6,980</span>
      </div>
      <p className="text-xs text-muted-foreground mb-6">
        約 HK$1,700 ／ MYR 970 ／ SGD 290
      </p>

      <ul className="space-y-3 mb-6">
        {[
          "17 堂完整影音課程",
          "AI 自動賺錢系統全套建置",
          "所有素材包免費贈送",
          "專屬學員社群終身存取",
          "ANDY 老師親自技術支援",
          "課程持續更新",
          "1V1 專屬顧問服務",
        ].map((feature, fi) => (
          <li key={fi} className="flex items-start gap-3">
            <div className="w-5 h-5 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center shrink-0 mt-0.5">
              <Check className="w-3 h-3 text-white" />
            </div>
            <span className="text-sm text-foreground">{feature}</span>
          </li>
        ))}
      </ul>

      <form onSubmit={handlePurchase} className="space-y-3">
        <input
          type="text"
          placeholder="你的姓名"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full px-4 py-3 rounded-xl border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm"
          required
        />
        <input
          type="email"
          placeholder="你的 Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full px-4 py-3 rounded-xl border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm"
          required
        />
        <div className="relative">
          <input
            type={showPassword ? "text" : "password"}
            placeholder="設定登入密碼（至少 6 字元）"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full px-4 py-3 rounded-xl border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm pr-12"
            required
            minLength={6}
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
          >
            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
        {error && (
          <p className="text-red-500 text-sm text-center">{error}</p>
        )}
        <button
          type="submit"
          disabled={loading}
          className="group w-full inline-flex items-center justify-center gap-2 px-6 py-4 rounded-xl font-bold transition-all duration-300 hover:-translate-y-1 bg-gradient-to-r from-primary to-accent text-white shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:translate-y-0"
        >
          {loading ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              處理中...
            </>
          ) : (
            <>
              立即購買，馬上開始
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </>
          )}
        </button>
      </form>

      <p className="text-center text-xs text-muted-foreground mt-3">
        付款後即可用此密碼登入學員後台
      </p>
    </motion.div>
  );
}
