import { useEffect, type ReactNode } from "react";
import { Navbar } from "../components/Navbar";
import { PhysicalClassesBanner } from "../components/PhysicalClassesBanner";

/*
 * READINESS BOUNDARY
 * - This page is presentation-only. The external handoff API (auth + response contract) is NOT yet defined.
 * - A parent may pass `instant` / `scheduled` ONLY after a server-verified exchange.
 * - NEVER derive state from query params (mode, watch URL, etc.). A direct visit proves nothing.
 * - The default route therefore renders `unavailable`.
 * - No fbq / conversion tracking here.
 */

export type ThanksState =
  | { kind: "instant"; watchUrl: string; title: string }
  | { kind: "scheduled"; title: string; startsAt?: string }
  | { kind: "unavailable" };

const LINE_URL = "https://lin.ee/xTi1XBz";
const WHATSAPP_URL = "https://wa.me/85251648207";

/** Only credential-free HTTPS URLs on the exact approved SellCase origin are allowed. */
export function safeWatchUrl(raw: string): string | null {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" || u.username || u.password || u.port) return null;
    const h = u.hostname.toLowerCase();
    if (h !== "icta-webinar.com") return null;
    return u.toString();
  } catch {
    return null;
  }
}

function formatTaipei(iso?: string): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat("zh-TW", {
    timeZone: "Asia/Taipei", year: "numeric", month: "long", day: "numeric", weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false,
  }).format(d) + "（台北時間）";
}

const focus = "focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[hsl(258_70%_55%)]";

function Support() {
  return <section aria-labelledby="thanks-support" className="mt-10 border-t border-[hsl(240_25%_86%)] pt-8">
    <h2 id="thanks-support" className="text-sm font-semibold tracking-[0.18em] text-[hsl(240_30%_40%)]">需要協助</h2>
    <p className="mt-2 text-[15px] leading-7 text-[hsl(240_20%_32%)]">找不到連結或有任何問題，直接私訊客服，我們會協助你。</p>
    <div className="mt-4 flex flex-col gap-3 sm:flex-row">
      <a href={LINE_URL} target="_blank" rel="noopener noreferrer" data-testid="link-support-line"
        className={`inline-flex min-h-12 items-center justify-center rounded-full border border-[hsl(240_40%_20%)] px-6 text-[15px] font-semibold text-[hsl(240_45%_16%)] transition-colors hover:bg-[hsl(240_40%_20%)] hover:text-[hsl(40_40%_97%)] ${focus}`}>
        LINE 客服<span className="sr-only">（另開新分頁）</span>
      </a>
      <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" data-testid="link-support-whatsapp"
        className={`inline-flex min-h-12 items-center justify-center rounded-full border border-[hsl(240_40%_20%)] px-6 text-[15px] font-semibold text-[hsl(240_45%_16%)] transition-colors hover:bg-[hsl(240_40%_20%)] hover:text-[hsl(40_40%_97%)] ${focus}`}>
        WhatsApp 客服<span className="sr-only">（另開新分頁）</span>
      </a>
    </div>
  </section>;
}

function Eyebrow({ children }: { children: string }) {
  return <p className="font-mono text-xs tracking-[0.28em] text-[hsl(258_55%_48%)]">{children}</p>;
}

