import React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { getGetMeQueryKey, useGetMe, useLogout } from "@workspace/api-client-react";
import { BigButton, BigLink, EasyCard, EasyTitle } from "@/components/easy/easy-ui";
import { AccountSettings } from "@/components/settings/account-settings";
import { usePortalView } from "@/hooks/use-portal-view";
import { useLang } from "@/lib/i18n";

export default function EasyMe() {
  const { data: user } = useGetMe();
  const { view, update } = usePortalView();
  const { lang, setLang } = useLang();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const [account, setAccount] = React.useState(false);
  const [leaving, setLeaving] = React.useState(false);
  const [hasDownloads, setHasDownloads] = React.useState(false);
  const logout = useLogout({
    mutation: {
      onSuccess: () => {
        setLocation("/login");
        queryClient.removeQueries({ queryKey: getGetMeQueryKey() });
      },
    },
  });
  React.useEffect(() => {
    fetch("/api/digital-downloads/summary", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : { count: 0 })).then((d) => setHasDownloads(Number(d.count) > 0)).catch(() => undefined);
  }, []);

  if (account) return <AccountSettings onBack={() => setAccount(false)} />;
  return (
    <div className="space-y-5">
      <EasyTitle>{user?.name}</EasyTitle>
      <EasyCard className="space-y-4 p-4">
        <h2 className="text-xl font-black tracking-normal">字的大小</h2>
        <div className="grid grid-cols-2 gap-3">
          {([["large", "大"], ["xlarge", "特大"]] as const).map(([size, label]) => (
            <BigButton key={size} tone={view?.size === size ? "main" : "plain"} aria-pressed={view?.size === size} onClick={() => update({ size })} data-testid={`easy-size-${size}`}>{label}</BigButton>
          ))}
        </div>
      </EasyCard>
      <EasyCard className="space-y-4 p-4">
        <h2 className="text-xl font-black tracking-normal">現在是簡易版</h2>
        <p>進階版有 AI 工具、積分、資源下載和推廣。課程和進度都一樣，隨時可以換回來。</p>
        <BigButton onClick={() => { update({ mode: "full" }); setLocation("/dashboard"); }} data-testid="easy-to-full">換成進階版</BigButton>
      </EasyCard>
      <EasyCard className="space-y-4 p-4">
        <h2 className="text-xl font-black tracking-normal">文字</h2>
        <div className="grid grid-cols-2 gap-3">
          <BigButton tone={lang === "tw" ? "main" : "plain"} aria-pressed={lang === "tw"} onClick={() => lang !== "tw" && setLang("tw")}>繁體</BigButton>
          <BigButton tone={lang === "cn" ? "main" : "plain"} aria-pressed={lang === "cn"} onClick={() => lang !== "cn" && setLang("cn")}>简体</BigButton>
        </div>
      </EasyCard>
      {hasDownloads && <BigLink tone="quiet" href="/my-downloads">我的下載</BigLink>}
      <BigButton tone="quiet" onClick={() => setAccount(true)}>改名字或密碼</BigButton>
      {leaving ? (
        <EasyCard className="space-y-4 p-4">
          <p className="text-lg font-bold">確定要登出嗎？下次要重新輸入 Email 和密碼。</p>
          <BigButton tone="main" onClick={() => setLeaving(false)}>不登出</BigButton>
          <BigButton tone="quiet" disabled={logout.isPending} onClick={() => logout.mutate()} data-testid="easy-logout-confirm">{logout.isPending ? "登出中…" : "登出"}</BigButton>
          {logout.isError && <p role="alert" className="font-bold text-red-700">登出沒有成功，請再按一次。</p>}
        </EasyCard>
      ) : <BigButton tone="quiet" onClick={() => setLeaving(true)} data-testid="easy-logout">登出</BigButton>}
    </div>
  );
}
