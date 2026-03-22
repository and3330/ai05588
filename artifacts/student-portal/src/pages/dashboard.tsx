import { useState, useEffect } from "react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import { PlayCircle, Clock, ArrowRight, Lock, BookOpen, Loader2, ShoppingCart, Sparkles, CreditCard } from "lucide-react";
import { useGetMe, useGetLessons } from "@workspace/api-client-react";

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.08 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: "spring" as const, stiffness: 300, damping: 24 },
  },
};

function usePurchaseStatus() {
  const [data, setData] = useState<{ purchased: boolean; purchases: any[] } | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetch("/api/stripe/purchase-status", { credentials: "include" })
      .then((res) => res.json())
      .then((d) => { setData(d); setIsLoading(false); })
      .catch(() => setIsLoading(false));
  }, []);

  return { data, isLoading };
}

function useProducts() {
  const [data, setData] = useState<any[] | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetch("/api/stripe/products", { credentials: "include" })
      .then((res) => res.json())
      .then((d) => { setData(d.data); setIsLoading(false); })
      .catch(() => setIsLoading(false));
  }, []);

  return { data, isLoading };
}

function PurchaseBanner() {
  const { data: products, isLoading: productsLoading } = useProducts();
  const [isCheckingOut, setIsCheckingOut] = useState(false);

  const handleCheckout = async (priceId: string) => {
    setIsCheckingOut(true);
    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ priceId }),
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        alert(data.message || "結帳失敗，請稍後再試");
        setIsCheckingOut(false);
      }
    } catch {
      alert("結帳失敗，請稍後再試");
      setIsCheckingOut(false);
    }
  };

  const product = products?.[0];
  const price = product?.prices?.[0];
  const priceAmount = price ? (price.unitAmount / 100).toFixed(0) : "99";
  const priceCurrency = price?.currency?.toUpperCase() || "USD";

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-panel p-8 sm:p-10 rounded-[2rem] relative overflow-hidden border-2 border-primary/30"
    >
      <div className="absolute top-0 right-0 w-80 h-80 bg-gradient-to-bl from-primary/30 to-accent/20 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none" />

      <div className="relative z-10">
        <div className="flex items-center gap-2 mb-4">
          <div className="px-3 py-1 rounded-full bg-accent/20 text-accent text-sm font-bold flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5" />
            限時優惠
          </div>
        </div>

        <h2 className="text-2xl sm:text-3xl font-display font-bold text-foreground mb-3">
          解鎖完整課程，開啟你的 AI 賺錢之旅
        </h2>
        <p className="text-muted-foreground text-lg mb-6 max-w-2xl">
          購買「AI一人公司｜打造你的自動賺錢系統」完整 12 堂課程，包含作業系統和 AI 工具實戰指南。
        </p>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <button
            onClick={() => price && handleCheckout(price.id)}
            disabled={isCheckingOut || productsLoading || !price}
            className="inline-flex items-center gap-2 px-8 py-4 rounded-xl bg-gradient-to-r from-primary to-accent text-white font-bold text-lg shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 transition-all hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isCheckingOut ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <CreditCard className="w-5 h-5" />
            )}
            {isCheckingOut ? "處理中..." : `立即購買 $${priceAmount} ${priceCurrency}`}
          </button>

          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <ShoppingCart className="w-4 h-4" />
            <span>安全付款，由 Stripe 提供保障</span>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

export default function Dashboard() {
  const { data: user } = useGetMe();
  const { data: lessons, isLoading } = useGetLessons();
  const { data: purchaseData, isLoading: purchaseLoading } = usePurchaseStatus();

  const hasPurchased = purchaseData?.purchased ?? false;
  const unlockedCount = lessons?.filter((l) => l.unlocked).length ?? 0;
  const totalCount = lessons?.length ?? 12;

  return (
    <div className="space-y-8">
      {!purchaseLoading && !hasPurchased ? (
        <PurchaseBanner />
      ) : (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-panel p-8 sm:p-10 rounded-[2rem] relative overflow-hidden"
        >
          <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-bl from-primary/20 to-secondary/20 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none" />

          <div className="relative z-10">
            <h1 className="text-3xl sm:text-4xl font-display font-bold text-foreground">
              準備好開始今天的學習了嗎，
              <span className="text-gradient">{user?.name}</span>？
            </h1>
            <p className="mt-4 text-lg text-muted-foreground max-w-2xl">
              「AI一人公司｜打造你的自動賺錢系統」課程已為您準備就緒。依照順序完成課程，建立屬於你的收入機器。
            </p>
          </div>
        </motion.div>
      )}

      <div>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-display font-bold flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-primary" />
            課程總覽
          </h2>
          <span className="px-4 py-1.5 rounded-full bg-primary/10 text-primary font-medium text-sm">
            已開放 {unlockedCount}/{totalCount} 堂
          </span>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 text-primary animate-spin" />
          </div>
        ) : (
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="show"
            className="grid grid-cols-1 md:grid-cols-2 gap-6"
          >
            {lessons?.map((lesson) => (
              <motion.div key={lesson.id} variants={itemVariants}>
                {lesson.unlocked ? (
                  <Link href={`/lessons/${lesson.slug}`}>
                    <LessonCard lesson={lesson} />
                  </Link>
                ) : (
                  <LessonCard lesson={lesson} />
                )}
              </motion.div>
            ))}
          </motion.div>
        )}
      </div>
    </div>
  );
}

function LessonCard({
  lesson,
}: {
  lesson: {
    lessonNumber: number;
    title: string;
    summary: string;
    duration: string;
    unlocked: boolean;
  };
}) {
  return (
    <div
      className={`group h-full bg-card rounded-[1.5rem] p-6 shadow-lg shadow-black/[0.03] border border-border/50 transition-all duration-300 relative overflow-hidden flex flex-col ${
        lesson.unlocked
          ? "hover:shadow-xl hover:border-primary/20 hover:-translate-y-1 cursor-pointer"
          : "opacity-70"
      }`}
    >
      <div className="absolute top-6 right-6">
        {lesson.unlocked ? (
          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary group-hover:scale-110 transition-transform">
            <PlayCircle className="w-4 h-4" />
          </div>
        ) : (
          <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
            <Lock className="w-4 h-4" />
          </div>
        )}
      </div>

      <div className="mb-4">
        <span className="inline-block px-3 py-1 bg-secondary/10 text-secondary text-xs font-bold rounded-lg mb-3">
          第 {lesson.lessonNumber} 堂
        </span>
        <h3 className="text-xl font-bold font-display text-foreground pr-10">
          {lesson.title}
        </h3>
      </div>

      <p className="text-muted-foreground text-sm flex-1 leading-relaxed">
        {lesson.summary}
      </p>

      <div className="mt-6 pt-6 border-t border-border/50 flex items-center justify-between">
        <div className="flex items-center text-sm text-muted-foreground font-medium">
          <Clock className="w-4 h-4 mr-1.5 opacity-70" />
          {lesson.duration}
        </div>

        {lesson.unlocked ? (
          <span className="text-primary font-bold text-sm flex items-center group/btn hover:text-secondary transition-colors">
            開始學習
            <ArrowRight className="w-4 h-4 ml-1 transform group-hover:translate-x-1 transition-transform" />
          </span>
        ) : (
          <span className="text-sm font-medium text-muted-foreground">
            即將開放
          </span>
        )}
      </div>
    </div>
  );
}
