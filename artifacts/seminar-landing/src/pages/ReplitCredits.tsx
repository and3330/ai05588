import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Zap, CreditCard, ShieldCheck, Loader2, Check, Sparkles, CheckCircle2 } from "lucide-react";

const USD_TO_TWD = 38;

const PLANS = [
  { usd: 50, popular: false },
  { usd: 100, popular: false },
  { usd: 200, popular: true },
  { usd: 400, popular: false },
  { usd: 1000, popular: false },
];

export default function ReplitCredits() {
  const [selectedPlan, setSelectedPlan] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successAmount, setSuccessAmount] = useState<number | null>(null);
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get("session_id");
    if (!sessionId) return;

    setVerifying(true);
    window.history.replaceState({}, "", window.location.pathname);

    fetch(`/api/stripe/replit-credits-verify?session_id=${encodeURIComponent(sessionId)}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.success && data.amountUsd) {
          setSuccessAmount(data.amountUsd);
        }
      })
      .catch(() => {})
      .finally(() => setVerifying(false));
  }, []);

  async function handlePurchase() {
    if (!name.trim() || !email.trim()) {
      setError("請填寫姓名和 Email");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("請填寫有效的 Email");
      return;
    }
    if (selectedPlan === null) {
      setError("請選擇一個方案");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const plan = PLANS[selectedPlan];
      const res = await fetch("/api/stripe/replit-credits-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          amountUsd: plan.usd,
        }),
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
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-950 text-white">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 left-1/4 w-[600px] h-[600px] bg-indigo-500/10 rounded-full blur-[150px]" />
        <div className="absolute bottom-0 right-1/4 w-[500px] h-[500px] bg-purple-500/10 rounded-full blur-[120px]" />
      </div>

      <div className="relative z-10 container mx-auto px-4 py-12 max-w-5xl">
        {verifying && (
          <div className="max-w-lg mx-auto mb-8 text-center">
            <Loader2 className="w-8 h-8 animate-spin text-indigo-400 mx-auto mb-2" />
            <p className="text-slate-400">正在驗證付款狀態...</p>
          </div>
        )}

        {successAmount && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="max-w-lg mx-auto mb-8 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 p-6 text-center"
          >
            <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto mb-3" />
            <h2 className="text-xl font-bold text-emerald-300 mb-2">付款成功！</h2>
            <p className="text-slate-300">
              你已成功購買 <span className="font-bold text-white">${successAmount} USD</span> 的 Replit 點數卡
            </p>
            <p className="text-sm text-slate-400 mt-2">
              我們會盡快將點數發送到你的帳戶，請留意 Email 通知
            </p>
          </motion.div>
        )}

        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-12"
        >
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 mb-6">
            <Zap className="w-4 h-4" />
            <span className="text-sm font-medium">Replit 點數卡</span>
          </div>
          <h1 className="text-3xl md:text-5xl font-black mb-4">
            Replit <span className="bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">Credit Top-Up</span>
          </h1>
          <p className="text-lg text-slate-400 max-w-2xl mx-auto">
            選擇你需要的點數面額，付款後我們會將 Replit 點數發送到你的帳戶
          </p>
        </motion.div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 mb-10">
          {PLANS.map((plan, i) => {
            const twd = plan.usd * USD_TO_TWD;
            const isSelected = selectedPlan === i;
            return (
              <motion.button
                key={plan.usd}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.08 }}
                onClick={() => { setSelectedPlan(i); setError(""); }}
                className={`relative rounded-2xl border-2 p-5 transition-all duration-300 text-left ${
                  isSelected
                    ? "border-indigo-400 bg-indigo-500/15 shadow-lg shadow-indigo-500/20 scale-[1.03]"
                    : "border-slate-700/50 bg-slate-800/50 hover:border-slate-600 hover:bg-slate-800/80"
                }`}
              >
                {plan.popular && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 text-white text-[10px] font-bold whitespace-nowrap">
                    熱門選擇
                  </div>
                )}
                {isSelected && (
                  <div className="absolute top-3 right-3 w-5 h-5 rounded-full bg-indigo-500 flex items-center justify-center">
                    <Check className="w-3 h-3 text-white" />
                  </div>
                )}
                <div className="text-2xl md:text-3xl font-black text-white mb-1">
                  ${plan.usd}
                </div>
                <div className="text-xs text-slate-400">
                  USD
                </div>
                <div className="mt-3 pt-3 border-t border-slate-700/50">
                  <div className="text-lg font-bold text-indigo-300">
                    NT${twd.toLocaleString()}
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="max-w-lg mx-auto"
        >
          <div className="rounded-2xl border border-slate-700/50 bg-slate-800/60 backdrop-blur-sm p-6 md:p-8">
            <h2 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-indigo-400" />
              購買資訊
            </h2>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">姓名</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="請輸入姓名"
                  className="w-full px-4 py-3 rounded-xl bg-slate-900/80 border border-slate-600/50 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-all"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="your@email.com"
                  className="w-full px-4 py-3 rounded-xl bg-slate-900/80 border border-slate-600/50 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-all"
                />
              </div>

              {selectedPlan !== null && (
                <div className="rounded-xl bg-indigo-500/10 border border-indigo-500/20 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-slate-300">已選方案</span>
                    <span className="font-bold text-white">
                      ${PLANS[selectedPlan].usd} USD
                    </span>
                  </div>
                  <div className="flex items-center justify-between mt-1">
                    <span className="text-sm text-slate-300">應付金額</span>
                    <span className="font-bold text-indigo-300 text-lg">
                      NT${(PLANS[selectedPlan].usd * USD_TO_TWD).toLocaleString()}
                    </span>
                  </div>
                </div>
              )}

              {error && (
                <div className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3">
                  {error}
                </div>
              )}

              <button
                onClick={handlePurchase}
                disabled={loading || selectedPlan === null}
                className="w-full py-4 rounded-xl font-bold text-white bg-gradient-to-r from-indigo-500 to-purple-500 hover:from-indigo-600 hover:to-purple-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 flex items-center justify-center gap-2 shadow-lg shadow-indigo-500/25 hover:shadow-xl hover:shadow-indigo-500/40"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    處理中...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5" />
                    前往付款
                  </>
                )}
              </button>

              <div className="flex items-center justify-center gap-2 text-xs text-slate-500">
                <ShieldCheck className="w-3.5 h-3.5" />
                付款由 Stripe 安全加密處理
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
