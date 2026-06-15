import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Lang = "en" | "zh";

const STORAGE_KEY = "global_lang";

function detectInitialLang(): Lang {
  if (typeof window === "undefined") return "en";
  try {
    const params = new URLSearchParams(window.location.search);
    const q = params.get("lang");
    if (q === "en" || q === "zh") return q;
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "en" || saved === "zh") return saved;
    const nav = navigator.language.toLowerCase();
    if (nav.startsWith("zh")) return "zh";
  } catch {}
  return "en";
}

interface LangContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: <K extends keyof Translations>(key: K) => string;
}

const LangContext = createContext<LangContextValue | null>(null);

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => detectInitialLang());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, lang);
      document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
    } catch {}
  }, [lang]);

  const setLang = (l: Lang) => setLangState(l);

  const t = <K extends keyof Translations>(key: K): string => {
    const entry = translations[key];
    return entry?.[lang] ?? entry?.en ?? String(key);
  };

  return <LangContext.Provider value={{ lang, setLang, t }}>{children}</LangContext.Provider>;
}

export function useLang() {
  const ctx = useContext(LangContext);
  if (!ctx) throw new Error("useLang must be used within LangProvider");
  return ctx;
}

type Bilingual = { en: string; zh: string };

const translations = {
  // Header / nav
  brand: { en: "Nocoding AI University", zh: "Nocoding AI 大学" },
  studentLogin: { en: "Student Login", zh: "学员登录" },
  langToggle: { en: "中文", zh: "English" },

  // Hero
  heroBadge: { en: "Available worldwide", zh: "面向全球开放" },
  heroTitle1: { en: "Build your first ", zh: "用 " },
  heroTitleHighlight: { en: "AI-powered business", zh: "AI 打造你的第一个赚钱事业" },
  heroTitle2: { en: " — without writing code.", zh: " — 完全不用写程式。" },
  heroSubtitle: {
    en: "Join thousands of students who've launched real products, websites, and revenue using AI tools and templates. Two simple plans. One global community. 365-day access.",
    zh: "加入数千位学员的行列，用 AI 工具与模板做出真实可上线的产品、网站与营收。两种方案，一个全球社群，365 天访问。",
  },
  heroCtaPrimary: { en: "See plans & enroll", zh: "查看方案立即报名" },
  heroCtaSecondary: { en: "Watch the intro", zh: "观看介绍影片" },

  // Benefits
  benefitNonCoder: { en: "Built for non-coders", zh: "为零基础设计" },
  benefitNonCoderText: { en: "Step-by-step lessons. No prior tech experience needed.", zh: "循序渐进的课程，完全不需要技术背景。" },
  benefitTools: { en: "Real AI tools included", zh: "实战 AI 工具与模板" },
  benefitToolsText: { en: "Templates, prompts, and 100+ credits to start building today.", zh: "提示词、模板，加上初始积分，让你今天就能开始动手做。" },
  benefitCommunity: { en: "Active community", zh: "活跃的社群" },
  benefitCommunityText: { en: "Get answers fast from peers and mentors who've been there.", zh: "向走过同样路的同学与导师，快速取得答案。" },

  // Pain points
  painTitle: { en: "Stuck building \"someday\"?", zh: "你是不是一直卡在「以后再说」？" },
  painSubtitle: { en: "If you've felt any of these, you're in the right place.", zh: "以下情境如果你有共鸣，那你来对地方了。" },
  pain1: { en: "You have ideas but freeze when it's time to ship", zh: "脑中很多想法，但真要开始就卡住" },
  pain1Text: { en: "Tutorials, courses, half-built side projects — yet nothing live.", zh: "看了一堆教学、买了好几堂课、做了一半的副业，结果都没上线。" },
  pain2: { en: "Coding feels like a wall you can't get over", zh: "写程式像翻不过去的墙" },
  pain2Text: { en: "Every time you try, syntax errors and unfamiliar tools push you back.", zh: "每次想试，都被语法错误与陌生工具劝退。" },
  pain3: { en: "You're paying for tools you don't really use", zh: "订阅了一堆工具，但都没真的用起来" },
  pain3Text: { en: "ChatGPT, Notion AI, Midjourney… subscribed, never shipped.", zh: "ChatGPT、Notion AI、Midjourney…订了一堆，却没产出任何成品。" },
  pain4: { en: "Time keeps passing, results don't", zh: "时间一直过，但成果没在累积" },
  pain4Text: { en: "Months turn into a year. The same goals. No traction.", zh: "几个月变成一年，目标一样,毫无进展。" },

  // Why now / Truth
  truthTitle: { en: "Why this works now (and didn't 2 years ago)", zh: "为什么现在做得到，两年前还做不到" },
  truthBody: {
    en: "AI has fundamentally changed what one non-technical person can ship. With the right system, you can launch a real product in weeks — not the years it used to take. We teach the exact stack and workflow that lets students with zero coding background go from idea to live website, working AI tool, and first paying customer.",
    zh: "AI 彻底改变了一个非技术人能做出什么。只要有正确的方法，你可以在几周内把一个真实产品上线 —— 而不是过去那种动辄好几年的开发流程。我们教的是一整套实战工具栈与工作流，让零基础的学员从构想 → 上线网站 → 可用 AI 工具 → 第一位付费客户。",
  },

  // Curriculum
  curriculumTitle: { en: "What you'll learn", zh: "你将会学到的内容" },
  curriculumSubtitle: { en: "Lessons designed in order — each one ships something real.", zh: "课程依序设计，每一堂都让你做出实际成品。" },
  c1: { en: "AI foundations & the no-code mindset", zh: "AI 基础与无代码思维" },
  c2: { en: "Picking your first product idea", zh: "挑选你的第一个产品方向" },
  c3: { en: "Building a landing page in a day", zh: "一天内做出落地页" },
  c4: { en: "Using AI to write copy that converts", zh: "用 AI 写出能转换的销售文案" },
  c5: { en: "Designing visuals & branding without a designer", zh: "不用设计师也能做出品牌视觉" },
  c6: { en: "Connecting payments & getting your first sale", zh: "串接金流，拿下第一笔订单" },
  c7: { en: "Automations that save you hours every week", zh: "每周帮你省下数小时的自动化" },
  c8: { en: "Email + community: keep customers coming back", zh: "Email 与社群：让客户持续回流" },
  c9: { en: "Customer support without burning out", zh: "不会烧光自己的客服系统" },
  c10: { en: "Analytics: knowing what's actually working", zh: "数据分析：分清真正有用的事" },
  c11: { en: "Scaling: from one product to a small portfolio", zh: "从一个产品扩展为小型产品组合" },
  c12: { en: "Shipping consistently — your action plan", zh: "稳定出货 —— 你的行动计画" },
  c13: { en: "Advanced AI workflows for solo builders", zh: "进阶 AI 工作流（限 Full）" },
  c14: { en: "Productizing AI agents", zh: "将 AI Agent 包装成产品（限 Full）" },
  c15: { en: "Paid acquisition fundamentals", zh: "付费流量基础（限 Full）" },
  c16: { en: "Mentorship sessions: 1-on-1 strategy", zh: "1 对 1 导师诊断（限 Full）" },
  c17: { en: "Case studies & playbooks from grads", zh: "学员案例与剧本拆解（限 Full）" },
  fullOnly: { en: "Full only", zh: "限 Full 方案" },

  // Outcomes / proof
  outcomesTitle: { en: "Real outcomes from past students", zh: "过去学员的真实成果" },
  outcomesSubtitle: { en: "These weren't engineers. They started exactly where you are.", zh: "他们都不是工程师，他们就是从你现在的起点开始的。" },
  outcome1: { en: "Launched a paid SaaS in 6 weeks", zh: "6 周内上线一个付费 SaaS" },
  outcome2: { en: "First $1K month from a one-page site", zh: "用一页式网站做出首个 $1K 月营收" },
  outcome3: { en: "Built an internal AI tool that replaced a $40K hire", zh: "做出取代年薪 $40K 招募的内部 AI 工具" },
  outcome4: { en: "Quit consulting, runs 3 small AI products", zh: "辞去顾问工作，经营 3 个小型 AI 产品" },

  // Testimonials
  testimonialsTitle: { en: "What students say", zh: "学员怎么说" },
  testimonial1Quote: { en: "I'd been stuck for over a year. In 30 days I had a real product live and my first three customers.", zh: "我卡了一年多，结果 30 天内就上线了真实产品，并且拿到前三位客户。" },
  testimonial1Author: { en: "Maya — solo founder", zh: "Maya — 独立创业者" },
  testimonial2Quote: { en: "I'm not technical. I now ship a small AI tool every weekend and one already pays my rent.", zh: "我没有技术背景，现在每个周末都能做出一个小型 AI 工具，其中一个已经付得起我的房租。" },
  testimonial2Author: { en: "Ravi — designer turned builder", zh: "Ravi — 从设计师转为产品建造者" },
  testimonial3Quote: { en: "The mentorship calls saved me months. They told me exactly what to cut.", zh: "导师 1 对 1 让我少走好几个月弯路，他们直接告诉我哪些事该砍掉。" },
  testimonial3Author: { en: "Jordan — Full member", zh: "Jordan — Full 学员" },

  // Instructor
  instructorTitle: { en: "Who's teaching", zh: "谁在教你" },
  instructorBio: {
    en: "I'm a builder who's launched and grown multiple AI-first products solo. I teach the exact system I use every day — no hype, no fluff, just what ships. You get my full curriculum, my templates, and (on Full) my eyes on your specific situation.",
    zh: "我是一位独立产品建造者，曾以一人之力推出并经营多个 AI-first 产品。我教的是我每天真正在用的系统 —— 不夸大、不灌水、只讲能上线的事。你会拿到我完整的课程、模板，以及（Full 方案）我亲自看你具体情况给出建议。",
  },

  // Pricing
  pricingTitle: { en: "Choose your plan", zh: "选择你的方案" },
  pricingSubtitle: { en: "Start with Starter and upgrade anytime — pay only the $101 difference.", zh: "可以先从 Starter 开始,日后随时升级 —— 只需补差价 $101。" },
  starter: { en: "Starter", zh: "Starter 方案" },
  starterTagline: { en: "Foundations + community", zh: "基础课程 + 社群" },
  full: { en: "Full", zh: "Full 方案" },
  fullTagline: { en: "Everything + 1-on-1 mentorship", zh: "完整课程 + 1 对 1 导师" },
  bestValue: { en: "Best value", zh: "最受欢迎" },
  perOneTime: { en: "USD · one-time", zh: "美元 · 一次性付款" },
  starterCta: { en: "Start with Starter", zh: "选 Starter" },
  fullCta: { en: "Get Full Access", zh: "选 Full" },
  starter1: { en: "Lessons 1 - 12 (foundation curriculum)", zh: "第 1-12 堂（基础课程）" },
  starter2: { en: "Private student community", zh: "学员私密社群" },
  starter3: { en: "Template library access", zh: "模板素材库" },
  starter4: { en: "100 AI credits to start", zh: "100 点 AI 积分" },
  starter5: { en: "365-day access & future updates", zh: "365 天访问 + 后续更新" },
  full1: { en: "All lessons (full curriculum)", zh: "全部课程内容" },
  full2: { en: "Private student community", zh: "学员私密社群" },
  full3: { en: "Template library access", zh: "模板素材库" },
  full4: { en: "500 AI credits to start", zh: "500 点 AI 积分" },
  full5: { en: "1-on-1 mentorship sessions", zh: "1 对 1 导师诊断" },
  full6: { en: "Free 30-min strategy consultation", zh: "免费 30 分钟策略咨询" },
  full7: { en: "365-day access & future updates", zh: "365 天访问 + 后续更新" },
  paymentNote: { en: "Secure checkout · USD · Card / Alipay / WeChat Pay · Instant access after payment", zh: "安全结帐 · 美元 · 信用卡 / 支付宝 / 微信支付 · 付款后立即开通" },

  // FAQ
  faqTitle: { en: "Frequently asked questions", zh: "常见问题" },
  faq1Q: { en: "What's the difference between Starter and Full?", zh: "Starter 和 Full 差在哪？" },
  faq1A: { en: "Starter unlocks the foundation lessons (1-12), the community, the template library, and 100 AI credits. Full includes the entire curriculum, 500 credits, and 1-on-1 mentorship + free strategy consultation.", zh: "Starter 开通 1-12 堂基础课、学员社群、模板库与 100 点 AI 积分。Full 则是全部课程内容、500 点积分、1 对 1 导师 + 免费策略咨询。" },
  faq2Q: { en: "Can I upgrade later?", zh: "我可以之后再升级吗？" },
  faq2A: { en: "Yes. From inside the student portal you can upgrade Starter to Full anytime by paying the $101 difference. You'll get +400 credits and instant access to all advanced lessons and mentorship.", zh: "可以。在学员后台随时可将 Starter 升级到 Full，只需补差价 $101。升级后立即获得 +400 积分以及全部进阶课程与导师诊断。" },
  faq3Q: { en: "How long do I have access?", zh: "我可以使用多久？" },
  faq3A: { en: "365-day access. You also get all future updates to the curriculum at no extra cost.", zh: "365 天访问，并免费获得所有后续课程更新。" },
  faq4Q: { en: "Do I need any coding experience?", zh: "需要会写程式吗？" },
  faq4A: { en: "No. The course is built specifically for non-coders. We use AI tools, templates, and visual builders to ship real products.", zh: "完全不用。本课程专为非技术背景的人设计，使用 AI 工具、模板与视觉化工具来打造真实产品。" },
  faq5Q: { en: "What payment methods do you accept?", zh: "支援哪些付款方式？" },
  faq5A: { en: "All major credit and debit cards, plus Alipay and WeChat Pay. Processed securely by Stripe and Airwallex in USD.", zh: "支援主流信用卡 / 借记卡，以及支付宝、微信支付，由 Stripe 与 Airwallex 安全处理，结算币别为美元。" },

  // ============ Vsl-mirror section titles ============
  // Hero (Vsl-mirror)
  vslHeroBadge: { en: "Full seminar replay", zh: "完整说明会影片" },
  vslHeroTitle1: { en: "AI Entrepreneur — ", zh: "AI 创业家｜" },
  vslHeroTitleHl: { en: "build your first money-making system with AI", zh: "用 AI 打造你的第一个赚钱系统" },
  vslHeroSubtitle: { en: "Watch the full seminar first, then sign up below to get started.", zh: "先看完这支说明会影片，再于下方填写报名表单立即开始" },
  vslHeroCta: { en: "Enroll now", zh: "立即报名" },
  vslHeroNote: { en: "USD pricing · 365-day access · Instant onboarding", zh: "美元定价 · 365 天访问 · 即买即用" },

  // Career pain points (Vsl-mirror)
  cpTitle1: { en: "Different roles, ", zh: "不同身份，" },
  cpTitleHl: { en: "the same solution", zh: "同一个解法" },
  cpSubtitle: { en: "No matter what you do today, this course gives you the fastest path to monetization.", zh: "不管你现在的职业是什么，这套课程都能帮你找到最快的赚钱路径。" },
  cpColRole: { en: "Role", zh: "职业" },
  cpColPain: { en: "Biggest pain", zh: "最大痛点" },
  cpColSolution: { en: "What this course does for you", zh: "这套课程帮你做什么" },
  cpColMoney: { en: "Fastest way to earn", zh: "最快赚钱方式" },
  cpMobilePain: { en: "Pain: ", zh: "痛点：" },
  cpMobileSolution: { en: "Course helps you: ", zh: "课程帮你：" },

  // Market truth (Vsl-mirror)
  mtBadge: { en: "Market truth", zh: "市场真相" },
  mtTitle1: { en: "There are tons of AI teachers — ", zh: "教 AI 的人一大堆，" },
  mtTitleHl: { en: "but how many can actually get you paid?", zh: "但能带你赚到钱的有几个？" },
  mtSubtitle: { en: "AI courses break into three layers. Most stop at tools. The few that take you all the way to revenue are rare.", zh: "市场上的 AI 课程分三层。大部分只教你用工具，真正能带你走到变现的，屈指可数。" },
  mtYourCourseHere: { en: "Your course is here ↓", zh: "你的课程在这里 ↓" },
  mtClosingTitle: { en: "Stay on layer 1, or jump straight to layer 3?", zh: "你要继续待在第一层，还是直接跳到第三层？" },
  mtClosingSub: { en: "The choice is yours.", zh: "选择权在你手上。" },

  // Course preview (Vsl-mirror)
  cpvTitle1: { en: "The course shows you ", zh: "课程带你看到" },
  cpvTitleHl: { en: "the complete revenue blueprint", zh: "完整赚钱蓝图" },
  cpvSubtitle: { en: "We unpack the entire AI Entrepreneur system so you can see the clear path from zero to automated income.", zh: "为你拆解 AI 创业家的完整系统，让你看见从 0 到自动收入的清晰路径。" },

  // Curriculum (Vsl-mirror)
  curTitle1: { en: "17 lessons to build your ", zh: "17 堂课，打造你的" },
  curTitleHl: { en: "automated revenue system", zh: "自动赚钱系统" },
  curSubtitle: { en: "17 lessons · 4 phases — from awakening to automation, the full AI Entrepreneur build.", zh: "17 单元 · 4 大阶段 · 从觉醒到自动赚钱，带你完成「AI 创业家」的完整布局。" },
  curClosingTitle: { en: "The full AI Entrepreneur loop", zh: "完整 AI 创业商业闭环" },
  curClosingSub: { en: "Traffic → Conversion → Repeat → Scale → Automate", zh: "流量 → 成交 → 回购 → 放大 → 自动运作" },

  // Phase labels
  phase1Label: { en: "Phase 1 · Awakening & Positioning", zh: "第一阶段｜觉醒与定位" },
  phase1Badge: { en: "Lessons 1-3", zh: "第 1-3 单元" },
  phase2Label: { en: "Phase 2 · Build the Site", zh: "第二阶段｜动手建站" },
  phase2Badge: { en: "Lessons 4-8", zh: "第 4-8 单元" },
  phase2Milestone: { en: "Milestone: a full revenue-ready website is live", zh: "里程碑：可以收钱的完整官网上线" },
  phase3Label: { en: "Phase 3 · Traffic & Conversion", zh: "第三阶段｜流量与成交" },
  phase3Badge: { en: "Lessons 9-12", zh: "第 9-12 单元" },
  phase3Warning: { en: "Stuck? Lesson 12 fixes the traffic-but-no-sales problem.", zh: "卡点：有流量但不成交？第 12 单元解决" },
  phase3Milestone: { en: "Milestone: traffic comes in, orders close automatically", zh: "里程碑：流量进来，订单自动成交" },
  phase4Label: { en: "Phase 4 · Automation & Loop", zh: "第四阶段｜自动化与闭环" },
  phase4Badge: { en: "Lessons 13-17", zh: "第 13-17 单元" },

  // Exclusive resources (Vsl-mirror)
  exBadge: { en: "What you can't get elsewhere", zh: "你在别处得不到的" },
  exTitle1: { en: "Not just techniques — ", zh: "不只教你技术，还给你" },
  exTitleHl: { en: "a full resource stack", zh: "一整套资源" },
  exSubtitle: { en: "Other courses give you videos. We give you the platform, the traffic, and the chance to teach. That's the real difference.", zh: "别人只给你课程影片。我们直接给你平台、流量、和成为讲师的机会 —— 这才是真正的差异。" },
  exBonusHeading1: { en: "Enroll and also get the ", zh: "报名再送，" },
  exBonusHeadingHl: { en: "complete revenue toolkit", zh: "全套赚钱工具包" },

  // Instructor (Vsl-mirror)
  insBadge: { en: "Your AI entrepreneurship coach", zh: "你的 AI 创业教练" },
  insName: { en: "ANDY", zh: "ANDY 小安老师" },
  insSubName: { en: "Andy Cheng", zh: "Andy Cheng" },
  insBio: { en: "15 years of entrepreneurial experience across education, F&B, cleaning, marketing and e-commerce. Shareholder in 10+ companies and still expanding. Beyond teaching the tools, Andy brings real multi-industry experience — helping you see the business fundamentals, avoid traps, and build your own AI revenue system.", zh: "15 年创业历程，从教育、餐饮、清洁、行销到电商，涉足多元产业，持有 10+ 家企业股东身份，持续拓展商业版图。不只是教你工具，更以真实的多产业创业经验，带你看懂商业本质、避开创业陷阱，用 AI 打造属于你自己的赚钱系统。" },
  insQuote: { en: "I'm not just an AI teacher — I make money with AI. Every system in the portfolio above is one I built and run on autopilot.", zh: "我不是只会教 AI 的老师 —— 我自己就是用 AI 在赚钱。前面那些作品集，每一套系统都是我亲手用 AI 打造、正在自动运转的事业。" },

  // Portfolio (Vsl-mirror)
  pfBadge: { en: "Instructor's AI portfolio", zh: "讲师的 AI 作品集" },
  pfTitle1: { en: "These systems were ", zh: "这些系统，都是" },
  pfTitleHl: { en: "built solo with AI", zh: "一个人用 AI 打造的" },
  pfSubtitle: { en: "No engineers, no designers — every one of these is making money on autopilot. You can do this too.", zh: "不请工程师、不请设计师 —— 每一套系统都在自动赚钱。你也可以做到。" },
  pfMore: { en: "More automated revenue systems are revealed inside the course!", zh: "还有更多自动赚钱系统，课程里一次展示给你看！" },
  pfClosing: { en: "Every project above was built solo by the instructor using AI — no coding required. You can do this too.", zh: "以上作品皆由讲师一人使用 AI 独立完成，不需要任何程式基础，你也做得到。" },
  pfNotPublic: { en: "Not public", zh: "未开放" },
  pfStudentPlatform: { en: "Student platform", zh: "学员平台" },

  // Testimonials (Vsl-mirror)
  tsTitle: { en: "What students say", zh: "学员怎么说？" },

  // Guarantee (Vsl-mirror)
  grTitle1: { en: "Our ", zh: "我们的" },
  grTitleHl: { en: "guarantee promise", zh: "保证承诺" },
  grHeading1: { en: "Didn't get it? ", zh: "学不会？" },
  grHeadingHl: { en: "Re-take free!", zh: "免费重来！" },
  grBody1: { en: "If you complete every lesson and still can't ship your AI system, we'll let you ", zh: "如果你认真学习完所有课程，仍然无法打造出你的 AI 系统，我们承诺让你" },
  grBodyBold: { en: "re-learn for free", zh: "免费重新学习" },
  grBody2: { en: " until you really get it.", zh: "，直到你真正学会为止。" },
  grStep1: { en: "Finish every lesson", zh: "认真学完" },
  grStep1Desc: { en: "Complete all the course content", zh: "完成所有课程内容" },
  grStep2: { en: "Couldn't ship", zh: "做不出来" },
  grStep2Desc: { en: "Your system isn't live yet", zh: "系统未能成功上线" },
  grStep3: { en: "Re-learn for free", zh: "免费重修" },
  grStep3Desc: { en: "Take the course again, no questions asked", zh: "无条件重新学习" },
  grFooter: { en: "We have absolute confidence in our teaching quality — that's our promise to you.", zh: "我们对教学品质有绝对信心，这是我们给你的承诺。" },

  // Pricing strip
  pricingStripTitle1: { en: "Pick your plan and ", zh: "选择方案，" },
  pricingStripTitleHl: { en: "start today", zh: "今天就开始" },

  // Footer (Vsl-mirror)
  footerBrandPrefix: { en: "Nocoding ", zh: "Nocoding " },
  footerBrandSuffix: { en: " University", zh: " 大学" },
  footerTerms: { en: "Terms", zh: "服务条款" },
  footerPrivacy: { en: "Privacy", zh: "隐私权政策" },
  footerStudentPortal: { en: "Student portal", zh: "学员后台" },
  footerCopyright: { en: "All rights reserved", zh: "版权所有" },
  footerTagline: { en: "Empowering every idea with AI", zh: "用 AI 赋能每一个创意" },

  // Final CTA
  finalCtaTitle: { en: "Ready to build?", zh: "准备好开始了吗？" },
  finalCtaSubtitle: { en: "Pick a plan and get instant access to the portal.", zh: "选一个方案，立即开通学员后台。" },
  finalCtaButton: { en: "Get Full Access — $200", zh: "立即取得 Full 方案 — $200" },
  footer: { en: "© Nocoding AI University. All rights reserved.", zh: "© Nocoding AI University. 保留所有权利。" },

  // Checkout page
  backToPlans: { en: "Back to plans", zh: "返回方案" },
  secureCheckout: { en: "Secure checkout", zh: "安全结帐" },
  checkoutTitle: { en: "Create your account", zh: "建立你的帐号" },
  checkoutSubtitle: { en: "We'll create your student account and take you to a secure payment page.", zh: "我们会建立你的学员帐号，并带你到安全的付款页完成购买。" },
  fullName: { en: "Full name", zh: "姓名" },
  fullNamePlaceholder: { en: "Your name", zh: "你的姓名" },
  email: { en: "Email", zh: "Email" },
  emailPlaceholder: { en: "you@example.com", zh: "you@example.com" },
  password: { en: "Create a password", zh: "建立密码" },
  passwordHint: { en: "(min 6 chars)", zh: "（至少 6 个字符）" },
  passwordHelper: { en: "You'll use this to log in to your student portal.", zh: "你之后会用这组密码登入学员后台。" },
  paymentMethodLabel: { en: "Payment method", zh: "付款方式" },
  payCard: { en: "Credit Card – One-time (Stripe)", zh: "信用卡一次付清（Stripe）" },
  payCardDesc: { en: "Visa, Mastercard, AmEx · USD", zh: "Visa / Mastercard / AmEx · 美元" },
  payAlipay: { en: "Alipay", zh: "支付宝付款" },
  payAlipayDesc: { en: "Pay via Alipay app · USD", zh: "用支付宝 App 完成付款 · 美元" },
  payWechat: { en: "WeChat Pay", zh: "微信付款" },
  payWechatDesc: { en: "Scan QR with WeChat · USD", zh: "用微信扫码完成付款 · 美元" },
  payAirwallex: { en: "International Credit Card (Airwallex)", zh: "国际信用卡刷卡（Airwallex）" },
  payAirwallexDesc: { en: "Visa / Mastercard / JCB · USD", zh: "Visa / Mastercard / JCB · 美元" },
  payContactDesc: { en: "Submit order, then connect with support for QR code", zh: "送出订单后转接客服领取二维码" },
  contactModalTitle: { en: "Connect with customer support", zh: "转接客服领取二维码" },
  contactModalDesc: { en: "We'll send you the payment QR code via WhatsApp. After payment confirmation, your account will be activated.", zh: "我们将通过 WhatsApp 把付款二维码发给您。完成付款后，账号会立即开通。" },
  contactModalCta: { en: "Open WhatsApp", zh: "开启 WhatsApp 转接客服" },
  contactModalCancel: { en: "Cancel", zh: "取消" },
  redirecting: { en: "Redirecting…", zh: "正在跳转…" },
  payButton: { en: "Pay & Get Access", zh: "立即付款并开通" },
  securedBy: { en: "Secured by Stripe & Airwallex · No charges until you confirm", zh: "由 Stripe 与 Airwallex 安全保护 · 你确认前不会扣款" },
  orderSummary: { en: "Order summary", zh: "订单摘要" },
  totalToday: { en: "Total today", zh: "本次应付" },
  errEmailName: { en: "Please enter your name and email.", zh: "请输入姓名与 Email。" },
  errPassword: { en: "Password must be at least 6 characters.", zh: "密码至少 6 个字符。" },
  errCheckout: { en: "Could not start checkout.", zh: "无法启动结帐流程。" },
  errNoUrl: { en: "No checkout URL returned. Please try again.", zh: "未取得付款连结，请重试。" },
  errNetwork: { en: "Network error. Please try again.", zh: "网络错误，请重试。" },
} as const;

type Translations = typeof translations;
