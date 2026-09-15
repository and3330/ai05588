import React from "react";
import { motion } from "framer-motion";
import { BeautifulButton } from "@/components/ui/beautiful-button";
import { BeautifulInput } from "@/components/ui/beautiful-input";
import { AlertCircle, CheckCircle2, ArrowLeft } from "lucide-react";

export default function ResetPassword() {
  const params = new URLSearchParams(window.location.search);
  const token = params.get("token");

  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(false);

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <div className="text-center space-y-4">
          <AlertCircle className="w-12 h-12 text-destructive mx-auto" />
          <h2 className="text-xl font-bold text-foreground">連結無效</h2>
          <p className="text-muted-foreground">此密碼重設連結無效或已過期。</p>
          <a
            href="/student-portal/forgot-password"
            className="inline-block text-primary hover:text-secondary transition-colors font-medium text-sm underline underline-offset-4"
          >
            重新申請密碼重設 →
          </a>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (newPassword.length < 6) {
      setError("新密碼至少需要 6 個字元");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("兩次輸入的密碼不一致");
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "重設失敗，請稍後再試。");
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
              <h2 className="text-xl font-bold text-green-800 mb-2">密碼已成功重設</h2>
              <p className="text-green-700 text-sm">
                您的密碼已更新，請使用新密碼登入。
              </p>
            </div>
            <a
              href="/student-portal/login"
              className="flex items-center justify-center gap-2 text-primary hover:text-secondary transition-colors font-medium text-sm"
            >
              <ArrowLeft className="w-4 h-4" />
              前往登入
            </a>
          </div>
        ) : (
          <>
            <h1 className="text-3xl font-display font-extrabold text-foreground mb-3">
              重設密碼
            </h1>
            <p className="text-muted-foreground mb-8">
              請輸入您的新密碼。
            </p>

            <form onSubmit={handleSubmit} className="space-y-6">
              <BeautifulInput
                label="新密碼"
                type="password"
                placeholder="至少 6 個字元"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />

              <BeautifulInput
                label="確認新密碼"
                type="password"
                placeholder="再次輸入新密碼"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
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
                確認重設密碼
              </BeautifulButton>
            </form>
          </>
        )}
      </motion.div>
    </div>
  );
}
