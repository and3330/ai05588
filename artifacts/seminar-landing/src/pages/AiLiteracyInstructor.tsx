import { useEffect, type ReactNode } from "react";
import { MotionConfig } from "framer-motion";
import {
  BookOpenCheck, Check, ChevronDown, Gamepad2, GraduationCap, Megaphone, MessageCircle,
  Presentation, ShieldCheck, Sparkles, Users, Wand2, X,
} from "lucide-react";
import { tracking } from "../lib/tracking";
import { TextAnimate } from "@/components/magicui/text-animate";
import { BlurFade } from "@/components/magicui/blur-fade";
import { MagicCard, MAGIC_CARD_CSS } from "@/components/magicui/magic-card";
import { FlickeringGrid } from "@/components/magicui/flickering-grid";

/**
 * 華人 AI 國際講師培訓班 (/course/ai-literacy-instructor): a stand-alone recruiting page with its own header and footer.
 * The only call to action is the free briefing, booked on LINE until its own sign-up form exists.
 * Prices, training dates and the certificate issuer are not on the page: they are not settled yet.
 */

const base = import.meta.env.BASE_URL.replace(/\/$/, "");
const LINE_URL = "https://lin.ee/xTi1XBz";
const CTA_LABEL = "加 LINE 報名免費說明會";

const BLOCKERS = [
  { title: "沒有教材", note: "想開 AI 課，卻要自己從零寫簡報、講稿和作業。" },
  { title: "不會帶班", note: "懂 AI 是一回事，讓一整班學生坐得住、願意學是另一回事。" },
  { title: "招不到學生", note: "課準備好了，卻不知道學生從哪裡來。" },
];

const ANSWERS = [
  { icon: BookOpenCheck, title: "教材", note: "AI 大學幼幼班與兒童 AI 素養班，簡報、講稿、作業一次給你，每月更新。" },
  { icon: Gamepad2, title: "帶班", note: "用遊戲化五大系統，讓學生自己想學。" },
  { icon: Megaphone, title: "招生", note: "開賣啦自動說明會、SellCase 收單頁，AI 幫你找學生。" },
];

const MODULES = [
  { icon: Users, title: "講師心態與影響力", covers: "講師角色、表達與溝通、班級經營、家長溝通", outcome: "站上台帶得動一個班" },
  { icon: Gamepad2, title: "遊戲化五大系統", covers: "前導期影響力、競爭模式、關卡設計、獎勵機制、課程運行", outcome: "讓學生自己想學" },
  { icon: Sparkles, title: "AI 素養本體", covers: "提問力、判斷 AI 對錯、隱私與安全、創作標示「AI 生成」", outcome: "教對的 AI 觀念" },
  { icon: Presentation, title: "幼幼班與兒童班教材", covers: "兩套課程逐堂拆解：流程、簡報、作業、常見問題", outcome: "照著教材就能開課" },
  { icon: Wand2, title: "AI 備課", covers: "用 AI 寫教案、做簡報、教具、學習單、關卡卡", outcome: "備課從幾天縮到幾小時" },
  { icon: Megaphone, title: "AI 招生", covers: "說明會銷講稿、開賣啦自動直播、SellCase 收單、社群貼文", outcome: "自己招得到學生" },
];

const CLASSES = [
  { title: "兒童 AI 素養班", who: "約 8–12 歲", note: "用遊戲化方式教提問、判斷、創作與安全。" },
  { title: "AI 大學幼幼班", who: "全齡大人入門", note: "教一般人把 AI 用起來。" },
];

const FORMATS = [
  { title: "線上課", note: "六大模組的影音與講義，365 天可重看。" },
  { title: "實體訓練", note: "遊戲化實作與試教演練，北中南開班；海外學員可以線上參加。" },
  { title: "講師社群", note: "每月一場線上更新，教材永遠不會老。" },
];

const STEPS = [
  { tag: "Practice", title: "訓練", note: "完成線上課與實體訓練，用 AI 備課，交出你的第一份試教教案。" },
  { tag: "Makes", title: "考核", note: "20 分鐘試教，看教材掌握、遊戲化運用、現場互動、AI 觀念與安全守則。通過才發證，沒通過可以免費重考一次。" },
  { tag: "Perfect", title: "實習開課", note: "通過考核，我們幫你開一場實習班，讓你正式對外試講試教，結束後給你一份回饋報告。" },
];