export function PhysicalClassesThanksView({ state }: { state: ThanksState }) {
  let body: ReactNode;
  if (state.kind === "instant") {
    const url = safeWatchUrl(state.watchUrl);
    body = <>
      <Eyebrow>免費體驗課・報名完成</Eyebrow>
      <h1 className="mt-4 text-[clamp(1.9rem,5vw,3rem)] font-black leading-[1.15] text-[hsl(240_50%_14%)]">報名完成，<br />現在就可以開始觀看</h1>
      <p className="mt-4 text-[17px] leading-8 text-[hsl(240_20%_30%)]" data-testid="text-thanks-title">{state.title}</p>
      {url ? <a href={url} target="_blank" rel="noopener noreferrer" data-testid="link-watch-now"
        className={`mt-8 inline-flex min-h-14 w-full items-center justify-center rounded-full bg-[hsl(240_50%_16%)] px-8 text-lg font-bold text-[hsl(40_40%_97%)] shadow-[0_10px_30px_-12px_hsl(258_60%_30%/0.6)] transition-transform hover:-translate-y-0.5 sm:w-auto ${focus}`}>
        立即觀看<span className="sr-only">（另開新分頁）</span>
      </a> : <p role="alert" className="mt-8 rounded-xl bg-[hsl(258_45%_95%)] p-4 text-[15px] leading-7 text-[hsl(240_30%_25%)]" data-testid="status-watch-invalid">
        觀看連結暫時無法開啟，請查看報名通知信中的觀看連結，或聯絡客服協助。
      </p>}
    </>;
  } else if (state.kind === "scheduled") {
    const when = formatTaipei(state.startsAt);
    body = <>
      <Eyebrow>免費體驗課・預約完成</Eyebrow>
      <h1 className="mt-4 text-[clamp(1.9rem,5vw,3rem)] font-black leading-[1.15] text-[hsl(240_50%_14%)]">報名完成，<br />我們上課見</h1>
      <p className="mt-4 text-[17px] leading-8 text-[hsl(240_20%_30%)]" data-testid="text-thanks-title">{state.title}</p>
      {when && <div className="mt-6 rounded-2xl border-l-4 border-[hsl(258_60%_55%)] bg-[hsl(258_45%_96%)] px-5 py-4">
        <p className="text-xs font-semibold tracking-[0.18em] text-[hsl(258_40%_40%)]">上課時間</p>
        <p className="mt-1 text-lg font-bold text-[hsl(240_50%_14%)]" data-testid="text-starts-at">{when}</p>
      </div>}
      <p className="mt-6 text-[16px] leading-8 text-[hsl(240_20%_28%)]">請留意 SellCase 的報名確認與上課通知信，並檢查垃圾郵件匣。</p>
    </>;
  } else {
    body = <>
      <Eyebrow>AI 超級主理人・免費體驗課</Eyebrow>
      <h1 className="mt-4 text-[clamp(1.9rem,5vw,3rem)] font-black leading-[1.15] text-[hsl(240_50%_14%)]" data-testid="status-unavailable">未能確認報名資訊</h1>
      <p className="mt-4 text-[17px] leading-8 text-[hsl(240_20%_30%)]">請查看報名通知信中的觀看連結，或聯絡客服協助。</p>
      <a href="/physical-classes" data-testid="link-back-course"
        className={`mt-6 inline-flex min-h-12 items-center text-[15px] font-semibold text-[hsl(258_55%_42%)] underline underline-offset-4 ${focus}`}>
        回到課程介紹
      </a>
    </>;
  }
  return <article className="relative mx-auto w-full max-w-[720px] px-5 py-12 sm:py-16" data-testid={`thanks-${state.kind}`}>
    <div className="rounded-[28px] bg-[hsl(40_40%_98%)] p-6 shadow-[0_30px_60px_-30px_hsl(240_50%_20%/0.35)] ring-1 ring-[hsl(240_25%_88%)] sm:p-10">
      {body}
      <Support />
    </div>
  </article>;
}

/** Default route: no verified exchange exists yet, so always `unavailable`. */
export default function PhysicalClassesThanks() {
  useEffect(() => {
    const prevTitle = document.title;
    document.title = "報名結果｜AI 超級主理人 — AI大學|AI University";
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex, nofollow";
    document.head.appendChild(meta);
    return () => { document.title = prevTitle; meta.remove(); };
  }, []);
  return <div className="pc-root [--price-banner-h:0px] min-h-[100dvh] bg-[hsl(240_30%_95%)] text-[hsl(240_45%_14%)]">
    <Navbar />
    <main className="pt-[84px]">
      <PhysicalClassesBanner />
      <PhysicalClassesThanksView state={{ kind: "unavailable" }} />
    </main>
  </div>;
}
