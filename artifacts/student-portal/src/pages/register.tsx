import React from "react";
import { useLocation, Link } from "wouter";
import { useRegister, getGetMeQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { motion } from "framer-motion";
import { BeautifulButton } from "@/components/ui/beautiful-button";
import { BeautifulInput } from "@/components/ui/beautiful-input";
import { Sparkles, AlertCircle } from "lucide-react";
import { SocialLoginButtons } from "@/components/social-login-buttons";

// Matches RegisterBody schema from API
const registerSchema = z.object({
  name: z.string().min(1, "請輸入姓名"),
  email: z.string().min(1, "請輸入電子郵件").email("請輸入有效的電子郵件格式"),
  phone: z.string().min(1, "請輸入手機號碼"),
  password: z.string().min(6, "密碼長度至少需要 6 個字元"),
});

type RegisterFormValues = z.infer<typeof registerSchema>;

export default function Register() {
  const [, setLocation] = useLocation();
  const [apiError, setApiError] = React.useState<string | null>(null);
  const queryClient = useQueryClient();

  const form = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", phone: "", password: "" },
  });

  const registerMutation = useRegister({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
        setLocation("/dashboard");
      },
      onError: (error: Error & { data?: { message?: string } }) => {
        setApiError(error.data?.message || "註冊失敗，請換一個信箱試試。");
      }
    }
  });

  const onSubmit = (data: RegisterFormValues) => {
    setApiError(null);
    registerMutation.mutate({ data });
  };

  return (
    <div className="min-h-screen flex bg-background font-sans flex-row-reverse">
      {/* Right Form Section */}
      <div className="w-full lg:w-1/2 flex flex-col justify-center px-6 sm:px-12 lg:px-24 py-12 relative z-10">
        
        {/* Mobile background overlay (hidden on lg) */}
        <div 
          className="absolute inset-0 z-0 opacity-10 lg:hidden"
          style={{
            backgroundImage: `url(${import.meta.env.BASE_URL}images/login-bg.png)`,
            backgroundSize: "cover",
            backgroundPosition: "center",
            transform: "scaleX(-1)"
          }}
        />

        <div className="w-full max-w-md mx-auto relative z-10">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <div className="flex items-center gap-3 mb-10">
              <div className="w-12 h-12 shrink-0 rounded-xl bg-gradient-to-br from-secondary to-primary flex items-center justify-center shadow-lg shadow-secondary/30">
                <Sparkles className="w-6 h-6 text-white" />
              </div>
              <span className="min-w-0 break-words font-display font-bold text-2xl leading-tight text-foreground">
                AI大學|AI University
              </span>
            </div>

            <h1 className="text-4xl font-display font-extrabold text-foreground mb-3">
              免費註冊
            </h1>
            <p className="text-muted-foreground text-lg mb-8">
              免費加入 AI 大學：試看課程、讀知識文章、逛社群討論區，準備好了再買課。
            </p>

            <SocialLoginButtons divider="或用 Email 註冊" />

            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
              <BeautifulInput
                label="真實姓名"
                type="text"
                placeholder="王小明"
                error={form.formState.errors.name?.message}
                {...form.register("name")}
              />

              <BeautifulInput
                label="電子郵件"
                type="email"
                placeholder="name@example.com"
                error={form.formState.errors.email?.message}
                {...form.register("email")}
              />

              <BeautifulInput
                label="手機號碼"
                type="tel"
                placeholder="0912345678"
                error={form.formState.errors.phone?.message}
                {...form.register("phone")}
              />

              <BeautifulInput
                label="設定密碼"
                type="password"
                placeholder="最少 6 個字元"
                error={form.formState.errors.password?.message}
                {...form.register("password")}
              />

              {apiError && (
                <div className="p-4 rounded-xl bg-destructive/10 text-destructive flex items-center gap-3 animate-in slide-in-from-top-2 mt-2">
                  <AlertCircle className="w-5 h-5 shrink-0" />
                  <p className="text-sm font-medium">{apiError}</p>
                </div>
              )}

              <div className="pt-2">
                <BeautifulButton
                  type="submit"
                  className="w-full"
                  size="lg"
                  variant="secondary"
                  isLoading={registerMutation.isPending}
                >
                  免費註冊
                </BeautifulButton>
              </div>
              <p className="text-center text-xs leading-relaxed text-muted-foreground">
                註冊即表示你同意{" "}
                <a href="/terms" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-foreground">服務條款</a>
                {" "}與{" "}
                <a href="/privacy" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-foreground">隱私權政策</a>。
              </p>
            </form>

            <p className="mt-8 text-center text-muted-foreground font-medium">
              已經有帳號了？{" "}
              <Link href="/login" className="text-secondary hover:text-primary transition-colors underline underline-offset-4 decoration-2">
                直接登入
              </Link>
            </p>
          </motion.div>
        </div>
      </div>

      {/* Left Image Section */}
      <div className="hidden lg:block lg:w-1/2 relative overflow-hidden">
        <div className="absolute inset-0 bg-secondary/10 mix-blend-multiply z-10" />
        <img
          src={`${import.meta.env.BASE_URL}images/login-bg.png`}
          alt="AI大學|AI University背景"
          className="absolute inset-0 w-full h-full object-cover transform -scale-x-100"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-background/80 via-transparent to-transparent z-20" />
      </div>
    </div>
  );
}
