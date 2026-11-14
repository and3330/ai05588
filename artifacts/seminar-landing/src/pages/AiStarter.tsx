import { useEffect, useState } from "react";
import { ArrowRight, BookOpen, ChevronDown, Film, Gift, Image as ImageIcon, MessageCircle, MessageSquareText, ShieldCheck, Smartphone, Sparkles } from "lucide-react";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";

/**
 * AI 大學幼幼班 (/course/ai-starter): the first of the three stages — 會用 → 做出來 → 交出去.
 * While its plans are off sale the calls to action are "ask on LINE" and "register for free";
 * once a plan is switched on in the admin, the page shows the plans and links to the shared checkout.
 */

const base = import.meta.env.BASE_URL.replace(/\/$/, "");
const LINE_URL = "https://lin.ee/xTi1XBz";
const COVER = `${base}/images/ai-starter-cover.svg`;

const WORDS = [
  { term: "LLM（大型語言模型）", plain: "讀過非常多文字的「超級文字腦」，ChatGPT 背後就是它。" },
  { term: "提示詞", plain: "你交代 AI 做事的那句話。講得越清楚，它做得越好。" },
  { term: "Token", plain: "AI 算字數、算費用的單位，像是「AI 的字數計費器」。" },
];

const TOOLS = [
  { icon: MessageSquareText, name: "ChatGPT", what: "幫你寫字、整理資料。" },
  { icon: ImageIcon, name: "Canva", what: "幫你做卡片和海報。" },
  { icon: Film, name: "CapCut", what: "把照片變影片、自動上字幕。" },
  { icon: BookOpen, name: "NotebookLM", what: "把一堆資料變成重點。" },
];

const OUTLINE = [
  { title: "聽懂 AI 在講什麼", note: "LLM、提示詞、Token 這些名詞，用白話講一次就懂。" },
  { title: "四個工具，一支手機", note: "ChatGPT、Canva、CapCut、NotebookLM，一個一個帶你用。" },
  { title: "5 個實作", note: "跟著做，每一個都會留下一件可以分享的作品。" },
  { title: "你的第一支 AI 影片", note: "用 AI 創意工坊，把自己的照片做成形象照，再讓它動起來。" },
];

const USES = [
  { title: "幫巷口的小店", note: "寫貼文、做促銷圖，很多店家就缺一個會的人。" },
  { title: "做自己的小作品", note: "LINE 貼圖、電子書，都可以從這裡開始。" },
  { title: "教身邊的人", note: "很多人只想學最簡單的，願意找身邊會的人教。" },
];

const PATH = [
  { step: "第一階", verb: "會用", name: "AI 大學幼幼班", note: "AI 還不太會用，頂多問問問題。", href: null },
  { step: "第二階", verb: "做出來", name: "AI 創業家", note: "工具買了一堆，還沒做出屬於自己的東西。", href: "/" },
  { step: "第三階", verb: "交出去", name: "AI 超級主理人", note: "已經有網站或系統，想讓 AI 接手每天的工作。", href: "/physical-classes" },
];

const FAQS = [
  { q: "我完全不會 AI，年紀也不小了，學得來嗎？", a: "學得來。這門課全年齡都能上，用手機就能學，從最基本的名詞開始講，不需要任何基礎。" },
  { q: "一定要有電腦嗎？", a: "不用，一支手機就夠了。" },
  { q: "要另外付工具的錢嗎？", a: "課程用到的工具大多有免費額度，還沒想清楚要拿 AI 做什麼之前，先用免費的就好。" },
  { q: "上完會賺錢嗎？", a: "AI 不是印鈔機，我們不保證你上完課會賺多少錢。能確定的是：上完你會用 AI，手上有好幾件自己做的作品。" },
  { q: "上完之後呢？", a: "想把 AI 變成自己的網站或系統，下一步是「AI 創業家」；之後想讓 AI 接手每天的工作，再上「AI 超級主理人」。一階一階往上走就好。" },
];