const AUDIENCE = [
  { title: "想斜槓的人", note: "上班族、全職媽媽、退休族，想多一份教學收入。" },
  { title: "已經在教學的人", note: "才藝老師、補教老師、培訓師、校園老師，想在課程裡加上 AI。" },
  { title: "機構負責人", note: "才藝教室、補習班、安親班，想開 AI 課但沒有教材和師資。" },
  { title: "AI 大學學員", note: "已經會用 AI，想從「學」變成「教」。" },
];

const NOT_FOR = ["只想拿一張證書、沒打算開課的人。", "期待「上完保證月入多少」的人。"];

const BENEFITS = [
  { title: "教材授權", note: "幼幼班完整教材：簡報、講稿、作業、學習單。" },
  { title: "認證證書", note: "註明可教授的班別、證號與有效期限。" },
  { title: "實習開課", note: "通過考核後，總部幫你開一場實習班。" },
  { title: "招生系統", note: "開賣啦自動說明會、銷講稿模板與 SellCase 收單頁。" },
  { title: "開課分潤", note: "通過認證後開正式班，依學生來源與總部拆分學費。" },
  { title: "講師社群", note: "一年講師社群，每月教材更新。" },
  { title: "送 AI 創業家課程", note: "讓你做出自己的招生網站。" },
];

const RULES = [
  "不拿孩子的照片去生成寫真、換臉或做任何 AI 影像；示範只用虛構角色或教材內建素材。",
  "不要求孩子註冊有年齡限制的 AI 帳號；上課用講師示範或教室共用環境。",
  "不蒐集、不外流學生個資。",
  "AI 產出的作品要標示「AI 生成」。",
  "不對家長或學員承諾收入或升學成果。",
];

const FAQS = [
  { q: "我不太會 AI 可以報嗎？", a: "可以。不需要 AI 基礎，訓練裡會先補完幼幼班內容。" },
  { q: "上完一定賺得到錢嗎？", a: "我們不保證收入。能保證的是：通過考核後，我們幫你開一場實習班。" },
  { q: "沒通過考核怎麼辦？", a: "可以免費重考一次。" },
  { q: "海外可以報嗎？", a: "可以，線上參加訓練與考核。" },
  { q: "要花多少時間？", a: "除了線上課與實體訓練，你需要有空完成試教與考核，並參加一場實習開課。" },
  { q: "費用與開課日期呢？", a: "方案、費用與實體訓練場次，會在免費說明會裡完整說明，聽完再決定就好。" },
];

// A stand-alone page with its own dark look, so the colours are spelled out here instead of using the site theme.
const GOLD = "text-[#e3c27a]";
const primary = "inline-flex min-h-12 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#f1d79a] via-[#e3c27a] to-[#c79a45] px-7 text-base font-black text-[#17120a] shadow-lg shadow-[#e3c27a]/20 hover:brightness-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f1d79a]";
const box = "mx-auto w-full max-w-[1100px] px-4 sm:px-6 lg:px-8";
const card = "rounded-2xl border border-white/10 bg-white/[0.04]";
const muted = "text-white/65";

// Motion (Magic UI, adapted to framer-motion): headings blur in on scroll, cards follow the pointer with a gold
// spotlight, and a faint flickering gold grid sits behind the hero and the final call to action.
const DARK_CARD = { background: "#141417", border: "rgba(255,255,255,.10)", gradientFrom: "#f1d79a", gradientTo: "#c79a45", gradientColor: "rgba(227,194,122,.13)" };
const GOLD_CARD = { ...DARK_CARD, background: "#1a1813", border: "rgba(227,194,122,.30)", gradientColor: "rgba(227,194,122,.18)" };

function Card({ children, className = "", gold = false, as = "div" }: { children: ReactNode; className?: string; gold?: boolean; as?: "div" | "li" }) {
  return <MagicCard as={as} className={`rounded-2xl ${className}`} {...(gold ? GOLD_CARD : DARK_CARD)}>{children}</MagicCard>;
}

