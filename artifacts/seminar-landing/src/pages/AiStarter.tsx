import { useEffect, useState } from "react";
import { ArrowRight, Camera, ChevronDown, Clock, Gift, MessageCircle, ShieldAlert, ShieldCheck, Sparkles, Users } from "lucide-react";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";

/**
 * AI 大學幼幼班 (/course/ai-starter): 一年級「帶你認識 AI」, a 3-hour in-person class.
 * Content follows the 一年級教案 (2026-11-16). Every sign-up button goes straight to the
 * shared checkout with a plan already chosen; while no plan is on sale the page falls back
 * to "ask on LINE" and "register for free".
 */

const base = import.meta.env.BASE_URL.replace(/\/$/, "");
const LINE_URL = "https://lin.ee/xTi1XBz";
const COVER = `${base}/images/ai-starter-cover.svg`;

const FACTS = [
  { icon: Clock, label: "3 小時", note: "一個上午就上完" },
  { icon: Users, label: "每班 6–8 人", note: "每 4 位學員配 1 位助教" },
  { icon: Camera, label: "帶手機就好", note: "拍照、做圖都用手機" },
  { icon: Gift, label: "帶走一張作品", note: "自己的 AI 人物三視圖" },
];

const AIS = [
  { name: "ChatGPT", maker: "OpenAI", nickname: "最多人用的「萬事通」", best: "功能最齊全：聊天、語音對話、看照片、畫圖都行", use: "日常問題、寫文字、用講的跟它聊天" },
  { name: "Gemini", maker: "Google", nickname: "跟 Google 是一家人", best: "跟 Gmail、地圖、YouTube、日曆整合，Android 手機幾乎內建", use: "查資料、規劃行程、整理信件" },
  { name: "Claude", maker: "Anthropic", nickname: "會讀書、會寫文章的「秘書」", best: "看長文件、寫文章，語氣自然", use: "整理文件、寫信、改文章" },
];

const WORDS = [
  { term: "生成式 AI", plain: "會「做出」新東西的 AI：文字、圖片、影片、聲音。", like: "一位什麼都會做的師傅" },
  { term: "LLM（大型語言模型）", plain: "ChatGPT、Gemini、Claude 背後的「大腦」。", like: "讀過幾百萬本書的大腦" },
  { term: "提示詞（Prompt）", plain: "你對 AI 說的話、下的指令。", like: "跟師傅交代工作，講越清楚做越好" },
  { term: "多模態", plain: "AI 看得懂圖、聽得懂聲音，不只看得懂字。", like: "眼睛、耳朵、嘴巴都能用" },
  { term: "AI 幻覺", plain: "AI 一本正經地說錯的事。", like: "很有自信的朋友，偶爾也會記錯" },
];

const SCHEDULE = [
  { time: "第一節・55 分鐘", title: "知識分享", note: "三大 AI 比較：同一個問題同時問三家，看誰回答得合你意。再把常見名詞用生活比喻講一次。" },
  { time: "休息・5 分鐘", title: "上廁所、伸展", note: "大約專心 50 分鐘就休息一下，不硬撐。" },
  { time: "第二節・90 分鐘", title: "實作：做出你的 AI 人物", note: "用自己的照片做出 AI 人物和三視圖。中間等 AI 生圖的時候順便休息 10 分鐘。" },
  { time: "第三節・30 分鐘", title: "回顧與課程地圖", note: "大家拿著作品合照，看看二到四年級還能學什麼。" },
];

const STEPS = [
  { title: "拍照", note: "兩人一組互拍：正面、側面、全身。光線充足、背景乾淨，照片拍得好，人物才會像。" },
  { title: "生成 AI 人物", note: "選你喜歡的風格：皮克斯、日本動畫、水彩、公仔。不滿意就一次改一件事，例如「頭髮再白一點」。" },
  { title: "換角度還是同一個人", note: "學會用參考圖和固定描述，讓側面、背面也長得像同一個人。" },
  { title: "合成一張三視圖", note: "正面、側面、背面並排在同一張圖，就是你的角色設定圖。" },
  { title: "存檔、分享", note: "存進手機相簿，傳到班級 LINE 群組，也可以傳給家人看。" },
];

