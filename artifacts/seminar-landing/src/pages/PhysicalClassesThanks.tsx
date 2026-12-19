import { useEffect, useState, type ReactNode } from "react";
import { loadHandoff, type HandoffResult } from "../lib/sellcaseHandoff";
import { staffPixel } from "../lib/staffPixel";
import { Navbar } from "../components/Navbar";
import { PhysicalClassesBanner } from "../components/PhysicalClassesBanner";
import { SEMINAR_WEBINAR_ID } from "../lib/seminar";
import { SEMINAR_COURSES, courseFunnel } from "../lib/courseSeminar";

/*
 * READINESS BOUNDARY
 * - State comes ONLY from a server-verified exchange or its session-bound saved result.
 * - NEVER derive state from query params (mode, watch URL, etc.). A direct visit proves nothing.
 * - Tokens and watch URLs must never enter tracking parameters.
 */

export type ThanksState =
  | { kind: "instant"; watchUrl?: string; title: string }
  | { kind: "scheduled"; title: string; startsAt?: string; watchUrl?: string }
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
    <p className="mt-2 text-[15px] leading-7 text-[hsl(240_20%_32%)]">若未出現「加入直播間／立即觀看」按鈕，或點擊後無法進入，請前往 LINE 客服詢問，我們會協助你確認報名與觀看方式。</p>
    <div className="mt-4 flex flex-col gap-3 sm:flex-row">
      <a href={LINE_URL} target="_blank" rel="noopener noreferrer" data-testid="link-support-line"
        className={`inline-flex min-h-12 items-center justify-center rounded-full border border-[hsl(240_40%_20%)] px-6 text-[15px] font-semibold text-[hsl(240_45%_16%)] transition-colors hover:bg-[hsl(240_40%_20%)] hover:text-[hsl(40_40%_97%)] ${focus}`}>
        前往 LINE 客服詢問<span className="sr-only">（另開新分頁）</span>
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

