import React from "react";
import { motion } from "framer-motion";
import { BeautifulButton } from "@/components/ui/beautiful-button";
import { BeautifulInput } from "@/components/ui/beautiful-input";
import { AlertCircle, CheckCircle2, ArrowLeft } from "lucide-react";

export default function ForgotPassword() {
  const [email, setEmail] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim()) {
      setError("請輸入電子郵件");
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "發生錯誤，請稍後再試。");
      } else {
        setSuccess(true);
      }
    } catch {
      setError("網路錯誤，請稍後再試。");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-md"
      >
        <div className="flex items-center gap-3 mb-8">
          <img src="/logo-nobg.png" alt="AI大學|AI University" className="w-10 h-10 shrink-0 object-contain" />
          <span className="min-w-0 break-words font-display font-bold text-xl leading-tight text-foreground">
            AI大學|AI University
          </span>
        </div>

        {success ? (
          <div className="space-y-6">
            <div className="p-6 rounded-2xl bg-green-50 border border-green-200 text-center">
              <CheckCircle2 className="w-12 h-12 text-green-500 mx-auto mb-4" />
              <h2 className="text-xl font-bold text-green-800 mb-2">重設連結已發送</h2>
              <p className="text-green-700 text-sm">
                如果此 Email 已註冊，密碼重設連結已發送至您的信箱。<br />
                請查看信箱（含垃圾郵件資料夾）。
              </p>
            </div>
            <a
              href="/student-portal/login"
              className="flex items-center justify-center gap-2 text-primary hover:text-secondary transition-colors font-medium text-sm"
            >
              <ArrowLeft className="w-4 h-4" />
              返回登入頁面
            </a>
          </div>
        ) : (
          <>
            <h1 className="text-3xl font-display font-extrabold text-foreground mb-3">
              忘記密碼
            </h1>
            <p className="text-muted-foreground mb-8">
              請輸入您註冊時使用的電子郵件，我們將發送密碼重設連結到您的信箱。
            </p>

            <form onSubmit={handleSubmit} className="space-y-6">
              <BeautifulInput
                label="電子郵件"
                type="email"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />

              {error && (
                <div className="p-4 rounded-xl bg-destructive/10 text-destructive flex items-center gap-3 animate-in slide-in-from-top-2">
                  <AlertCircle className="w-5 h-5 shrink-0" />
                  <p className="text-sm font-medium">{error}</p>
                </div>
              )}

              <BeautifulButton
                type="submit"
                className="w-full"
                size="lg"
                isLoading={isLoading}
              >
                發送重設連結
              </BeautifulButton>
            </form>

            <div className="mt-6 text-center">
              <a
                href="/student-portal/login"
                className="flex items-center justify-center gap-2 text-primary hover:text-secondary transition-colors font-medium text-sm"
              >
                <ArrowLeft className="w-4 h-4" />
                返回登入頁面
              </a>
            </div>
          </>
        )}
      </motion.div>
    </div>
  );
}
