import { useEffect, useState } from "react";
import { ArrowRight, ChevronDown, MessageCircle } from "lucide-react";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { ClassCalendar } from "../components/ClassCalendar";
import { SellCaseRegistrationModal } from "../components/SellCaseRegistrationModal";
import { EventSeriesSignup } from "../components/EventSeriesSignup";
import { courseFunnel, seminarRegistrationUrl, useCourseSeminar } from "../lib/courseSeminar";

/**
 * AI 大學幼幼班 (/course/ai-starter): 一年級「帶你認識 AI」, a 3-hour in-person class for
 * people new to AI, mostly 50+. The page is the designed artwork (banner, eight panels in
 * reading order, then one card per teacher) with real sign-up buttons and a text FAQ between
 * them, because the buttons painted on the artwork cannot be clicked. Every sign-up button
 * goes straight to the shared checkout with a plan already chosen; while no plan is on sale
 * the page falls back to "ask on LINE" and "register for free".
 */

const base = import.meta.env.BASE_URL.replace(/\/$/, "");
const LINE_URL = "https://lin.ee/xTi1XBz";
const img = (name: string) => `${base}/images/ai-starter/${name}.webp`;
/**
 * The SellCase series of in-person sessions (台北、台中、高雄) people can sign up for from
 * this page. Its sign-up form is shown at the bottom; set to "" to take the section away.
 */
const IN_PERSON_SERIES = "ai-future";
/** Under every sign-up block: jump to the session picker at the bottom of the page. */
const SessionsLink = () => IN_PERSON_SERIES ? (
  <a href="#in-person" data-testid="starter-sessions-link" className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-lg font-bold text-primary underline underline-offset-4">
    想到現場聽？選地區與梯次報名實體講座<ArrowRight className="h-5 w-5" aria-hidden="true" />
  </a>
) : null;

const SHOWCASE_VIDEOS = [
  { title: "橘貓主廚牛肉麵", note: "讓想像中的角色，成為影片主角。", file: "orange-cat-chef" },
  { title: "重機山道", note: "把速度感與場景，變成動態畫面。", file: "motorcycle-mountain" },
  { title: "一人穿越四個時代", note: "同一個主角，體驗不同年代的造型。", file: "four-eras" },
  { title: "老照片動起來", note: "讓靜態照片，多一種說故事的方式。", file: "old-photo" },
];

/** Square panels, in the order they are read. The alt text carries the words painted on each one. */
const PANELS = [
  { name: "01-hero", alt: "AI 大學幼幼班，一年級：帶你認識 AI。3 小時，認識 ChatGPT、Gemini、Claude 三大 AI，再用自己的照片做出一張 AI 人物三視圖帶回家。3 小時、每班 6–8 人、每 4 人 1 位助教、帶手機就好、帶走一張作品。0 基礎也能上手。" },
  { name: "02-for-you", alt: "這堂課是給這樣的你：特別為 50 歲以上、AI 零基礎的朋友設計。常聽到 AI 卻不知道從哪裡開始；ChatGPT、Gemini、Claude 分不清楚；怕自己年紀大學不會，想有人在旁邊一步一步帶。3 小時一個上午就上完，每班 6–8 人、每 4 位學員配 1 位助教，帶手機就好，帶走自己的 AI 人物三視圖。" },
  { name: "03-tools", alt: "AI 軟體牆：這堂課會先認識 ChatGPT（最常用的萬事通）、Gemini（跟 Google 是一家人）、Claude（會讀書、會寫文章的秘書）；後續延伸會接觸 Canva、CapCut、NotebookLM。" },
  { name: "03b-nine-tools", alt: "一次認識 9 個好用的 AI 工具：聊天問答用 ChatGPT、Gemini、Claude、Grok；設計做圖用 Canva；剪輯影片用 CapCut；AI 作曲用 Suno；整理資料用 NotebookLM；動口做網站用 Replit。零基礎也能快速上手。" },
  { name: "04-words", alt: "AI 名詞用生活比喻講一次就懂：生成式 AI 像什麼都會做的師傅；LLM 是 ChatGPT、Gemini、Claude 背後的大腦；提示詞是你對 AI 下的指令，講越清楚做越好；多模態是 AI 看得懂圖、聽得懂聲音；AI 幻覺是 AI 一本正經地說錯的事。" },
  { name: "05-schedule", alt: "3 小時怎麼上：第一節 55 分鐘知識分享；休息 5 分鐘；第二節 90 分鐘實作，用自己的照片做出 AI 人物和三視圖；第三節 30 分鐘回顧與課程地圖。實作流程：拍照、生成 AI 人物、換角度還是同一個人、合成一張三視圖、存檔分享。提示詞公式：誰＋什麼風格＋長相特徵＋穿什麼＋在哪裡＋畫面要求。" },
  { name: "06-instructors", alt: "AI 講師群，帶你一步一步認識 AI：Wilson 老師（播思文化傳媒／BGA BOX 創辦人）、Eddie 老師（育邦文化集團營運長、國際兒童才藝協會教育總監）、雲停老師（雲停駐品牌主理人、教育設計師、繪本故事家）。" },
  { name: "07-next-step", alt: "從 AI 人物到自己的影片：拍照上傳照片、生成 AI 人物、做出三視圖、延伸製作成影片。手機就能操作，帶走一張作品，之後可延伸學影片實戰。" },
  { name: "08-plans", alt: "報名資訊：你的照片你作主，上課前先說明照片用途、保存與刪除方式，不強迫拍自己。順便學會防詐騙。幼幼班實體課（北、中、南）與三人同行實體課（北、中、南）。常見問題：完全不會 AI 學得來；不用電腦，帶手機就好；不想拍自己可用示範照或寵物照。" },
];

