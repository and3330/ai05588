import React from "react";
import { useQuery } from "@tanstack/react-query";
import { externalBrowserUrl, inAppBrowser, socialApi, type SocialProviders } from "@/lib/social-login";

const button = "flex min-h-14 w-full items-center justify-center gap-3 rounded-2xl px-4 py-3 text-lg font-bold transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/40";

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="h-6 w-6 shrink-0" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

function LineMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-7 w-7 shrink-0" aria-hidden="true" fill="currentColor">
      <path d="M12 3C6.5 3 2 6.6 2 11c0 4 3.6 7.3 8.4 7.9.3.1.8.2.9.5.1.3.1.7 0 1l-.1.9c0 .3-.2 1 .8.6 1.1-.5 5.7-3.4 7.8-5.8C21.3 14.5 22 12.8 22 11c0-4.4-4.5-8-10-8z" />
    </svg>
  );
}

/** The LINE and Google buttons. Shows nothing until the server has keys for at least one of them. */
export function SocialLoginButtons({ divider }: { divider: string }) {
  const { data: providers } = useQuery({
    queryKey: ["social-login-providers"],
    staleTime: 5 * 60_000,
    retry: 1,
    queryFn: () => socialApi<SocialProviders>("providers"),
  });
  const returnTo = new URLSearchParams(window.location.search).get("returnTo");
  const query = returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : "";
  const [lineUrl, setLineUrl] = React.useState<string | null>(null);
  const line = Boolean(providers?.line);

  // iPhones open the LINE app only when the button itself is a link to LINE.
  React.useEffect(() => {
    if (!line) return;
    let current = true;
    fetch(`/api/auth/line/url${query}`, { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => { if (current && typeof data?.url === "string") setLineUrl(data.url); })
      .catch(() => { /* The button still works through /start. */ });
    return () => { current = false; };
  }, [line, query]);

  if (!providers || (!providers.line && !providers.google)) return null;
  const inApp = inAppBrowser(navigator.userAgent);

  return (
    <div className="mb-8" data-testid="social-login">
      <div className="space-y-3">
        {providers.line && (
          <a href={lineUrl ?? `/api/auth/line/start${query}`} className={`${button} bg-[#06C755] text-white`} data-testid="button-line-login">
            <LineMark />用 LINE 登入
          </a>
        )}
        {providers.google && !inApp && (
          <a href={`/api/auth/google/start${query}`} className={`${button} border-2 border-border bg-white text-[#1f1f1f]`} data-testid="button-google-login">
            <GoogleMark />用 Google 登入
          </a>
        )}
        {providers.google && inApp === "line" && (
          <a href={externalBrowserUrl(window.location.href)} className="block py-2 text-center text-base text-primary underline underline-offset-4" data-testid="link-external-browser">
            想用 Google 登入？按這裡改用手機瀏覽器開啟
          </a>
        )}
        {providers.google && inApp === "other" && (
          <p className="text-center text-base text-muted-foreground">想用 Google 登入，請改用 Safari 或 Chrome 開啟本頁。</p>
        )}
      </div>
      <div className="mt-8 flex items-center gap-4 text-base text-muted-foreground">
        <span className="h-px flex-1 bg-border" />{divider}<span className="h-px flex-1 bg-border" />
      </div>
    </div>
  );
}
