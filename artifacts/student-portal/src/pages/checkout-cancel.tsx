import { motion } from "framer-motion";
import { XCircle, ArrowLeft, RefreshCw, MessageCircle, Phone } from "lucide-react";
import { Link } from "wouter";

export default function CheckoutCancel() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="glass-panel p-10 rounded-[2rem] text-center max-w-lg w-full"
      >
        <div className="w-20 h-20 bg-orange-500/10 text-orange-500 rounded-full flex items-center justify-center mx-auto mb-6">
          <XCircle className="w-10 h-10" />
        </div>

        <h1 className="text-3xl font-display font-bold text-foreground mb-3">
          付款已取消
        </h1>
        <p className="text-muted-foreground text-lg mb-8">
          沒關係，你隨時可以回來完成購買。如有任何問題，歡迎聯繫我們。
        </p>

        <div className="flex flex-col sm:flex-row gap-4 justify-center mb-6">
          <Link href="/dashboard">
            <span className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-card border border-border text-foreground font-medium hover:bg-muted transition-all cursor-pointer">
              <ArrowLeft className="w-4 h-4" />
              返回課程
            </span>
          </Link>
          <Link href="/dashboard">
            <span className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary text-white font-medium hover:bg-primary/90 transition-all cursor-pointer">
              <RefreshCw className="w-4 h-4" />
              重新購買
            </span>
          </Link>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <a
            href="https://lin.ee/xTi1XBz"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#06C755] text-white font-medium text-sm hover:bg-[#05b34d] transition-all"
          >
            <MessageCircle className="w-4 h-4" />
            LINE 聯繫
          </a>
          <a
            href="https://wa.me/85251648207"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#25D366] text-white font-medium text-sm hover:bg-[#1da851] transition-all"
          >
            <Phone className="w-4 h-4" />
            WhatsApp 聯繫
          </a>
        </div>
      </motion.div>
    </div>
  );
}