/** One card per teacher, after the panels. */
const TEACHERS = [
  { name: "teacher-eddie", alt: "Eddie 老師，AI 大學講師，北部班講師。擅長企業 AI 轉型、AI 系統建置、行銷規劃與品牌經營。" },
  { name: "teacher-wilson", alt: "Wilson 老師，AI 大學講師，南部班講師。擅長 AI 應用、實作教學、影片製作。" },
  { name: "teacher-yunting", alt: "雲停老師，AI 大學講師，中部班講師。擅長 AI 應用教學、高效學習方法、AI 影片製作。" },
];

const FAQS = [
  { q: "我完全不會 AI，年紀也不小了，學得來嗎？", a: "學得來。這堂課就是為 AI 零基礎、特別是 50 歲以上的朋友設計的。每個操作老師先示範一次，全班做完、助教確認後才進下一步，每 4 位學員就有 1 位助教在旁邊。" },
  { q: "要帶什麼？一定要有電腦嗎？", a: "不用電腦，帶手機就好。拍照、做圖都在手機上完成。現場有充電線（iPhone 與 Type-C）。" },
  { q: "不想拍自己的照片可以嗎？", a: "可以。不會強迫任何人拍自己，你可以改用老師準備的示範照片，或用自己寵物的照片。" },
  { q: "我的照片會不會被別人看到？", a: "上課一開始會先說明照片存在哪裡、誰看得到、課後怎麼刪除，並請你簽肖像使用同意書。只用你本人的照片，不上傳家人或朋友的照片。" },
  { q: "付款之後怎麼選上課時間？", a: "付款後到學員後台選你方便的上課梯次（北、中、南都有）。" },
  { q: "上完之後呢？", a: "想讓你的 AI 人物動起來拍成影片，下一步是二年級「AI 商業影音實戰班」；想做自己的品牌網站，上三年級「AI 創業家」；想讓 AI 幫你工作，上四年級「AI 超級員工」。一階一階往上走就好。" },
];

const primary = "inline-flex min-h-14 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-primary to-accent px-7 text-lg font-bold text-white shadow-lg shadow-primary/25 hover:opacity-95";
const secondary = "inline-flex min-h-14 items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-7 text-lg font-bold text-foreground hover:border-primary/50 hover:text-primary";

