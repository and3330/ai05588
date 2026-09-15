import React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useGetMe, getGetMeQueryKey, useLogout } from "@workspace/api-client-react";
import { BeautifulButton } from "@/components/ui/beautiful-button";
import { BeautifulInput } from "@/components/ui/beautiful-input";
import { Loader2, Check, AlertCircle, Eye, EyeOff, ChevronLeft, LogOut } from "lucide-react";
import { useLocation } from "wouter";

function formatExpiry(value?: string | null): string | null {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("zh-TW", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

export function AccountSettings({ onBack }: { onBack: () => void }) {
  const { data: user } = useGetMe();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const membershipExpiry = formatExpiry(user?.membershipExpiresAt);
  const [name, setName] = React.useState(user?.name || "");
  const [savingName, setSavingName] = React.useState(false);
  const [nameError, setNameError] = React.useState<string | null>(null);
  const [nameSuccess, setNameSuccess] = React.useState(false);
  
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showCurrent, setShowCurrent] = React.useState(false);
  const [showNew, setShowNew] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState(false);

  const logoutMutation = useLogout({
    mutation: {
      onSuccess: () => {
        queryClient.removeQueries({ queryKey: getGetMeQueryKey() });
        setLocation("/login");
      }
    }
  });

  const nameChanged = name.trim() !== "" && name.trim() !== (user?.name ?? "");

  async function handleSaveName(e: React.FormEvent) {
    e.preventDefault();
    setNameError(null);
    setNameSuccess(false);
    const trimmed = name.trim();
    if (!trimmed) {
      setNameError("姓名不可為空");
      return;
    }
    setSavingName(true);
    try {
      const res = await fetch(`/api/auth/update-name`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNameError(data.message || "修改失敗");
        return;
      }
      queryClient.setQueryData(getGetMeQueryKey(), (old: typeof user) =>
        old ? { ...old, name: data.name } : old,
      );
      queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
      setNameSuccess(true);
      setTimeout(() => setNameSuccess(false), 4000);
    } catch {
      setNameError("網路錯誤，請稍後再試");
    } finally {
      setSavingName(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (newPassword.length < 6) {
      setError("新密碼至少需要 6 個字元");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("兩次輸入的新密碼不一致");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/auth/change-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ currentPassword, newPassword }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.message || "修改失敗");
        return;
      }

      setSuccess(true);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");

      setTimeout(() => setSuccess(false), 4000);
    } catch {
      setError("網路錯誤，請稍後再試");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6 pb-20">
      <div className="flex items-center gap-3 mb-6 sticky top-0 bg-background/90 backdrop-blur-sm z-10 py-4 -mt-4 -mx-4 px-4 sm:-mx-6 sm:px-6 md:static md:bg-transparent md:p-0 md:m-0">
        <button 
          onClick={onBack}
          className="p-2 -ml-2 rounded-xl text-muted-foreground hover:bg-muted transition-colors"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>
        <h1 className="text-2xl font-display font-bold text-foreground">帳號設定</h1>
      </div>

      <div className="bg-card rounded-3xl p-6 sm:p-8 shadow-sm border border-border">
        <h2 className="text-lg font-bold font-display mb-6 flex items-center gap-2">
          <div className="w-1 h-5 bg-primary rounded-full"></div>
          基本資料
        </h2>
        
        <div className="space-y-6">
          <div>
            <label className="text-sm font-semibold text-foreground/90 font-display block mb-1.5">
              身分
            </label>
            <div className="px-4 py-2.5 bg-muted/50 border border-border/50 rounded-xl inline-block text-sm font-medium text-muted-foreground uppercase">
              {user?.role === 'admin' ? '管理員' : '一般學員'}
            </div>
          </div>

          <form onSubmit={handleSaveName} className="space-y-3">
            <BeautifulInput
              label="姓名"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="輸入您的姓名"
            />

            {nameError && (
              <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 px-4 py-3 rounded-xl border border-red-100">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                {nameError}
              </div>
            )}

            {nameSuccess && (
              <div className="flex items-center gap-2 text-sm text-green-700 bg-green-50 px-4 py-3 rounded-xl border border-green-100">
                <Check className="w-4 h-4 flex-shrink-0" />
                姓名已更新成功
              </div>
            )}

            <div className="pt-2">
              <BeautifulButton type="submit" disabled={savingName || !nameChanged}>
                {savingName ? (
                  <span className="flex items-center gap-2 justify-center">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    儲存中...
                  </span>
                ) : (
                  "儲存姓名"
                )}
              </BeautifulButton>
            </div>
          </form>

          <BeautifulInput 
            label="電子郵件"
            defaultValue={user?.email}
            disabled
          />

          {membershipExpiry && (
            <div>
              <label className="text-sm font-semibold text-foreground/90 font-display block mb-1.5">
                會員有效期限
              </label>
              <div className="px-4 py-3 bg-muted/30 border border-border/50 rounded-xl inline-block text-sm font-medium text-foreground">
                {membershipExpiry}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                您的課程觀看權限將於此日期到期。
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="bg-card rounded-3xl p-6 sm:p-8 shadow-sm border border-border">
        <h2 className="text-lg font-bold font-display mb-6 flex items-center gap-2">
          <div className="w-1 h-5 bg-primary rounded-full"></div>
          修改密碼
        </h2>

        <form onSubmit={handleChangePassword} className="space-y-5">
          <div className="relative">
            <BeautifulInput
              label="目前密碼"
              type={showCurrent ? "text" : "password"}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="輸入目前的密碼"
              required
            />
            <button
              type="button"
              onClick={() => setShowCurrent(!showCurrent)}
              className="absolute right-4 top-[38px] text-muted-foreground hover:text-foreground transition-colors"
            >
              {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          <div className="relative">
            <BeautifulInput
              label="新密碼"
              type={showNew ? "text" : "password"}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="至少 6 個字元"
              required
            />
            <button
              type="button"
              onClick={() => setShowNew(!showNew)}
              className="absolute right-4 top-[38px] text-muted-foreground hover:text-foreground transition-colors"
            >
              {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          <BeautifulInput
            label="確認新密碼"
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="再次輸入新密碼"
            required
          />

          {error && (
            <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 px-4 py-3 rounded-xl border border-red-100">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              {error}
            </div>
          )}

          {success && (
            <div className="flex items-center gap-2 text-sm text-green-700 bg-green-50 px-4 py-3 rounded-xl border border-green-100">
              <Check className="w-4 h-4 flex-shrink-0" />
              密碼已修改成功
            </div>
          )}

          <div className="pt-2">
            <BeautifulButton
              type="submit"
              disabled={submitting || !currentPassword || !newPassword || !confirmPassword}
            >
              {submitting ? (
                <span className="flex items-center gap-2 justify-center">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  修改中...
                </span>
              ) : (
                "確認修改密碼"
              )}
            </BeautifulButton>
          </div>
        </form>
      </div>

      <div className="pt-4">
        <button
          onClick={() => logoutMutation.mutate()}
          disabled={logoutMutation.isPending}
          className="w-full flex items-center justify-center gap-2 p-4 rounded-2xl text-destructive font-medium bg-destructive/10 hover:bg-destructive/20 transition-colors"
        >
          {logoutMutation.isPending ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <LogOut className="w-5 h-5" />
          )}
          登出系統
        </button>
      </div>
    </div>
  );
}