function TechBackdrop({ opacity = 0.2 }: { opacity?: number }) {
  return (
    <div className="ali-backdrop" aria-hidden="true">
      <FlickeringGrid squareSize={3} gridGap={8} flickerChance={0.12} color="#e3c27a" maxOpacity={opacity} />
    </div>
  );
}

const PAGE_CSS = `
.ali-backdrop{position:absolute;inset:0;z-index:0;pointer-events:none;overflow:hidden;-webkit-mask-image:radial-gradient(ellipse 70% 65% at 50% 40%,#000 20%,transparent 78%);mask-image:radial-gradient(ellipse 70% 65% at 50% 40%,#000 20%,transparent 78%)}
.ali .mc:hover{box-shadow:0 16px 38px rgba(0,0,0,.5),0 0 28px rgba(227,194,122,.08)}
`;

function Head({ eyebrow, title, note, center = false }: { eyebrow: string; title: string; note?: string; center?: boolean }) {
  return (
    <BlurFade className={`mb-7 sm:mb-10 ${center ? "text-center" : ""}`}>
      <p className={`mb-2 text-xs font-bold uppercase tracking-[0.28em] ${GOLD}`}>{eyebrow}</p>
      <h2 className="text-balance text-2xl font-black leading-tight text-white sm:text-4xl">{title}</h2>
      {note && <p className={`mt-3 max-w-2xl text-sm leading-relaxed sm:text-base ${muted} ${center ? "mx-auto" : ""}`}>{note}</p>}
    </BlurFade>
  );
}

function Cta({ source, className = "", label = CTA_LABEL }: { source: string; className?: string; label?: string }) {
  return (
    <a href={LINE_URL} target="_blank" rel="noopener noreferrer" className={`${primary} ${className}`}
      data-testid={`instructor-cta-${source}`} onClick={() => tracking.ctaClick(CTA_LABEL, `instructor_${source}`)}>
      <MessageCircle className="h-5 w-5" aria-hidden="true" />{label}
    </a>
  );
}