export function PhysicalClassesThanksView({ state, entrepreneur = false, course }: { state: ThanksState; entrepreneur?: boolean; course?: { name: string; href: string } }) {
  let body: ReactNode;
  const session = "免費 75 分鐘線上說明會";
  if (state.kind === "instant") {
    const url = state.watchUrl ? safeWatchUrl(state.watchUrl) : null;
    body = <>
      <Eyebrow>{`${session}・報名完成`}</Eyebrow>
      <h1 className="mt-4 text-[clamp(1.9rem,5vw,3rem)] font-black leading-[1.15] text-[hsl(240_50%_14%)]">報名完成{url && <>，<br />現在就可以開始觀看</>}</h1>
      <p className="mt-4 text-[17px] leading-8 text-[hsl(240_20%_30%)]" data-testid="text-thanks-title">{state.title.replace(/50\s*分鐘/g, "75 分鐘").replace(/體驗課/g, "說明會")}</p>
      {url ? <a href={url} target="_blank" rel="noopener noreferrer" data-testid="link-watch-now"
        className={`mt-8 inline-flex min-h-14 w-full items-center justify-center rounded-full bg-[hsl(240_50%_16%)] px-8 text-lg font-bold text-[hsl(40_40%_97%)] shadow-[0_10px_30px_-12px_hsl(258_60%_30%/0.6)] transition-transform hover:-translate-y-0.5 sm:w-auto ${focus}`}>
        立即觀看<span className="sr-only">（另開新分頁）</span>
      </a> : <p role="alert" className="mt-8 rounded-xl bg-[hsl(258_45%_95%)] p-4 text-[15px] leading-7 text-[hsl(240_30%_25%)]" data-testid="status-watch-invalid">
        觀看連結暫時無法開啟，請查看報名通知信中的觀看連結，或聯絡客服協助。
      </p>}
    </>;
  } else if (state.kind === "scheduled") {
    const when = formatTaipei(state.startsAt);
    const url = state.watchUrl ? safeWatchUrl(state.watchUrl) : null;
    body = <>
      <Eyebrow>{`${session}・預約完成`}</Eyebrow>
      <h1 className="mt-4 text-[clamp(1.9rem,5vw,3rem)] font-black leading-[1.15] text-[hsl(240_50%_14%)]">報名完成，<br />{course ? "我們說明會見" : "我們上課見"}</h1>
      <p className="mt-4 text-[17px] leading-8 text-[hsl(240_20%_30%)]" data-testid="text-thanks-title">{state.title.replace(/50\s*分鐘/g, "75 分鐘").replace(/體驗課/g, "說明會")}</p>
      {when && <div className="mt-6 rounded-2xl border-l-4 border-[hsl(258_60%_55%)] bg-[hsl(258_45%_96%)] px-5 py-4">
        <p className="text-xs font-semibold tracking-[0.18em] text-[hsl(258_40%_40%)]">{course ? "說明會時間" : "上課時間"}</p>
        <p className="mt-1 text-lg font-bold text-[hsl(240_50%_14%)]" data-testid="text-starts-at">{when}</p>
      </div>}
      {url ? <>
        <a href={url} target="_blank" rel="noopener noreferrer" data-testid="link-join-webinar"
          className={`mt-8 inline-flex min-h-14 w-full items-center justify-center rounded-full bg-[hsl(240_50%_16%)] px-8 text-lg font-bold text-[hsl(40_40%_97%)] shadow-[0_10px_30px_-12px_hsl(258_60%_30%/0.6)] transition-transform hover:-translate-y-0.5 sm:w-auto ${focus}`}>
          加入直播間<span className="sr-only">（另開新分頁）</span>
        </a>
        <p className="mt-3 text-sm leading-7 text-[hsl(240_20%_30%)]">可先開啟直播間查看場次資訊，實際開放觀看時間依直播間安排。</p>
      </> : <p role="alert" className="mt-8 rounded-xl bg-[hsl(258_45%_95%)] p-4 text-[15px] leading-7 text-[hsl(240_30%_25%)]" data-testid="status-watch-invalid">
        目前未取得有效的直播間連結，請查看報名通知信中的觀看連結，或聯絡客服協助。
      </p>}
      <p className="mt-6 text-[16px] leading-8 text-[hsl(240_20%_28%)]">請留意 SellCase 的報名確認與{course ? "說明會" : "上課"}通知信，並檢查垃圾郵件匣。</p>
    </>;
  } else {
    body = <>
      <Eyebrow>{`${course?.name || (entrepreneur ? "AI 創業家" : "AI 超級員工")}・${session}`}</Eyebrow>
      <h1 className="mt-4 text-[clamp(1.9rem,5vw,3rem)] font-black leading-[1.15] text-[hsl(240_50%_14%)]" data-testid="status-unavailable">未能確認報名資訊</h1>
      <p className="mt-4 text-[17px] leading-8 text-[hsl(240_20%_30%)]">請查看報名通知信中的觀看連結，或聯絡客服協助。</p>
      <a href={course ? course.href : entrepreneur ? "/" : "/physical-classes"} data-testid="link-back-course"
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

/**
 * Query strings never determine a successful registration.
 * - `entrepreneur`: legacy /thank-you, verifies the old AI 創業家 handoff funnel.
 * - `vibecoding`: /physical-classes/thanks/vibecoding. AI 創業家 now registers for the shared
 *   AI 超級員工 live room, so the result is verified on the "staff" funnel, but the page shows
 *   AI 創業家 content and conversion. The URL keeps the /physical-classes/thanks prefix that the
 *   Meta custom conversion matches on its PageView.
 */
export default function PhysicalClassesThanks({ entrepreneur = false, vibecoding = false, courseSlug }: { entrepreneur?: boolean; vibecoding?: boolean; courseSlug?: string }) {
  // An unknown course still gets its result checked by the server; it only loses the friendly name.
  const course = courseSlug ? SEMINAR_COURSES[courseSlug] ?? { name: "AI 大學", href: "/" } : undefined;
  const showEntrepreneur = entrepreneur || vibecoding;
  const [result, setResult] = useState<HandoffResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    let trackingTimer: ReturnType<typeof setInterval> | undefined;
    loadHandoff(courseSlug ? courseFunnel(courseSlug) : entrepreneur ? "entrepreneur" : "staff").then(data => {
      if (!active) return;
      if (entrepreneur && data.webinarId !== SEMINAR_WEBINAR_ID) throw new Error("報名資料與目前直播間不符");
      setResult(data); setLoading(false);
      // Inside the SellCase iframe no conversion is sent: the parent navigates to this thanks URL
      // and the top-level page sends PageView, CompleteRegistration and sign_up exactly once.
      const embedded = window.parent !== window;
      if (!embedded && (showEntrepreneur || courseSlug)) {
        const trackSignup = () => {
          if (typeof window.gtag !== "function") return;
          const key = `${courseSlug ? `course-${courseSlug}` : "entrepreneur"}-signup:${data.registrationId}`;
          try {
            if (!sessionStorage.getItem(key)) {
              window.gtag("event", "sign_up", { method: "sellcase", webinar_id: data.webinarId });
              sessionStorage.setItem(key, "1");
            }
          } catch { /* Analytics must not interrupt access to the watch link. */ }
        };
        trackSignup();
      }
      if (embedded) {
        // The parent verifies origin/source AND fetches the session result itself.
        window.parent.postMessage({ type: "ai-university:handoff-ready" }, window.location.origin);
      } else if (!courseSlug) {
        const track = () => {
          if (typeof window.fbq !== "function") return;
          staffPixel("CompleteRegistration", {
            ...(showEntrepreneur ? { content_name: "AI創業家 線上說明會", content_ids: ["vibecoding"] } : {}),
            webinar_id: data.webinarId, currency: "TWD", value: 0 },
            `registration:${data.registrationId}`);
          if (trackingTimer) clearInterval(trackingTimer);
        };
        trackingTimer = setInterval(track, 1000);
        track();
      }
    }).catch(e => { if (active) { setError(e.message); setLoading(false); } });
    return () => { active = false; if (trackingTimer) clearInterval(trackingTimer); };
  }, [entrepreneur, showEntrepreneur, courseSlug]);
  useEffect(() => {
    const prevTitle = document.title;
    document.title = `報名結果｜${course ? course.name : showEntrepreneur ? "AI 創業家" : "AI 超級員工"} — AI大學|AI University`;
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex, nofollow";
    document.head.appendChild(meta);
    return () => { document.title = prevTitle; meta.remove(); };
  }, [showEntrepreneur, course?.name]);
  return <div className="pc-root [--price-banner-h:0px] min-h-[100dvh] bg-[hsl(240_30%_95%)] text-[hsl(240_45%_14%)]">
    <Navbar />
    <main className="pt-[84px]">
      {!showEntrepreneur && !course && <PhysicalClassesBanner />}
      {loading ? <p role="status" className="p-12 text-center">正在確認報名資訊，請稍候…</p> : <>
        {error && <p role="alert" className="mx-auto max-w-[720px] px-5 pt-6 text-center">{error}</p>}
        <PhysicalClassesThanksView state={result || { kind: "unavailable" }} entrepreneur={showEntrepreneur} course={course} />
      </>}
    </main>
  </div>;
}