const GRADES = [
  { grade: "一年級", name: "AI 幼幼班：帶你認識 AI", learn: "三大 AI、常用名詞、提示詞", make: "自己的 AI 人物三視圖", story: "做出你自己的 AI 人物", href: null },
  { grade: "二年級", name: "AI 商業影音實戰班", learn: "更深入地用 AI 製作影音", make: "用 AI 做出的影片", story: "讓這個人物動起來、開口說話", href: "/course/ai-video" },
  { grade: "三年級", name: "AI 創業家", learn: "用 Replit 做網站，學串接與安裝", make: "可以實際使用的商業品牌網站", story: "讓他當你品牌網站的代言人", href: "/course/vibecoding" },
  { grade: "四年級", name: "AI 超級主理人", learn: "用 Grok bot 打造 AI 員工", make: "自己的 AI 員工，落地一人公司", story: "讓他變成幫你工作的 AI 員工", href: "/physical-classes" },
];

const FAQS = [
  { q: "我完全不會 AI，年紀也不小了，學得來嗎？", a: "學得來。這堂課就是為 AI 零基礎、特別是 50 歲以上的朋友設計的。每個操作老師先示範一次，全班做完、助教確認後才進下一步，每 4 位學員就有 1 位助教在旁邊。" },
  { q: "要帶什麼？一定要有電腦嗎？", a: "不用電腦，帶手機就好。拍照、做圖都在手機上完成。現場有充電線（iPhone 與 Type-C）。" },
  { q: "不想拍自己的照片可以嗎？", a: "可以。不會強迫任何人拍自己，你可以改用老師準備的示範照片，或用自己寵物的照片。" },
  { q: "我的照片會不會被別人看到？", a: "上課一開始會先說明照片存在哪裡、誰看得到、課後怎麼刪除，並請你簽肖像使用同意書。只用你本人的照片，不上傳家人或朋友的照片。" },
  { q: "付款之後怎麼選上課時間？", a: "付款後到學員後台選你方便的上課梯次（北、中、南都有）。" },
  { q: "上完之後呢？", a: "想讓你的 AI 人物動起來拍成影片，下一步是二年級「AI 商業影音實戰班」；想做自己的品牌網站，上三年級「AI 創業家」；想讓 AI 幫你工作，上四年級「AI 超級主理人」。一階一階往上走就好。" },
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

function Actions({ className = "", plans = [] }: { className?: string; plans?: Plan[] }) {
  if (plans.length > 0) {
    const [first, second] = orderPlans(plans);
    return (
      <div className={className}>
        <div className="flex flex-col gap-3 sm:flex-row">
          <a href={checkoutHref(first.code)} className={primary} data-testid="starter-buy">立即報名 {twd(first.price)}<ArrowRight className="h-4 w-4" /></a>
          {second && <a href={checkoutHref(second.code)} className={secondary} data-testid="starter-buy-second">{second.title} {twd(second.price)}<ArrowRight className="h-4 w-4" /></a>}
        </div>
        <p className="mt-3 text-sm text-muted-foreground">付款後到學員後台選上課梯次。還有問題？<a href={LINE_URL} target="_blank" rel="noopener noreferrer" className="font-bold text-primary underline" data-testid="starter-line">加 LINE 問我們</a></p>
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
  useEffect(() => { document.title = "AI大學幼幼班｜一年級：帶你認識 AI｜AI大學|AI University"; }, []);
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
                <Sparkles className="h-3.5 w-3.5" />AI 大學一年級・實體課
              </p>
              <h1 className="text-4xl font-black leading-[1.15] tracking-tight sm:text-5xl">
                AI 大學幼幼班
                <span className="mt-2 block bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-2xl leading-snug text-transparent sm:text-3xl">一年級：帶你認識 AI</span>
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                3 小時，認識 ChatGPT、Gemini、Claude 三大 AI，聽懂常見的 AI 名詞，再用你自己的照片，做出一張 AI 人物三視圖帶回家。
              </p>
              <ul className="mt-5 flex flex-wrap gap-2 text-sm font-bold">
                {["3 小時", "每班 6–8 人", "每 4 人 1 位助教", "帶手機就好"].map(item => <li key={item} className="rounded-full bg-primary/10 px-3.5 py-1.5 text-primary">{item}</li>)}
              </ul>
              <Actions className="mt-7" plans={plans} />
            </div>
            <img src={COVER} alt="AI 大學幼幼班一年級：帶你認識 AI" className="aspect-[16/9] w-full rounded-3xl border border-border object-cover shadow-2xl shadow-primary/15" />
          </div>
        </section>

        <section className="border-y border-border/60 bg-muted/30 py-12 sm:py-16">
          <div className={box}>
            <Head eyebrow="For you" title="這堂課是給這樣的你" note="特別為 50 歲以上、AI 零基礎的朋友設計。慢慢來、一次一步、教到會。" />
            <div className="grid gap-4 sm:grid-cols-3">
              {["常聽到 AI，卻不知道從哪裡開始。", "ChatGPT、Gemini、Claude 分不清楚，不知道該用哪一個。", "怕自己年紀大學不會，想有人在旁邊一步一步帶。"].map(text => (
                <p key={text} className="rounded-2xl border border-border bg-card p-5 text-base font-bold leading-relaxed">{text}</p>
              ))}
            </div>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {FACTS.map(fact => (
                <div key={fact.label} className="rounded-2xl border border-border bg-card p-4 sm:p-5">
                  <fact.icon className="mb-2 h-6 w-6 text-primary" aria-hidden="true" />
                  <p className="text-lg font-black">{fact.label}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">{fact.note}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="py-12 sm:py-16">
          <div className={box}>
            <Head eyebrow="Three AIs" title="三大 AI，各有拿手的事" note="三家都能用。先挑一個每天用，比三個都裝更重要。" />
            <div className="grid gap-4 lg:grid-cols-3">
              {AIS.map(ai => (
                <article key={ai.name} className="flex flex-col rounded-2xl border border-border bg-card p-5" data-testid={`starter-ai-${ai.name}`}>
                  <p className="text-xs font-bold text-muted-foreground">{ai.maker}</p>
                  <h3 className="text-xl font-black">{ai.name}</h3>
                  <p className="mt-1 text-sm font-bold text-primary">{ai.nickname}</p>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{ai.best}</p>
                  <p className="mt-3 rounded-xl bg-muted/60 px-3 py-2 text-sm"><b>適合：</b>{ai.use}</p>
                </article>
              ))}
            </div>
            <p className="mt-5 rounded-2xl border border-primary/20 bg-primary/5 p-4 text-sm leading-relaxed sm:text-base">
              <b>課堂上會現場比一比：</b>把同一個問題（例如「幫兩位 65 歲的長輩規劃台南兩天一夜、不要走太多路、要有好吃的小吃」）同時問三家 AI，看你最喜歡誰的回答。
            </p>
          </div>
        </section>

        <section className="border-y border-border/60 bg-muted/30 py-12 sm:py-16">
          <div className={box}>
            <Head eyebrow="Plain words" title="AI 名詞，用生活比喻講一次就懂" note="聽不懂名詞，不是你的問題，是沒有人用白話講過。" />
            <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {WORDS.map(item => (
                <div key={item.term} className="rounded-2xl border border-border bg-card p-5">
                  <dt className="text-lg font-black text-primary">{item.term}</dt>
                  <dd className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">{item.plain}</dd>
                  <dd className="mt-2 text-sm font-bold">就像：{item.like}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="py-12 sm:py-16">
          <div className={box}>
            <Head eyebrow="Schedule" title="3 小時怎麼上" note="實際上課時間依你報名的梯次為準。" />
            <ol className="grid gap-4 sm:grid-cols-2">
              {SCHEDULE.map((item, index) => (
                <li key={item.title} className="flex gap-4 rounded-2xl border border-border bg-card p-5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-accent text-base font-black text-white">{index + 1}</span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-primary">{item.time}</p>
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
            <Head eyebrow="Hands-on" title="實作：做出長得像你的 AI 人物" note="一張照片，變成一張正面、側面、背面都有的 AI 人物三視圖。" />
            <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {STEPS.map((step, index) => (
                <li key={step.title} className="rounded-2xl border border-border bg-card p-4">
                  <p className="text-xs font-bold text-primary">步驟 {index + 1}</p>
                  <h3 className="mt-0.5 text-base font-black">{step.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{step.note}</p>
                </li>
              ))}
            </ol>
            <div className="mt-5 rounded-2xl border border-primary/30 bg-primary/5 p-5">
              <p className="text-sm font-bold text-primary">帶回家的提示詞公式</p>
              <p className="mt-1 text-lg font-black leading-relaxed">誰（主角）＋什麼風格＋長相特徵＋穿什麼＋在哪裡＋畫面要求</p>
              <p className="mt-2 text-sm text-muted-foreground">課堂上用 AI 創意工坊實作，一次學會，回家照著做也行。</p>
            </div>
          </div>
        </section>

        <section className="py-12 sm:py-16">
          <div className={box}>
            <div className="grid gap-4 lg:grid-cols-2">
              <article className="rounded-3xl border border-border bg-card p-6 sm:p-8">
                <ShieldCheck className="mb-3 h-8 w-8 text-primary" aria-hidden="true" />
                <h2 className="text-2xl font-black">你的照片，你作主</h2>
                <ul className="mt-3 space-y-2 text-base leading-relaxed text-muted-foreground">
                  <li>拍照前先說明照片用途、存在哪裡、課後怎麼刪除，並簽肖像同意書。</li>
                  <li>不強迫任何人拍自己，也可以用示範照片或寵物照。</li>
                  <li>只用你本人的照片，不上傳家人或朋友的照片。</li>
                  <li>拿你的作品或合照當宣傳素材前，一定先問過你。</li>
                </ul>
              </article>
              <article className="rounded-3xl border border-primary/30 bg-primary/5 p-6 sm:p-8">
                <ShieldAlert className="mb-3 h-8 w-8 text-primary" aria-hidden="true" />
                <h2 className="text-2xl font-black">順便學會防詐騙</h2>
                <p className="mt-3 text-base leading-relaxed text-muted-foreground">親眼看過 AI 用一張照片就做出你的樣子，就知道壞人也能做出假的照片、影片和聲音。</p>
                <ul className="mt-3 space-y-2 text-base leading-relaxed text-muted-foreground">
                  <li>接到「兒子、女兒」視訊或電話要錢，先掛掉，再用自己存的號碼打回去確認。</li>
                  <li>跟家人約一個「家庭暗號」。</li>
                </ul>
              </article>
            </div>
          </div>
        </section>

        <section className="border-y border-border/60 bg-muted/30 py-12 sm:py-16">
          <div className={box}>
            <Head eyebrow="Course map" title="一到四年級，讓你的 AI 人物越來越厲害" note="今天做出的 AI 人物，就是你往上學的主角。" />
            <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {GRADES.map(item => (
                <li key={item.grade} className={`flex flex-col rounded-2xl border p-5 ${item.href ? "border-border bg-card" : "border-primary/50 bg-primary/5"}`}>
                  <p className="text-xs font-bold text-primary">{item.grade}</p>
                  <h3 className="mt-1 text-lg font-black">{item.name}</h3>
                  <p className="mt-2 text-sm font-bold">{item.story}</p>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">學：{item.learn}</p>
                  <p className="mt-1 flex-1 text-sm leading-relaxed text-muted-foreground">做出：{item.make}</p>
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
              <Head eyebrow="Plans" title="選好方案，直接報名" note="付款後到學員後台選你方便的上課梯次，北、中、南都有。" />
              <div className="grid gap-4 md:grid-cols-2">
                {orderPlans(plans).map(plan => (
                  <article key={plan.code} className="flex flex-col rounded-3xl border border-border bg-card p-6 sm:p-8">
                    <h3 className="text-xl font-black">{plan.title}</h3>
                    {plan.description && <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{plan.description}</p>}
                    <p className="mt-4 text-4xl font-black">{twd(plan.price)}</p>
                    <ul className="mt-4 flex-1 space-y-2 text-sm leading-relaxed text-muted-foreground">
                      {(plan.features ?? []).map(feature => <li key={feature} className="flex gap-2"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />{feature}</li>)}
                    </ul>
                    <a href={checkoutHref(plan.code)} className={`${primary} mt-6`} data-testid={`starter-buy-${plan.code}`}>立即報名<ArrowRight className="h-4 w-4" /></a>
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
              <h2 className="text-2xl font-black sm:text-4xl">一個上午，帶走你的第一個 AI 人物</h2>
              <p className="mx-auto mt-3 max-w-xl text-base leading-relaxed text-white/80">{plans.length > 0 ? "選好方案直接報名，付款後到學員後台選上課梯次。" : "開課時間與報名方式，加 LINE 問我們最快。也可以先免費註冊。"}</p>
              <Actions className="mt-7 flex flex-col items-center [&_p]:text-white/80 [&_p_a]:text-white" plans={plans} />
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
