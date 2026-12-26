import React from "react";
import { useLocation, Link } from "wouter";
import { useLogin, getGetMeQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { motion } from "framer-motion";
import { BeautifulButton } from "@/components/ui/beautiful-button";
import { BeautifulInput } from "@/components/ui/beautiful-input";
import { AlertCircle } from "lucide-react";
import { SocialLoginButtons } from "@/components/social-login-buttons";
import { socialMessage } from "@/lib/social-login";

// Matches LoginBody schema from API
const loginSchema = z.object({
  email: z.string().min(1, "請輸入電子郵件").email("請輸入有效的電子郵件格式"),
  password: z.string().min(1, "請輸入密碼"),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function Login() {
  const [, setLocation] = useLocation();
  const [apiError, setApiError] = React.useState<string | null>(null);
  const [socialError] = React.useState(() => socialMessage(window.location.search));
  const queryClient = useQueryClient();

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const loginMutation = useLogin({
    mutation: {
      onSuccess: (data) => {
        queryClient.setQueryData(getGetMeQueryKey(), { ...data, membershipExpiresAt: null });
        queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
        const returnTo = new URLSearchParams(window.location.search).get("returnTo");
        if (returnTo) {
          try {
            const target = new URL(returnTo, window.location.origin);
            // Only the course registration page and OAuth consent may receive a cross-artifact return.
            if (target.origin === window.location.origin && (target.pathname === "/physical-classes/checkout" || target.pathname === "/physical-classes/register" || target.pathname === "/oauth/authorize")) {
              window.location.assign(target.pathname + target.search);
              return;
            }
          } catch { /* Invalid destinations keep the normal dashboard flow. */ }
        }
        setLocation("/dashboard");
      },
      onError: (error: Error & { data?: { message?: string } }) => {
        setApiError(error.data?.message || "登入失敗，請檢查帳號密碼。");
      }
    }
  });

  const onSubmit = (data: LoginFormValues) => {
    setApiError(null);
    loginMutation.mutate({ data });
  };

  return (
    <div className="min-h-screen flex bg-background font-sans">
      {/* Left Form Section */}
      <div className="w-full lg:w-1/2 flex flex-col justify-center px-6 sm:px-12 lg:px-24 py-12 relative z-10">
        
        {/* Mobile background overlay (hidden on lg) */}
        <div 
          className="absolute inset-0 z-0 opacity-10 lg:hidden"
          style={{
            backgroundImage: `url(${import.meta.env.BASE_URL}images/login-bg.png)`,
            backgroundSize: "cover",
            backgroundPosition: "center"
          }}
        />

        <div className="w-full max-w-md mx-auto relative z-10">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <div className="flex items-center gap-3 mb-10">
              <img src="/logo-nobg.png" alt="AI大學|AI University" className="w-12 h-12 shrink-0 object-contain" />
              <span className="min-w-0 break-words font-display font-bold text-2xl leading-tight text-foreground">
                AI大學|AI University
              </span>
            </div>

            <h1 className="text-4xl font-display font-extrabold text-foreground mb-3">
              歡迎回來
            </h1>
            <p className="text-muted-foreground text-lg mb-8">
              登入您的帳號，繼續打造專屬的自動賺錢系統。
            </p>

            {socialError && (
              <div role="alert" className="mb-6 p-4 rounded-xl bg-destructive/10 text-destructive flex items-center gap-3">
                <AlertCircle className="w-5 h-5 shrink-0" />
                <p className="text-base font-medium">{socialError}</p>
              </div>
            )}

            <SocialLoginButtons divider="或用 Email 登入" />

            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <BeautifulInput
                label="電子郵件"
                type="email"
                placeholder="name@example.com"
                error={form.formState.errors.email?.message}
                {...form.register("email")}
              />

              <BeautifulInput
                label="密碼"
                type="password"
                placeholder="••••••••"
                error={form.formState.errors.password?.message}
                {...form.register("password")}
              />

              {apiError && (
                <div className="p-4 rounded-xl bg-destructive/10 text-destructive flex items-center gap-3 animate-in slide-in-from-top-2">
                  <AlertCircle className="w-5 h-5 shrink-0" />
                  <p className="text-sm font-medium">{apiError}</p>
                </div>
              )}

              <BeautifulButton
                type="submit"
                className="w-full"
                size="lg"
                isLoading={loginMutation.isPending}
              >
                登入系統
              </BeautifulButton>

              <div className="text-right">
                <a
                  href="/student-portal/forgot-password"
                  className="text-sm text-primary hover:text-secondary transition-colors underline underline-offset-4 decoration-1"
                >
                  忘記密碼？
                </a>
              </div>
            </form>

            <p className="mt-8 text-center text-muted-foreground font-medium">
              還沒有帳號嗎？{" "}
              <Link href="/register" className="text-primary hover:text-secondary transition-colors underline underline-offset-4 decoration-2">
                免費註冊
              </Link>
            </p>
          </motion.div>
        </div>
      </div>

      {/* Right Image Section */}
      <div className="hidden lg:block lg:w-1/2 relative overflow-hidden">
        <div className="absolute inset-0 bg-primary/10 mix-blend-multiply z-10" />
        <img
          src={`${import.meta.env.BASE_URL}images/login-bg.png`}
          alt="AI大學|AI University背景"
          className="absolute inset-0 w-full h-full object-cover"
        />
        {/* Decorative elements */}
        <div className="absolute inset-0 bg-gradient-to-t from-background/80 via-transparent to-transparent z-20" />
        <div className="absolute bottom-16 left-16 right-16 z-30 glass-panel p-8 rounded-3xl border border-white/20">
          <p className="text-2xl font-display font-medium text-foreground/90 leading-relaxed italic">
            「最好的投資，就是投資在自己的腦袋上。讓 AI 成為你的超級員工，為你帶來不間斷的被動收入。」
          </p>
          <div className="mt-6 flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-white font-bold font-display shadow-lg">
              AN
            </div>
            <div>
              <p className="font-bold text-foreground">ANDY 小安老師</p>
              <p className="text-sm text-foreground/70">AI大學|AI University 創辦人</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