export default function AiLiteracyInstructor() {
  useEffect(() => { document.title = "華人 AI 國際講師培訓班｜拿 AI 大學的教材，開你的第一堂 AI 課｜AI大學|AI University"; }, []);

  return (
    <MotionConfig reducedMotion="user">
    <div className="ali min-h-screen bg-[#0a0a0c] pb-24 text-white selection:bg-[#e3c27a]/30">
      <style>{PAGE_CSS + MAGIC_CARD_CSS}</style>
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0a0a0c]/85 backdrop-blur">
        <div className={`${box} flex h-14 items-center justify-between gap-3`}>
          <a href={`${base}/`} className="flex min-w-0 items-center gap-2" aria-label="AI 大學首頁">
            <img src="/logo-nobg.png" alt="" className="h-7 w-7 object-contain" />
            <span className="truncate text-base font-black tracking-tight"><span className={GOLD}>AI</span> 大學</span>
          </a>
          <nav aria-label="頁面段落" className="hidden items-center gap-6 text-sm font-bold text-white/70 md:flex">
            <a href="#curriculum" className="hover:text-white">課程內容</a>
            <a href="#steps" className="hover:text-white">認證三步驟</a>
            <a href="#benefits" className="hover:text-white">講師權益</a>
            <a href="#faq" className="hover:text-white">常見問題</a>
          </nav>
          <Cta source="header" label="報名說明會" className="!min-h-10 !px-4 !text-sm" />
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(227,194,122,0.18),transparent_60%)]" />
          <TechBackdrop />
          <div className={`${box} relative py-16 text-center sm:py-24`}>
            <BlurFade>
              <p className={`inline-flex items-center gap-1.5 rounded-full border border-[#e3c27a]/40 bg-[#e3c27a]/10 px-4 py-1.5 text-xs font-bold tracking-wide ${GOLD}`}>
                <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />AI 大學認證講師・第一期只收 20 人
              </p>
            </BlurFade>
            <h1 className="mt-6 text-balance text-4xl font-black leading-[1.12] tracking-tight sm:text-6xl">
              <TextAnimate as="span" startOnView={false} delay={0.15} duration={0.6} className="whitespace-nowrap">華人 AI 國際</TextAnimate>
              <BlurFade delay={0.6} duration={0.7} className="inline-block whitespace-nowrap">
                <span className="bg-gradient-to-r from-[#f1d79a] to-[#c79a45] bg-clip-text text-transparent">講師培訓班</span>
              </BlurFade>
            </h1>
            <p className={`mt-3 text-xs font-bold uppercase tracking-[0.3em] ${muted}`}>AI Literacy × Gamified Teaching × Instructor</p>
            <TextAnimate as="p" by="character" startOnView={false} delay={1.0} duration={1.1}
              className="mx-auto mt-6 max-w-2xl text-balance text-xl font-black leading-snug sm:text-2xl">不用自己寫課，拿 AI 大學的教材，開你的第一堂 AI 課</TextAnimate>
            <BlurFade delay={1.5}>
              <p className={`mx-auto mt-3 max-w-xl text-base leading-relaxed sm:text-lg ${muted}`}>
                用遊戲化教學教 AI 素養。上完就能教兒童 AI 素養班，也能教全齡大人的 AI 幼幼班。
              </p>
              <div className="mt-8 flex flex-col items-center gap-3">
                <Cta source="hero" />
                <p className={`text-sm ${muted}`}>40 分鐘線上說明會，先聽完再決定。</p>
              </div>
            </BlurFade>
            <ul className="mx-auto mt-10 grid max-w-3xl grid-cols-2 gap-3 text-left sm:grid-cols-4">
              {[["現成教材", "簡報、講稿、作業"], ["試教考核", "20 分鐘，通過才發證"], ["實習開課", "總部幫你開一場"], ["1,300+", "AI 大學學員的教學經驗"]].map(([big, small]) => (
                <Card as="li" key={big} className="p-4">
                  <p className={`text-lg font-black ${GOLD}`}>{big}</p>
                  <p className={`mt-0.5 text-xs leading-relaxed ${muted}`}>{small}</p>
                </Card>
              ))}
            </ul>
          </div>
        </section>

        <section className="border-t border-white/10 py-14 sm:py-20">
          <div className={box}>
            <Head eyebrow="Why now" title="孩子每天都在用 AI，家長卻不知道該怎麼教"
              note="大人想學 AI，卻找不到聽得懂的老師。而你想開 AI 課，卻卡在三件事。" />
            <div className="grid gap-4 sm:grid-cols-3">
              {BLOCKERS.map((item, index) => (
                <Card key={item.title} className="p-5 sm:p-6">
                  <p className={`text-xs font-bold tracking-[0.2em] ${muted}`}>卡關 0{index + 1}</p>
                  <h3 className="mt-1 text-xl font-black">{item.title}</h3>
                  <p className={`mt-2 text-sm leading-relaxed sm:text-base ${muted}`}>{item.note}</p>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section className="border-t border-white/10 bg-white/[0.02] py-14 sm:py-20">
          <div className={box}>
            <Head eyebrow="What you get" title="這三件事，我們都做好了"
              note="多數講師班給的是一張證書，拿到後要自己寫課、自己找學生。這裡給你的是一門現成可以開的課、一套招生系統，以及通過考核後的第一場實習開課。" />
            <div className="grid gap-4 sm:grid-cols-3">
              {ANSWERS.map(item => (
                <Card gold key={item.title} className="p-5 sm:p-6">
                  <item.icon className={`mb-3 h-7 w-7 ${GOLD}`} aria-hidden="true" />
                  <h3 className="text-xl font-black">{item.title}</h3>
                  <p className={`mt-2 text-sm leading-relaxed sm:text-base ${muted}`}>{item.note}</p>
                </Card>
              ))}
            </div>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {CLASSES.map(item => (
                <Card key={item.title} className="p-5 sm:p-6">
                  <p className={`text-xs font-bold ${GOLD}`}>通過考核後可以開的班・{item.who}</p>
                  <h3 className="mt-1 text-xl font-black">{item.title}</h3>
                  <p className={`mt-1 text-sm leading-relaxed sm:text-base ${muted}`}>{item.note}</p>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section id="curriculum" className="scroll-mt-16 border-t border-white/10 py-14 sm:py-20">
          <div className={box}>
            <Head eyebrow="Six modules" title="六大模組，你會學到" note="前兩個模組來自過去的遊戲化素養講師訓練，後四個是 AI 版的新內容。" />
            <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {MODULES.map((item, index) => (
                <Card as="li" key={item.title} className="p-5 sm:p-6">
                  <div className="flex h-full flex-col">
                  <div className="flex items-center justify-between">
                    <item.icon className={`h-6 w-6 ${GOLD}`} aria-hidden="true" />
                    <p className="text-3xl font-black text-white/15">0{index + 1}</p>
                  </div>
                  <h3 className="mt-3 text-lg font-black">{item.title}</h3>
                  <p className={`mt-1 flex-1 text-sm leading-relaxed ${muted}`}>{item.covers}</p>
                  <p className="mt-4 flex gap-2 border-t border-white/10 pt-3 text-sm font-bold"><Check className={`mt-0.5 h-4 w-4 shrink-0 ${GOLD}`} aria-hidden="true" />{item.outcome}</p>
                  </div>
                </Card>
              ))}
            </ol>
            <div className="mt-6 grid gap-4 sm:grid-cols-3">
              {FORMATS.map(item => (
                <Card key={item.title} className="p-5">
                  <h3 className={`text-base font-black ${GOLD}`}>{item.title}</h3>
                  <p className={`mt-1 text-sm leading-relaxed ${muted}`}>{item.note}</p>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section id="steps" className="scroll-mt-16 border-t border-white/10 bg-white/[0.02] py-14 sm:py-20">
          <div className={box}>
            <Head center eyebrow="Practice → Makes → Perfect" title="三步驟成為認證講師" note="不是上完就發證。試教通過、實際開過一場班，才算完成。" />
            <ol className="grid gap-4 lg:grid-cols-3">
              {STEPS.map((step, index) => (
                <Card as="li" key={step.tag} className="p-6">
                  <p className={`text-xs font-bold tracking-[0.24em] ${GOLD}`}>STEP 0{index + 1}・{step.tag.toUpperCase()}</p>
                  <h3 className="mt-2 text-2xl font-black">{step.title}</h3>
                  <p className={`mt-2 text-sm leading-relaxed sm:text-base ${muted}`}>{step.note}</p>
                </Card>
              ))}
            </ol>
            <div className="mt-10 text-center"><Cta source="steps" /></div>
          </div>
        </section>

        <section className="border-t border-white/10 py-14 sm:py-20">
          <div className={box}>
            <Head eyebrow="Who it's for" title="適合你，如果你是" />
            <div className="grid gap-4 sm:grid-cols-2">
              {AUDIENCE.map(item => (
                <Card key={item.title} className="p-5 sm:p-6">
                  <h3 className="text-lg font-black">{item.title}</h3>
                  <p className={`mt-1 text-sm leading-relaxed sm:text-base ${muted}`}>{item.note}</p>
                </Card>
              ))}
            </div>
            <div className="mt-6 rounded-2xl border border-white/10 p-5">
              <h3 className="text-base font-black">不適合</h3>
              <ul className={`mt-2 space-y-1.5 text-sm leading-relaxed sm:text-base ${muted}`}>
                {NOT_FOR.map(text => <li key={text} className="flex gap-2"><X className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />{text}</li>)}
              </ul>
            </div>
          </div>
        </section>

        <section id="benefits" className="scroll-mt-16 border-t border-white/10 bg-white/[0.02] py-14 sm:py-20">
          <div className={box}>
            <Head eyebrow="Benefits" title="講師可以拿到" note="想教兒童班的講師，另外有兒童 AI 素養班教材、兒童班試教考核與兒童班實習開課。" />
            <ol className="grid gap-x-8 sm:grid-cols-2">
              {BENEFITS.map((item, index) => (
                <li key={item.title} className="flex gap-4 border-t border-white/10 py-5">
                  <p className={`w-8 shrink-0 text-xl font-black ${GOLD}`}>0{index + 1}</p>
                  <div className="min-w-0">
                    <h3 className="text-lg font-black">{item.title}</h3>
                    <p className={`mt-1 text-sm leading-relaxed ${muted}`}>{item.note}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="border-t border-white/10 py-14 sm:py-20">
          <div className={box}>
            <BlurFade className="rounded-3xl border border-[#e3c27a]/30 bg-[#e3c27a]/[0.06] p-6 sm:p-10">
              <ShieldCheck className={`mb-3 h-8 w-8 ${GOLD}`} aria-hidden="true" />
              <h2 className="text-2xl font-black sm:text-3xl">教兒童班的講師，都要簽這份守則</h2>
              <p className={`mt-2 max-w-2xl text-sm leading-relaxed sm:text-base ${muted}`}>孩子的安全排在教學前面。這也是你對家長最好的一句話：「我簽過兒童 AI 安全守則。」</p>
              <ol className="mt-6 space-y-3">
                {RULES.map((rule, index) => (
                  <li key={rule} className="flex gap-3 text-sm leading-relaxed sm:text-base">
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#e3c27a]/40 text-sm font-black ${GOLD}`}>{index + 1}</span>
                    <span className="min-w-0 pt-0.5 text-white/85">{rule}</span>
                  </li>
                ))}
              </ol>
            </BlurFade>
          </div>
        </section>

        <section id="faq" className="scroll-mt-16 border-t border-white/10 bg-white/[0.02] py-14 sm:py-20">
          <div className="mx-auto w-full max-w-3xl px-4 sm:px-6 lg:px-8">
            <Head center eyebrow="FAQ" title="常見問題" />
            <div className="space-y-3">
              {FAQS.map(item => (
                <details key={item.q} className={`group ${card} open:border-[#e3c27a]/40`}>
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 font-bold [&::-webkit-details-marker]:hidden">
                    {item.q}
                    <ChevronDown className="h-5 w-5 shrink-0 text-white/50 group-open:rotate-180 group-open:text-[#e3c27a]" aria-hidden="true" />
                  </summary>
                  <p className={`px-5 pb-5 text-sm leading-relaxed ${muted}`}>{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="relative overflow-hidden border-t border-white/10 py-16 sm:py-24">
          <TechBackdrop opacity={0.16} />
          <div className={`${box} relative text-center`}>
            <p className={`text-xs font-bold uppercase tracking-[0.28em] ${GOLD}`}>Free briefing</p>
            <TextAnimate as="h2" by="character" duration={0.6} className="mt-2 text-3xl font-black sm:text-5xl">第一期只收 20 人</TextAnimate>
            <p className={`mx-auto mt-4 max-w-xl text-base leading-relaxed ${muted}`}>免費報名 40 分鐘線上說明會，先聽完再決定。加入 LINE 後，我們會傳說明會場次與連結給你。</p>
            <div className="mt-8"><Cta source="final" /></div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 py-8">
        <div className={`${box} flex flex-col items-center justify-between gap-3 text-sm ${muted} sm:flex-row`}>
          <p>© {new Date().getFullYear()} AI大學|AI University</p>
          <p className="flex gap-5 [&>a]:inline-flex [&>a]:min-h-11 [&>a]:items-center">
            <a href={`${base}/terms`} className="hover:text-white">服務條款</a>
            <a href={`${base}/privacy`} className="hover:text-white">隱私權政策</a>
            <a href={LINE_URL} target="_blank" rel="noopener noreferrer" className="hover:text-white">LINE 聯絡</a>
          </p>
        </div>
      </footer>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#e3c27a]/30 bg-[#0a0a0c]/95 backdrop-blur">
        <div className={`${box} flex items-center justify-between gap-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]`}>
          <div className="min-w-0">
            <p className="truncate text-sm font-black">華人 AI 國際講師培訓班</p>
            <p className={`truncate text-xs ${muted}`}>免費線上說明會・40 分鐘・第一期限 20 人</p>
          </div>
          <Cta source="sticky" label="報名說明會" className="shrink-0 !min-h-11 !px-5 !text-sm" />
        </div>
      </div>
    </div>
    </MotionConfig>
  );
}
