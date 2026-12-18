import { useEffect } from "react";
import { Navbar } from "../components/Navbar";
import { startAiStarterKidsThanks } from "../lib/aiStarterKidsPixel";

/*
 * Thanks page for the AI 大學幼幼班 free in-person seminar: /seminar-thanks/ai-starter-kids.
 * Sign-up happens on SellCase (Event Series), so there is no handoff to verify here and the
 * page shows no personal data. Meta Pixel 800026856512330: PageView from index.html,
 * CompleteRegistration from startAiStarterKidsThanks (top-level window only, once per load).
 */

const LINE_URL = "https://lin.ee/xTi1XBz";
const WHATSAPP_URL = "https://wa.me/85251648207";
const focus = "focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[hsl(258_70%_55%)]";
const supportButton = `inline-flex min-h-12 items-center justify-center rounded-full border border-[hsl(240_40%_20%)] px-6 text-[15px] font-semibold text-[hsl(240_45%_16%)] transition-colors hover:bg-[hsl(240_40%_20%)] hover:text-[hsl(40_40%_97%)] ${focus}`;

export default function AiStarterKidsThanks() {
  useEffect(() => startAiStarterKidsThanks(), []);
  useEffect(() => {
    const prevTitle = document.title;
    document.title = "報名完成｜AI 大學幼幼班 — AI大學|AI University";
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex, nofollow";
    document.head.appendChild(meta);
    return () => { document.title = prevTitle; meta.remove(); };
  }, []);
  return <div className="[--price-banner-h:0px] min-h-[100dvh] bg-[hsl(240_30%_95%)] text-[hsl(240_45%_14%)]">
    <Navbar />
    <main className="pt-[84px]">
      <article className="relative mx-auto w-full max-w-[720px] px-5 py-12 sm:py-16" data-testid="ai-starter-kids-thanks">
        <div className="rounded-[28px] bg-[hsl(40_40%_98%)] p-6 shadow-[0_30px_60px_-30px_hsl(240_50%_20%/0.35)] ring-1 ring-[hsl(240_25%_88%)] sm:p-10">
          <p className="font-mono text-xs tracking-[0.28em] text-[hsl(258_55%_48%)]">AI 大學幼幼班・免費實體說明會</p>
          <h1 className="mt-4 text-[clamp(1.9rem,5vw,3rem)] font-black leading-[1.15] text-[hsl(240_50%_14%)]">報名完成，<br />我們說明會見！</h1>
          <p className="mt-4 text-[17px] leading-8 text-[hsl(240_20%_30%)]">
            請留意 SellCase 寄出的報名確認與場次通知信，信裡有你報名的地點與時間；沒收到的話，請檢查垃圾郵件匣。
          </p>
          <div className="mt-6 rounded-2xl border-l-4 border-[hsl(258_60%_55%)] bg-[hsl(258_45%_96%)] px-5 py-4">
            <p className="text-xs font-semibold tracking-[0.18em] text-[hsl(258_40%_40%)]">當天要帶什麼</p>
            <p className="mt-1 text-lg font-bold text-[hsl(240_50%_14%)]">只要帶手機，就能全程參與。</p>
          </div>
          <section aria-labelledby="kids-thanks-support" className="mt-10 border-t border-[hsl(240_25%_86%)] pt-8">
            <h2 id="kids-thanks-support" className="text-sm font-semibold tracking-[0.18em] text-[hsl(240_30%_40%)]">需要協助</h2>
            <p className="mt-2 text-[15px] leading-7 text-[hsl(240_20%_32%)]">沒收到通知信、想改場次，或有其他問題，請找客服，我們會協助你確認報名。</p>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              <a href={LINE_URL} target="_blank" rel="noopener noreferrer" data-testid="link-support-line" className={supportButton}>
                前往 LINE 客服詢問<span className="sr-only">（另開新分頁）</span>
              </a>
              <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" data-testid="link-support-whatsapp" className={supportButton}>
                WhatsApp 客服<span className="sr-only">（另開新分頁）</span>
              </a>
            </div>
            <a href="/course/ai-starter" data-testid="link-back-course"
              className={`mt-6 inline-flex min-h-12 items-center text-[15px] font-semibold text-[hsl(258_55%_42%)] underline underline-offset-4 ${focus}`}>
              回到 AI 幼幼班課程介紹
            </a>
          </section>
        </div>
      </article>
    </main>
  </div>;
}
