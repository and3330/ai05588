import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { CheckCircle, ArrowRight, Loader2, AlertTriangle, MessageCircle, Phone } from "lucide-react";
import { Link } from "wouter";

export default function CheckoutSuccess() {
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get("session_id");

    if (!sessionId) {
      setStatus("success");
      return;
    }

    fetch(`/api/stripe/checkout-session?session_id=${sessionId}`, {
      credentials: "include",
    })
      .then((res) => res.json())
      .then((data) => {
        setStatus(data.status === "paid" ? "success" : "error");
      })
      .catch(() => {
        setStatus("success");
      });
  }, []);

  if (status === "loading") {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-10 h-10 text-primary animate-spin" />
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="glass-panel p-10 rounded-[2rem] text-center max-w-lg w-full"
        >
          <div className="w-20 h-20 bg-orange-500/10 text-orange-500 rounded-full flex items-center justify-center mx-auto mb-6">
            <AlertTriangle className="w-10 h-10" />
          </div>

          <h1 className="text-3xl font-display font-bold text-foreground mb-3">
            付款處理中
          </h1>
          <p className="text-muted-foreground text-lg mb-8">
            您的付款尚未完成確認，請稍後查看或聯繫客服。
          </p>

          <Link href="/dashboard">
            <span className="inline-flex items-center gap-2 px-8 py-4 rounded-xl bg-primary text-white font-bold text-lg hover:bg-primary/90 transition-all cursor-pointer">
              返回課程
              <ArrowRight className="w-5 h-5" />
            </span>
          </Link>

          <div className="flex flex-col sm:flex-row gap-3 justify-center mt-6">
            <a
              href="https://lin.ee/xTi1XBz"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#06C755] text-white font-medium text-sm hover:bg-[#05b34d] transition-all"
            >
              <MessageCircle className="w-4 h-4" />
              LINE 聯繫客服
            </a>
            <a
              href="https://wa.me/85251648207"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#25D366] text-white font-medium text-sm hover:bg-[#1da851] transition-all"
            >
              <Phone className="w-4 h-4" />
              WhatsApp 聯繫客服
            </a>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="glass-panel p-10 rounded-[2rem] text-center max-w-lg w-full"
      >
        <div className="w-20 h-20 bg-green-500/10 text-green-500 rounded-full flex items-center justify-center mx-auto mb-6">
          <CheckCircle className="w-10 h-10" />
        </div>

        <h1 className="text-3xl font-display font-bold text-foreground mb-3">
          付款成功！
        </h1>
        <p className="text-muted-foreground text-lg mb-2">
          恭喜你，課程已成功開通！
        </p>
        <p className="text-muted-foreground mb-8">
          現在就開始你的 AI 一人公司之旅吧。
        </p>

        <Link href="/dashboard">
          <span className="inline-flex items-center gap-2 px-8 py-4 rounded-xl bg-primary text-white font-bold text-lg hover:bg-primary/90 transition-all cursor-pointer">
            開始學習
            <ArrowRight className="w-5 h-5" />
          </span>
        </Link>
      </motion.div>
    </div>
  );
}