function Head({ eyebrow, title, note }: { eyebrow: string; title: string; note?: string }) {
  return (
    <div className="mb-6 sm:mb-8">
      <p className="mb-1.5 text-xs font-bold uppercase tracking-[0.18em] text-primary">{eyebrow}</p>
      <h2 className="text-2xl font-black leading-tight sm:text-3xl">{title}</h2>
      {note && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">{note}</p>}
    </div>
  );
}

type Plan = { code: string; title: string; description: string | null; price: number; features: string[]; includesPhysicalClass?: boolean; partySize?: number | null };

/** Plans on sale, read from the same endpoint the checkout uses; empty while the course is not on sale. */
function usePlans(): Plan[] {
  const [plans, setPlans] = useState<Plan[]>([]);
  useEffect(() => {
    let alive = true;
    fetch("/api/products/ai-starter")
      .then(response => (response.ok ? response.json() : { plans: [] }))
      .then(data => { if (alive) setPlans(Array.isArray(data.plans) ? data.plans.filter((plan: Plan) => plan.price > 0) : []); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);
  return plans;
}

const checkoutHref = (code: string) => `${base}/checkout?course=ai-starter&plan=${encodeURIComponent(code)}`;
const twd = (value: number) => `NT$${value.toLocaleString("zh-TW")}`;

/** The one-person class goes first; a group plan (三人同行) is the second button. */
function orderPlans(plans: Plan[]): Plan[] {
  const solo = (plan: Plan) => (plan.partySize ?? 1) <= 1;
  return [...plans].sort((a, b) => Number(solo(b)) - Number(solo(a)) || Number(!!b.includesPhysicalClass) - Number(!!a.includesPhysicalClass) || a.price - b.price);
}

/** What the buttons say: the one-person class is "直接購買", a three-person plan is "三人同行，一人免費". */
function planLabel(plan: Plan, isFirst: boolean): string {
  if ((plan.partySize ?? 1) >= 3) return `三人同行，一人免費 ${twd(plan.price)}`;
  return isFirst ? `直接購買 ${twd(plan.price)}` : `${plan.title} ${twd(plan.price)}`;
}

/** When the course is set to "說明會", the seminar sign-up replaces the buy buttons. */
type SeminarCta = { title: string; open: () => void } | null;

function Actions({ className = "", plans = [], seminar = null }: { className?: string; plans?: Plan[]; seminar?: SeminarCta }) {
  if (seminar) {
    return (
      <div className={className}>
        <div className="flex flex-col gap-3 sm:flex-row">
          <button type="button" onClick={seminar.open} aria-haspopup="dialog" className={primary} data-testid="starter-seminar">免費報名說明會<ArrowRight className="h-5 w-5" /></button>
          <a href={LINE_URL} target="_blank" rel="noopener noreferrer" className={secondary} data-testid="starter-line"><MessageCircle className="h-5 w-5" />加 LINE 問我們</a>
        </div>
        <p className="mt-3 text-base text-muted-foreground">先免費參加 75 分鐘線上說明會，了解課程內容與開課時間，再決定要不要報名。</p>
        <SessionsLink />
      </div>
    );
  }
  if (plans.length > 0) {
    const [first, second] = orderPlans(plans);
    return (
      <div className={className}>
        <div className="flex flex-col gap-3 sm:flex-row">
          <a href={checkoutHref(first.code)} className={primary} data-testid="starter-buy">{planLabel(first, true)}<ArrowRight className="h-5 w-5" /></a>
          {second && <a href={checkoutHref(second.code)} className={secondary} data-testid="starter-buy-second">{planLabel(second, false)}<ArrowRight className="h-5 w-5" /></a>}
        </div>
        <p className="mt-3 text-base text-muted-foreground">付款後到學員後台選上課梯次。還有問題？<a href={LINE_URL} target="_blank" rel="noopener noreferrer" className="font-bold text-primary underline" data-testid="starter-line">加 LINE 問我們</a></p>
        <SessionsLink />
      </div>
    );
  }
  return (
    <div className={className}>
      <div className="flex flex-col gap-3 sm:flex-row">
        <a href={LINE_URL} target="_blank" rel="noopener noreferrer" className={primary} data-testid="starter-line"><MessageCircle className="h-5 w-5" />加 LINE 問開課時間</a>
        <a href="/student-portal/register" className={secondary} data-testid="starter-register">先免費註冊<ArrowRight className="h-5 w-5" /></a>
      </div>
      <SessionsLink />
    </div>
  );
}

/**
 * Always at the bottom of the screen: ask on LINE, or buy the one-person class. Before the
 * plans load (or while none is on sale) "直接購買" opens the checkout for the course.
 */
function FloatingBar({ plans, seminar = null }: { plans: Plan[]; seminar?: SeminarCta }) {
  const first = plans.length > 0 ? orderPlans(plans)[0] : null;
  const buyHref = first ? checkoutHref(first.code) : `${base}/checkout?course=ai-starter`;
  return (
    <>
      <div aria-hidden="true" className="h-[calc(5.5rem+env(safe-area-inset-bottom))]" />
      <nav aria-label="幼幼班報名" data-testid="starter-floating-bar" className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-background/95 shadow-[0_-4px_24px_rgba(109,40,217,0.18)] backdrop-blur">
        <div className="mx-auto grid max-w-xl grid-cols-2 gap-2.5 px-3 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]">
          <a href={LINE_URL} target="_blank" rel="noopener noreferrer" data-testid="starter-floating-line"
            className="flex min-h-14 items-center justify-center gap-1.5 rounded-xl bg-[#06C755] px-2 text-lg font-black text-white hover:opacity-95">
            <MessageCircle className="h-5 w-5 shrink-0" aria-hidden="true" />加入 LINE 詢問
          </a>
          {seminar ? <button type="button" onClick={seminar.open} aria-haspopup="dialog" data-testid="starter-floating-seminar"
            className="flex min-h-14 items-center justify-center rounded-xl bg-gradient-to-r from-primary to-accent px-2 py-1 text-lg font-black leading-tight text-white shadow-lg shadow-primary/25 hover:opacity-95">
            免費報名說明會
          </button> : <a href={buyHref} data-testid="starter-floating-buy"
            className="flex min-h-14 flex-col items-center justify-center rounded-xl bg-gradient-to-r from-primary to-accent px-2 py-1 text-lg font-black leading-tight text-white shadow-lg shadow-primary/25 hover:opacity-95">
            直接購買{first && <span className="text-sm font-bold tabular-nums text-white/90">{twd(first.price)}</span>}
          </a>}
        </div>
      </nav>
    </>
  );
}

export default function AiStarter() {
  useEffect(() => { document.title = "AI大學幼幼班｜一年級：帶你認識 AI｜AI大學|AI University"; }, []);
  const box = "container mx-auto max-w-[1100px] px-4 sm:px-6 lg:px-8";
  // The square panels stay at a size where the painted words read comfortably, not stretched to the full width.
  const narrow = "container mx-auto max-w-[760px] px-4 sm:px-6";
  const plans = usePlans();
  const { seminar } = useCourseSeminar("ai-starter");
  const [seminarOpen, setSeminarOpen] = useState(false);
  const seminarCta: SeminarCta = seminar ? { title: seminar.title, open: () => setSeminarOpen(true) } : null;

  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/30">
      <Navbar />
      <main>
        <section className="pt-24 pb-6 sm:pt-28 sm:pb-8">
          <div className={box}>
            <h1 className="sr-only">AI 大學幼幼班｜一年級：帶你認識 AI</h1>
            <img src={img("banner")} alt="AI 幼幼班：0 基礎，只要 180 分鐘帶你進入 AI 的世界！AI 講師群 Wilson 老師、Eddie 老師、雲停老師。" width={1672} height={941} fetchPriority="high" className="w-full rounded-3xl shadow-xl shadow-primary/15" data-testid="starter-banner" />
            <Actions className="mt-6" plans={plans} seminar={seminarCta} />
          </div>
        </section>

        <section className="border-y border-border/60 bg-primary/[0.03] py-10 sm:py-14" aria-labelledby="starter-showcase-title" data-testid="starter-showcase">
          <div className={box}>
            <video
              controls
              playsInline
              preload="metadata"
              aria-label="AI 幼幼班課程介紹影片"
              className="mb-8 aspect-video w-full rounded-3xl border-4 border-blue-500 bg-black shadow-xl shadow-blue-500/15 sm:mb-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
              data-testid="starter-intro-video"
            >
              <source src="https://gork.b-cdn.net/videos/2026-11-30-ai-starter-hero-variety-landscape.mp4" type="video/mp4" />
              您的瀏覽器不支援影片播放，請
              <a href="https://gork.b-cdn.net/videos/2026-11-30-ai-starter-hero-variety-landscape.mp4">開啟 AI 幼幼班介紹影片</a>。
            </video>
            <div className="mb-6 sm:mb-8">
              <p className="mb-1.5 text-xs font-bold uppercase tracking-[0.18em] text-primary">Course Showcase</p>
              <h2 id="starter-showcase-title" className="text-2xl font-black leading-tight sm:text-3xl">先看看，AI 能做出什麼作品</h2>
              <p className="mt-2 text-base leading-relaxed text-muted-foreground">從角色創作到老照片動起來，點開影片，看看課程作品的不同玩法。</p>
            </div>
            <div className="grid gap-5 sm:grid-cols-2 sm:gap-6">
              {SHOWCASE_VIDEOS.map((video, index) => (
                <figure key={video.file} className="overflow-hidden rounded-2xl border border-border bg-card shadow-lg shadow-primary/5">
                  <video
                    controls
                    playsInline
                    preload="metadata"
                    aria-label={`${video.title}：課程作品影片`}
                    className="aspect-video w-full rounded-t-2xl border-4 border-blue-500 bg-black object-contain focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-primary"
                    data-testid={`starter-showcase-video-${index + 1}`}
                  >
                    <source src={`https://gork.b-cdn.net/staff/2026-11-25-ai-starter-${video.file}.mp4`} type="video/mp4" />
                    您的瀏覽器不支援影片播放，請
                    <a href={`https://gork.b-cdn.net/staff/2026-11-25-ai-starter-${video.file}.mp4`}>開啟{video.title}影片</a>。
                  </video>
                  <figcaption className="p-5">
                    <h3 className="text-lg font-bold">{video.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{video.note}</p>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        <section className="pt-8 pb-6 sm:pt-12" aria-label="課程介紹">
          <div className={narrow}>
            {PANELS.map((panel, index) => (
              <img key={panel.name} src={img(panel.name)} alt={panel.alt} width={1254} height={1254} loading={index === 0 ? "eager" : "lazy"} decoding="async" className="mb-5 w-full rounded-3xl border border-border shadow-lg shadow-primary/10 sm:mb-6" data-testid={`starter-panel-${index + 1}`} />
            ))}
            <Actions plans={plans} seminar={seminarCta} />
          </div>
        </section>

        <section id="schedule" className="scroll-mt-24 border-t border-border/60 py-12 sm:py-16" data-testid="starter-schedule">
          <div className={box}>
            <Head eyebrow="Schedule" title="開課時間" note="北、中、南都有班，也有夜間班。點有課的日期，就能看當天的課、剩幾個位子，直接報名。" />
            <ClassCalendar courseSlug="ai-starter" />
          </div>
        </section>

        <section className="border-y border-border/60 bg-muted/30 py-12 sm:py-16">
          <div className={box}>
            <Head eyebrow="Teachers" title="認識你的老師" note="北、中、南各有一位老師帶班，每 4 位學員還有 1 位助教在旁邊。" />
            <div className="grid gap-5 md:grid-cols-3">
              {TEACHERS.map(teacher => (
                <img key={teacher.name} src={img(teacher.name)} alt={teacher.alt} width={1254} height={1254} loading="lazy" decoding="async" className="w-full rounded-3xl border border-border shadow-lg shadow-primary/10" data-testid={`starter-${teacher.name}`} />
              ))}
            </div>
          </div>
        </section>

        <section className="py-12 sm:py-16">
          <div className="container mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
            <Head eyebrow="FAQ" title="常見問題" note="點一下問題就會打開答案。" />
            <div className="space-y-3">
              {FAQS.map(item => (
                <details key={item.q} className="group rounded-2xl border border-border bg-card open:border-primary/30">
                  <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-lg font-bold [&::-webkit-details-marker]:hidden">
                    {item.q}
                    <ChevronDown className="h-6 w-6 shrink-0 text-muted-foreground group-open:rotate-180 group-open:text-primary" aria-hidden="true" />
                  </summary>
                  <p className="px-5 pb-5 text-base leading-relaxed text-muted-foreground sm:text-lg">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="pb-16 sm:pb-24">
          <div className={box}>
            <div className="rounded-3xl bg-gradient-to-br from-[#1a1147] via-[#3b1d9a] to-[#0b6fa8] p-8 text-center text-white sm:p-12">
              <h2 className="text-3xl font-black sm:text-4xl">一個上午，帶走你的第一個 AI 人物</h2>
              <p className="mx-auto mt-3 max-w-xl text-lg leading-relaxed text-white/85">{plans.length > 0 ? "選好方案直接報名，付款後到學員後台選上課梯次。" : "開課時間與報名方式，加 LINE 問我們最快。也可以先免費註冊。"}</p>
              <Actions className="mt-7 flex flex-col items-center [&_p]:text-white/80 [&_p_a]:text-white [&>a]:text-white" plans={plans} seminar={seminarCta} />
            </div>
          </div>
        </section>

        {IN_PERSON_SERIES && (
          <section id="in-person" className="scroll-mt-24 border-t border-border/60 bg-primary/[0.03] py-12 sm:py-16" data-testid="starter-in-person">
            <div className="container mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
              <Head eyebrow="In person" title="實體講座：選地區與梯次報名" note="台北、台中、高雄都有場次。先選地區，再選你方便的日期，填姓名、手機和 Email 就完成報名。" />
              <EventSeriesSignup slug={IN_PERSON_SERIES} />
            </div>
          </section>
        )}
      </main>
      <Footer />
      <FloatingBar plans={plans} seminar={seminarCta} />
      {seminar && <SellCaseRegistrationModal open={seminarOpen} onOpenChange={setSeminarOpen} title={seminar.title}
        registrationUrl={seminarRegistrationUrl(seminar.webinarId)} webinarId={seminar.webinarId} funnel={courseFunnel("ai-starter")} />}
    </div>
  );
}