const primary = "inline-flex min-h-12 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-primary to-accent px-6 text-base font-bold text-white shadow-lg shadow-primary/25 hover:opacity-95";
const secondary = "inline-flex min-h-12 items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-6 text-base font-bold text-foreground hover:border-primary/50 hover:text-primary";

function Head({ eyebrow, title, note }: { eyebrow: string; title: string; note?: string }) {
  return (
    <div className="mb-6 sm:mb-8">
      <p className="mb-1.5 text-xs font-bold uppercase tracking-[0.18em] text-primary">{eyebrow}</p>
      <h2 className="text-2xl font-black leading-tight sm:text-3xl">{title}</h2>
      {note && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">{note}</p>}
    </div>
  );
}

type Plan = { code: string; title: string; description: string | null; price: number; features: string[] };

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

const checkoutHref = (code?: string) => `${base}/course/ai-starter/checkout${code ? `?plan=${encodeURIComponent(code)}` : ""}`;
const twd = (value: number) => `NT$${value.toLocaleString("zh-TW")}`;

function Actions({ className = "", plans = [] }: { className?: string; plans?: Plan[] }) {
  if (plans.length > 0) {
    const from = Math.min(...plans.map(plan => plan.price));
    return (
      <div className={`flex flex-col gap-3 sm:flex-row ${className}`}>
        <a href={checkoutHref()} className={primary} data-testid="starter-buy">立即報名 {twd(from)}<ArrowRight className="h-4 w-4" /></a>
        <a href={LINE_URL} target="_blank" rel="noopener noreferrer" className={secondary} data-testid="starter-line"><MessageCircle className="h-5 w-5" />先問問題</a>
      </div>
    );
  }
  return (
    <div className={`flex flex-col gap-3 sm:flex-row ${className}`}>
      <a href={LINE_URL} target="_blank" rel="noopener noreferrer" className={primary} data-testid="starter-line"><MessageCircle className="h-5 w-5" />加 LINE 問開課時間</a>
      <a href="/student-portal/register" className={secondary} data-testid="starter-register">先免費註冊<ArrowRight className="h-4 w-4" /></a>
    </div>
  );
}

export default function AiStarter() {
  useEffect(() => { document.title = "AI大學幼幼班｜全齡學AI的入門必修課｜AI大學|AI University"; }, []);
  const box = "container mx-auto max-w-[1100px] px-4 sm:px-6 lg:px-8";
  const plans = usePlans();

  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/30">
      <Navbar />
      <main>
        <section className="relative overflow-hidden pt-28 pb-12 sm:pt-32 sm:pb-16">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-gradient-to-b from-primary/10 via-background to-background" />
          <div className={`${box} relative grid items-center gap-8 lg:grid-cols-2 lg:gap-12`}>
            <div className="min-w-0">
              <p className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3.5 py-1.5 text-xs font-bold text-primary">
                <Sparkles className="h-3.5 w-3.5" />三階學習的第一階：會用
              </p>
              <h1 className="text-4xl font-black leading-[1.15] tracking-tight sm:text-5xl">
                AI 大學幼幼班
                <span className="mt-2 block bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-2xl leading-snug text-transparent sm:text-3xl">全齡學 AI 的入門必修課</span>
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                全年齡都能上，一支手機就能學。14 支短影片，從 AI 名詞、四個工具到 5 個實作，最後做出你自己的第一支 AI 影片。上完，你手上就有好幾件作品可以分享。
              </p>
              <ul className="mt-5 flex flex-wrap gap-2 text-sm font-bold">
                {["14 支短影片", "4 個工具", "5 個實作", "不用電腦"].map(item => <li key={item} className="rounded-full bg-primary/10 px-3.5 py-1.5 text-primary">{item}</li>)}
              </ul>
              <Actions className="mt-7" plans={plans} />
            </div>
            <img src={COVER} alt="AI 大學幼幼班：全齡學 AI 的入門必修課" className="aspect-[16/9] w-full rounded-3xl border border-border object-cover shadow-2xl shadow-primary/15" />
          </div>
        </section>

        <section className="border-y border-border/60 bg-muted/30 py-12 sm:py-16">
          <div className={box}>
            <Head eyebrow="For you" title="這門課是給這樣的你" />
            <div className="grid gap-4 sm:grid-cols-3">
              {["AI 你還不太會用，頂多拿來問問問題。", "看大家都在用 AI，自己卻不知道從哪裡開始。", "想教爸媽、長輩或同事用 AI，需要一套最簡單的教法。"].map(text => (
                <p key={text} className="rounded-2xl border border-border bg-card p-5 text-base font-bold leading-relaxed">{text}</p>
              ))}
            </div>
          </div>
        </section>

        <section className="py-12 sm:py-16">
          <div className={box}>
            <Head eyebrow="Plain words" title="先把三個名詞講白話" note="聽不懂名詞，不是你的問題，是沒有人用白話講過。" />
            <dl className="grid gap-4 sm:grid-cols-3">
              {WORDS.map(item => (
                <div key={item.term} className="rounded-2xl border border-border bg-card p-5">
                  <dt className="text-lg font-black text-primary">{item.term}</dt>
                  <dd className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">{item.plain}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="border-y border-border/60 bg-muted/30 py-12 sm:py-16">
          <div className={box}>
            <Head eyebrow="Tools" title="一支手機，四個工具" note="會用 AI，其實一支手機就夠了。請 ChatGPT 寫一段祝福只要 10 秒，丟進 Canva 做成卡片只要 1 分鐘。" />
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {TOOLS.map(tool => (
                <article key={tool.name} className="rounded-2xl border border-border bg-card p-4 sm:p-5">
                  <tool.icon className="mb-3 h-7 w-7 text-primary" aria-hidden="true" />
                  <h3 className="text-lg font-black">{tool.name}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{tool.what}</p>
                </article>
              ))}
            </div>
            <p className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-muted-foreground"><Smartphone className="h-4 w-4 text-primary" />全部都能在手機上操作，不需要電腦。</p>
          </div>
        </section>

        <section className="py-12 sm:py-16">
          <div className={box}>
            <Head eyebrow="Curriculum" title="14 支短影片，學這四件事" />
            <ol className="grid gap-4 sm:grid-cols-2">
              {OUTLINE.map((item, index) => (
                <li key={item.title} className="flex gap-4 rounded-2xl border border-border bg-card p-5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-accent text-base font-black text-white">{index + 1}</span>
                  <div className="min-w-0">
                    <h3 className="text-lg font-black">{item.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground sm:text-base">{item.note}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="border-y border-border/60 bg-muted/30 py-12 sm:py-16">
          <div className={box}>
            <Head eyebrow="After class" title="會用 AI，可以拿來做什麼" note="學會這些不只是好玩。你會從「不會 AI 的人」，變成身邊的人都來問你的那個人。" />
            <div className="grid gap-4 sm:grid-cols-3">
              {USES.map(item => (
                <article key={item.title} className="rounded-2xl border border-border bg-card p-5">
                  <h3 className="text-lg font-black">{item.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground sm:text-base">{item.note}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="py-12 sm:py-16">
          <div className={box}>
            <div className="grid gap-4 lg:grid-cols-2">
              <article className="rounded-3xl border border-primary/30 bg-primary/5 p-6 sm:p-8">
                <Gift className="mb-3 h-8 w-8 text-primary" aria-hidden="true" />
                <h2 className="text-2xl font-black">上完，送你 AI 創意工坊</h2>
                <p className="mt-3 text-base leading-relaxed text-muted-foreground">這是我們自己每天在用的工具。上傳一張自己的照片，它幫你生成形象照，再讓照片動起來變成一支 AI 短片。課程結束後，你可以繼續用它做形象照和 AI 影片。</p>
                <p className="mt-3 text-sm text-muted-foreground">使用期限與額度，於開課時公告。</p>
              </article>
              <article className="rounded-3xl border border-border bg-card p-6 sm:p-8">
                <ShieldCheck className="mb-3 h-8 w-8 text-primary" aria-hidden="true" />
                <h2 className="text-2xl font-black">用照片的三個規矩</h2>
                <ul className="mt-3 space-y-2 text-base leading-relaxed text-muted-foreground">
                  <li>只用你自己的照片，或拿到本人同意的照片。</li>
                  <li>未成年人的照片不做。</li>
                  <li>發到社群的時候，標示 AI 生成。</li>
                </ul>
              </article>
            </div>
          </div>
        </section>

        <section className="border-y border-border/60 bg-muted/30 py-12 sm:py-16">
          <div className={box}>
            <Head eyebrow="Three stages" title="會用 → 做出來 → 交出去" note="三門課是同一條路。不管你現在在哪一階，都知道下一步是什麼。" />
            <ol className="grid gap-4 lg:grid-cols-3">
              {PATH.map(item => (
                <li key={item.name} className={`flex flex-col rounded-2xl border p-5 ${item.href ? "border-border bg-card" : "border-primary/50 bg-primary/5"}`}>
                  <p className="text-xs font-bold text-primary">{item.step}・{item.verb}</p>
                  <h3 className="mt-1 text-xl font-black">{item.name}</h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">適合：{item.note}</p>
                  {item.href
                    ? <a href={`${base}${item.href}`} className="mt-4 inline-flex min-h-11 items-center gap-1 text-sm font-bold text-primary hover:underline">看課程介紹<ArrowRight className="h-4 w-4" /></a>
                    : <p className="mt-4 inline-flex min-h-11 items-center text-sm font-bold text-foreground">你現在看的這門課</p>}
                </li>
              ))}
            </ol>
          </div>
        </section>

        {plans.length > 0 && (
          <section className="py-12 sm:py-16" data-testid="starter-plans">
            <div className={box}>
              <Head eyebrow="Plans" title="選一種上課方式" note="線上或實體都是同一個價格，選你方便的就好。" />
              <div className="grid gap-4 md:grid-cols-2">
                {plans.map(plan => (
                  <article key={plan.code} className="flex flex-col rounded-3xl border border-border bg-card p-6 sm:p-8">
                    <h3 className="text-xl font-black">{plan.title}</h3>
                    {plan.description && <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{plan.description}</p>}
                    <p className="mt-4 text-4xl font-black">{twd(plan.price)}</p>
                    <ul className="mt-4 flex-1 space-y-2 text-sm leading-relaxed text-muted-foreground">
                      {(plan.features ?? []).map(feature => <li key={feature} className="flex gap-2"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />{feature}</li>)}
                    </ul>
                    <a href={checkoutHref(plan.code)} className={`${primary} mt-6`} data-testid={`starter-buy-${plan.code}`}>報名這個方案<ArrowRight className="h-4 w-4" /></a>
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}

        <section className="py-12 sm:py-16">
          <div className="container mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
            <Head eyebrow="FAQ" title="常見問題" />
            <div className="space-y-3">
              {FAQS.map(item => (
                <details key={item.q} className="group rounded-2xl border border-border bg-card open:border-primary/30">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 font-bold [&::-webkit-details-marker]:hidden">
                    {item.q}
                    <ChevronDown className="h-5 w-5 shrink-0 text-muted-foreground group-open:rotate-180 group-open:text-primary" aria-hidden="true" />
                  </summary>
                  <p className="px-5 pb-5 text-sm leading-relaxed text-muted-foreground">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="pb-16 sm:pb-24">
          <div className={box}>
            <div className="rounded-3xl bg-gradient-to-br from-[#1a1147] via-[#3b1d9a] to-[#0b6fa8] p-8 text-center text-white sm:p-12">
              <h2 className="text-2xl font-black sm:text-4xl">先會用，後面的路才走得下去</h2>
              <p className="mx-auto mt-3 max-w-xl text-base leading-relaxed text-white/80">{plans.length > 0 ? "線上或實體都可以，選好方案就能報名。有問題先加 LINE 問我們。" : "開課時間與報名方式，加 LINE 問我們最快。也可以先免費註冊，試看課程、讀教學文章。"}</p>
              <Actions className="mt-7 justify-center" plans={plans} />
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
