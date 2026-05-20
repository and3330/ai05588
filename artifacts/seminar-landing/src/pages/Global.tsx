import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import {
  ShoppingCart, ArrowRight, Play, Check, Crown,
  Briefcase, Palette, Building2, GraduationCap,
  UtensilsCrossed, Home, Sparkles, ShoppingBag, Megaphone, PenTool,
  Flame, AlertTriangle, Swords, ArrowDown,
  BookOpen, MonitorPlay, Bot, Trophy, Headphones,
  Lightbulb, Target, Heart, FileText, Cpu, Globe, Users, CreditCard,
  Search, BarChart3, ShieldCheck, MessageSquare, Video, Share2, RefreshCw,
  Layout, Settings, Package,
  Award, Star, Terminal, DollarSign, Rocket, Instagram,
  ExternalLink, Lock, Gamepad2, MessageCircle, Radio, Compass, Film, MoreHorizontal,
  Quote, Phone,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useLang } from "../lib/i18n";
import { LanguageToggle } from "../components/LanguageToggle";

const BASE = import.meta.env.BASE_URL;

function FloatingBar({ show, onSelectPlan }: { show: boolean; onSelectPlan: () => void }) {
  const { lang } = useLang();
  return (
    <div
      className={`fixed bottom-0 left-0 right-0 z-40 transition-transform duration-300 ${show ? "translate-y-0 pointer-events-auto" : "translate-y-full pointer-events-none"}`}
      role="region"
      aria-hidden={!show}
      inert={!show ? true : undefined}
    >
      <div className="bg-background/95 backdrop-blur-md border-t border-border shadow-2xl shadow-primary/10">
        <div className="container mx-auto px-3 sm:px-4 py-2.5 sm:py-3 flex items-center gap-2 sm:gap-3">
          <a
            href="https://wa.me/85251648207"
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2 sm:px-4 py-2.5 sm:py-3 rounded-xl font-bold text-xs sm:text-sm bg-[#25D366] text-white shadow-md hover:bg-[#1da851] hover:-translate-y-0.5 transition-all"
          >
            <Phone className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
            <span>{lang === "en" ? "Join WhatsApp" : "加入 WhatsApp"}</span>
          </a>
          <button
            type="button"
            onClick={onSelectPlan}
            className="group flex-1 inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2 sm:px-4 py-2.5 sm:py-3 rounded-xl font-black text-xs sm:text-sm bg-gradient-to-r from-primary to-accent text-white shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 hover:-translate-y-0.5 transition-all"
          >
            <ShoppingCart className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
            <span>{lang === "en" ? "Choose plan" : "选择方案"}</span>
            <ArrowRight className="hidden sm:inline w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </button>
        </div>
      </div>
    </div>
  );
}

// ===================== Career pain points =====================

interface CareerRow {
  icon: LucideIcon;
  career: { en: string; zh: string };
  pain: { en: string; zh: string };
  solution: { en: string; zh: string };
  money: { en: string; zh: string };
}

const careers: CareerRow[] = [
  { icon: Briefcase, career: { en: "Office worker", zh: "上班族" }, pain: { en: "One income line, your time is locked up", zh: "收入只有一条线，时间被绑住" }, solution: { en: "Build a side-business site that earns after-hours", zh: "建立副业网站，下班后自动收钱" }, money: { en: "Freelance, sell digital products", zh: "接案、卖数位产品" } },
  { icon: Palette, career: { en: "Freelancer", zh: "自由业者" }, pain: { en: "Unstable gigs — stop working, stop earning", zh: "接案不稳定，停了就没收入" }, solution: { en: "Personal brand site so clients come to you", zh: "打造个人品牌官网，客户主动找上门" }, money: { en: "Lead capture & auto close", zh: "官网收名单、自动成交" } },
  { icon: Building2, career: { en: "Business owner", zh: "老板" }, pain: { en: "You handle everything — can't leave the company", zh: "什么都要亲自处理，离不开公司" }, solution: { en: "Automation systems to reduce headcount needs", zh: "建立自动化系统，减少人力依赖" }, money: { en: "Auto support, auto marketing", zh: "自动化客服、自动化行销" } },
  { icon: GraduationCap, career: { en: "Teacher / coach", zh: "讲师老师" }, pain: { en: "You only sell time — can't scale", zh: "只能卖时间，无法规模化" }, solution: { en: "Online course platform — knowledge → revenue", zh: "建立线上课程平台，知识变现" }, money: { en: "Course sales, memberships", zh: "课程贩售、会员订阅" } },
  { icon: UtensilsCrossed, career: { en: "Restaurant owner", zh: "餐厅老板" }, pain: { en: "No digital presence, only word-of-mouth", zh: "没有数位化，只靠口碑" }, solution: { en: "Reservations, delivery page, member repeat-orders", zh: "建立预约系统、外送页面、会员回购" }, money: { en: "Online reservations charged automatically", zh: "线上预约收费" } },
  { icon: Home, career: { en: "Real-estate agent", zh: "房仲" }, pain: { en: "Leads come from contacts — unstable", zh: "客户来源靠关系，不稳定" }, solution: { en: "Personal site + buyer-needs form, leads on autopilot", zh: "个人官网＋买家需求表单，自动收询问" }, money: { en: "Inbound enquiries via your site", zh: "官网带进新询问" } },
  { icon: Sparkles, career: { en: "Astrologer / mystic", zh: "命理老师" }, pain: { en: "No online payment system", zh: "没有线上收费系统" }, solution: { en: "Booking system + payments, clients self-checkout", zh: "预约系统＋金流串接，客户自助付款" }, money: { en: "Get paid the moment they book", zh: "线上预约直接收钱" } },
  { icon: ShoppingBag, career: { en: "E-commerce seller", zh: "电商卖家" }, pain: { en: "Reliant on marketplaces — no own traffic", zh: "只靠平台，没有自己的流量" }, solution: { en: "Independent storefront + SEO, no marketplace fees", zh: "独立官网＋SEO，不被平台抽成" }, money: { en: "Direct sales, no platform cuts", zh: "官网直售省手续费" } },
  { icon: Megaphone, career: { en: "Marketer", zh: "行销人员" }, pain: { en: "Your skills make others rich, not you", zh: "技能在帮别人赚钱，自己没收入" }, solution: { en: "Package your services — start consulting or teaching", zh: "打包自己的服务，开始接案或开课" }, money: { en: "Consulting, ad management", zh: "顾问服务、代操广告" } },
  { icon: PenTool, career: { en: "Creator", zh: "创作者" }, pain: { en: "You have traffic, but don't know how to monetize", zh: "有流量但不知道怎么变现" }, solution: { en: "Membership system + digital products, traffic → income", zh: "建立会员系统＋数位产品，流量变收入" }, money: { en: "Subscriptions, digital products", zh: "会员订阅、数位产品" } },
];

function CareerPainPoints() {
  const { t, lang } = useLang();
  return (
    <section className="py-24 bg-muted/30 relative overflow-hidden border-y border-border/50">
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-accent/8 rounded-full blur-[150px] pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-primary/8 rounded-full blur-[120px] pointer-events-none" />
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-100px" }} className="text-center mb-16">
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">
            {t("cpTitle1")}<span className="text-primary">{t("cpTitleHl")}</span>
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">{t("cpSubtitle")}</p>
          <div className="w-24 h-1.5 bg-gradient-to-r from-primary to-accent mx-auto rounded-full mt-8" />
        </motion.div>

        <div className="hidden md:block max-w-5xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-50px" }} className="rounded-2xl border border-border overflow-hidden bg-card">
            <div className="grid grid-cols-[140px_1fr_1fr_160px] bg-gradient-to-r from-primary/10 to-accent/10 border-b border-border">
              <div className="px-4 py-3 text-sm font-bold text-foreground">{t("cpColRole")}</div>
              <div className="px-4 py-3 text-sm font-bold text-foreground">{t("cpColPain")}</div>
              <div className="px-4 py-3 text-sm font-bold text-foreground">{t("cpColSolution")}</div>
              <div className="px-4 py-3 text-sm font-bold text-foreground">{t("cpColMoney")}</div>
            </div>
            {careers.map((row, i) => {
              const Icon = row.icon;
              return (
                <div key={i} className={`grid grid-cols-[140px_1fr_1fr_160px] border-b border-border/50 last:border-b-0 hover:bg-primary/5 transition-colors ${i % 2 === 0 ? "bg-card" : "bg-muted/20"}`}>
                  <div className="px-4 py-3.5 flex items-center gap-2">
                    <Icon className="w-4 h-4 text-primary shrink-0" />
                    <span className="text-sm font-semibold text-foreground">{row.career[lang]}</span>
                  </div>
                  <div className="px-4 py-3.5 text-sm text-red-500/80">{row.pain[lang]}</div>
                  <div className="px-4 py-3.5 text-sm text-muted-foreground">{row.solution[lang]}</div>
                  <div className="px-4 py-3.5">
                    <span className="text-xs font-medium text-primary bg-primary/10 px-2 py-1 rounded-full">{row.money[lang]}</span>
                  </div>
                </div>
              );
            })}
          </motion.div>
        </div>

        <div className="md:hidden space-y-4 max-w-lg mx-auto">
          {careers.map((row, i) => {
            const Icon = row.icon;
            return (
              <motion.div key={i} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-30px" }} transition={{ delay: i * 0.05 }} className="bg-card border border-border rounded-xl p-5 hover:border-primary/30 transition-all">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                    <Icon className="w-4 h-4 text-primary" />
                  </div>
                  <h4 className="text-base font-bold text-foreground">{row.career[lang]}</h4>
                </div>
                <div className="space-y-2 text-sm">
                  <div><span className="text-muted-foreground">{t("cpMobilePain")}</span><span className="text-red-500/80">{row.pain[lang]}</span></div>
                  <div><span className="text-muted-foreground">{t("cpMobileSolution")}</span><span className="text-foreground">{row.solution[lang]}</span></div>
                  <div className="pt-1"><span className="text-xs font-medium text-primary bg-primary/10 px-2 py-1 rounded-full">💰 {row.money[lang]}</span></div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

// ===================== Market truth =====================

type Layer = {
  level: { en: string; zh: string };
  title: { en: string; zh: string };
  tag: { en: string; zh: string };
  tagColor: string;
  desc: { en: string; zh: string };
  icon: LucideIcon;
  borderColor: string;
  bg: string;
  crowd: { en: string; zh: string };
  highlight?: boolean;
};

const layers: Layer[] = [
  {
    level: { en: "Layer 1", zh: "第 1 层" },
    title: { en: "Tool tutorials", zh: "工具教学" },
    tag: { en: "Red ocean", zh: "红海" },
    tagColor: "bg-red-500/10 text-red-500 border-red-500/20",
    desc: { en: "How to use ChatGPT, how to write prompts. You feel \"wow\" but don't know how to make money.", zh: "教你怎么用 ChatGPT、怎么下 Prompt。学完觉得「好厉害」，但不知道怎么赚钱。" },
    icon: AlertTriangle,
    borderColor: "border-border",
    bg: "bg-card",
    crowd: { en: "90% of AI courses are stuck here", zh: "90% 的 AI 课程都在这里" },
  },
  {
    level: { en: "Layer 2", zh: "第 2 层" },
    title: { en: "AI applications", zh: "AI 应用" },
    tag: { en: "Crowded", zh: "竞争中" },
    tagColor: "bg-yellow-500/10 text-yellow-500 border-yellow-500/20",
    desc: { en: "Use AI to write copy, make images, run automation. Useful — but still far from \"making money\".", zh: "教你用 AI 写文案、做图片、搞自动化流程。有用，但离「赚到钱」还差一大步。" },
    icon: Swords,
    borderColor: "border-yellow-500/30",
    bg: "bg-card",
    crowd: { en: "A few courses get this far", zh: "少数课程做到这里" },
  },
  {
    level: { en: "Layer 3", zh: "第 3 层" },
    title: { en: "AI revenue system", zh: "AI 变现系统" },
    tag: { en: "Blue ocean", zh: "蓝海" },
    tagColor: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
    desc: { en: "From business model design → system build → traffic → automated closing — a complete revenue loop.", zh: "从商业模式设计、系统搭建、流量获取到自动成交 —— 一整套可以直接赚钱的闭环。" },
    icon: Crown,
    borderColor: "border-primary/50",
    bg: "bg-gradient-to-br from-primary/5 to-accent/5",
    crowd: { en: "We're here, and we'll bring you up", zh: "我们在这里，而且带你上来" },
    highlight: true,
  },
] as const;

function MarketTruth() {
  const { t, lang } = useLang();
  return (
    <section className="py-24 bg-background relative overflow-hidden">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-primary/8 rounded-full blur-[150px] pointer-events-none" />
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-100px" }} className="text-center mb-16">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-red-500/10 border border-red-500/20 text-red-500 mb-6">
            <Flame className="w-4 h-4" />
            <span className="text-sm font-bold tracking-wide">{t("mtBadge")}</span>
          </div>
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">
            {t("mtTitle1")}<br className="hidden md:block" />
            <span className="text-primary">{t("mtTitleHl")}</span>
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">{t("mtSubtitle")}</p>
          <div className="w-24 h-1.5 bg-gradient-to-r from-red-500 via-yellow-500 to-emerald-500 mx-auto rounded-full mt-8" />
        </motion.div>

        <div className="max-w-3xl mx-auto space-y-4">
          {layers.map((layer, i) => (
            <div key={i}>
              <motion.div initial={{ opacity: 0, x: i === 2 ? 0 : (i === 0 ? -30 : 30) }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, margin: "-50px" }} transition={{ delay: i * 0.15, duration: 0.5 }} className={`relative rounded-2xl border-2 ${layer.borderColor} ${layer.bg} p-6 md:p-8 transition-all duration-300 ${layer.highlight ? "shadow-xl shadow-primary/10 ring-1 ring-primary/20" : ""}`}>
                {layer.highlight && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2">
                    <span className="bg-gradient-to-r from-primary to-accent text-white text-xs font-bold px-5 py-1.5 rounded-full shadow-lg whitespace-nowrap">{t("mtYourCourseHere")}</span>
                  </div>
                )}
                <div className="flex flex-col md:flex-row md:items-center gap-4 md:gap-6">
                  <div className="flex items-center gap-4 shrink-0">
                    <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 ${layer.highlight ? "bg-gradient-to-br from-primary to-accent" : "bg-muted"}`}>
                      <layer.icon className={`w-7 h-7 ${layer.highlight ? "text-white" : "text-muted-foreground"}`} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-bold text-muted-foreground">{layer.level[lang]}</span>
                        <span className={`text-xs font-bold px-2 py-0.5 rounded-full border ${layer.tagColor}`}>{layer.tag[lang]}</span>
                      </div>
                      <h3 className="text-xl font-black text-foreground">{layer.title[lang]}</h3>
                    </div>
                  </div>
                  <div className="flex-1">
                    <p className="text-muted-foreground leading-relaxed mb-2">{layer.desc[lang]}</p>
                    <p className={`text-sm font-bold ${layer.highlight ? "text-primary" : "text-muted-foreground/60"}`}>{layer.crowd[lang]}</p>
                  </div>
                </div>
              </motion.div>
              {i < layers.length - 1 && (
                <div className="flex justify-center py-1">
                  <ArrowDown className="w-5 h-5 text-muted-foreground/30" />
                </div>
              )}
            </div>
          ))}
        </div>

        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mt-14">
          <p className="text-xl md:text-2xl font-black text-foreground mb-2">{t("mtClosingTitle")}</p>
          <p className="text-muted-foreground">{t("mtClosingSub")}</p>
        </motion.div>
      </div>
    </section>
  );
}

// ===================== Course preview =====================

const previewTopics = [
  { icon: BookOpen, title: { en: "The AI Entrepreneur revenue logic", zh: "AI 创业家的赚钱逻辑" }, desc: { en: "Break down how one person uses AI to replace an entire team and build a complete business loop from zero to automated income.", zh: "拆解一个人如何用 AI 取代整个团队，打造从 0 到自动收入的完整商业闭环。" } },
  { icon: MonitorPlay, title: { en: "Build a revenue system live in 30 minutes", zh: "30 分钟现场打造赚钱系统" }, desc: { en: "Watch a complete platform — membership system + auto-payment — built from scratch without writing a single line of code.", zh: "现场示范从无到有，不写一行程式，打造包含会员系统、自动收款的完整商业平台。" } },
  { icon: Bot, title: { en: "A complete AI automation system", zh: "一套完整的 AI 自动化系统" }, desc: { en: "While others patch n8n + Make together, we hand you a complete AI business system so you can focus on making money.", zh: "别人还在用 n8n、Make 东拼西凑，我们直接给你一套完整的 AI 商业系统，让你专注在赚钱这件事上。" } },
  { icon: Headphones, title: { en: "AI customer service = 24-hour salesperson", zh: "AI 自动客服 = 24 小时业务员" }, desc: { en: "Build an AI agent that never sleeps — auto-replies, auto-closes deals, auto-collects payments while you rest.", zh: "打造永不下班的 AI 客服，自动回覆、自动成交、自动收款 —— 你睡觉时它帮你做生意。" } },
  { icon: Trophy, title: { en: "Real student revenue case studies", zh: "真实变现案例拆解" }, desc: { en: "How students went from zero to thousands in monthly passive income using the AI Entrepreneur model.", zh: "分享学员如何从零开始，用 AI 创业家模式实现月入数万的被动收入。" } },
];

function CoursePreview() {
  const { t, lang } = useLang();
  return (
    <section id="preview" className="py-24 bg-background relative">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-100px" }} className="text-center mb-16">
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">{t("cpvTitle1")}<span className="text-primary">{t("cpvTitleHl")}</span></h2>
          <div className="w-24 h-1.5 bg-gradient-to-r from-accent to-primary mx-auto rounded-full" />
          <p className="mt-6 text-lg text-muted-foreground max-w-2xl mx-auto">{t("cpvSubtitle")}</p>
        </motion.div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-5xl mx-auto">
          {previewTopics.map((topic, i) => (
            <motion.div key={i} initial={{ opacity: 0, x: i % 2 === 0 ? -30 : 30 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, margin: "-50px" }} transition={{ delay: 0.1 * i, duration: 0.5 }} className="flex gap-6 p-8 rounded-2xl bg-card/50 border border-border hover:bg-card hover:border-primary/30 transition-all duration-300">
              <div className="shrink-0 w-16 h-16 rounded-2xl bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center border border-border">
                <topic.icon className="w-8 h-8 text-primary" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-foreground mb-2">{topic.title[lang]}</h3>
                <p className="text-muted-foreground leading-relaxed">{topic.desc[lang]}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ===================== Curriculum =====================

type Lesson = { num: number; icon: LucideIcon; title: { en: string; zh: string }; desc: { en: string; zh: string }; result: { en: string; zh: string }; hot?: boolean };
type Phase = { labelKey: "phase1Label" | "phase2Label" | "phase3Label" | "phase4Label"; badgeKey: "phase1Badge" | "phase2Badge" | "phase3Badge" | "phase4Badge"; color: string; warningKey?: "phase3Warning"; milestoneKey?: "phase2Milestone" | "phase3Milestone"; lessons: Lesson[] };

const phases: Phase[] = [
  {
    labelKey: "phase1Label", badgeKey: "phase1Badge", color: "from-violet-500 to-purple-500",
    lessons: [
      { num: 1, icon: Lightbulb, title: { en: "Who AI displaces — and the AI Entrepreneur system", zh: "AI 时代淘汰谁？AI 创业家系统" }, desc: { en: "AI impact · 3 leverage points · system thinking · 5 core AI tools", zh: "AI 冲击 · 三种杠杆 · AI 系统思维 · 五大 AI 工具介绍" }, result: { en: "Your entrepreneur blueprint", zh: "你的创业蓝图" } },
      { num: 2, icon: Target, title: { en: "Business model design — your first AI revenue model", zh: "商业模式设计｜AI 打造你的第一个收入模型" }, desc: { en: "Revenue models · monetization formulas · teach/sell/serve · model design", zh: "收入模型 · 变现公式 · 教学型／贩售型／服务型 · 商业模式设计" }, result: { en: "Your first revenue model", zh: "你的第一个收入模型" } },
      { num: 3, icon: Heart, title: { en: "Your life story — clarify who you are before you move people", zh: "打造你的人生故事｜感动别人之前，先说清楚你是谁" }, desc: { en: "Story formulas · 6 self-intro elements · AI-assisted story · core site material", zh: "感动公式 · 六个自我介绍元素 · AI 整理故事 · 官网灵魂素材" }, result: { en: "A complete self-introduction story", zh: "完整自我介绍故事稿" } },
    ],
  },
  {
    labelKey: "phase2Label", badgeKey: "phase2Badge", color: "from-blue-500 to-cyan-500", milestoneKey: "phase2Milestone",
    lessons: [
      { num: 4, icon: FileText, title: { en: "Launch your official website — first step toward your business", zh: "正式落地官方网站｜先为你的商业模式做出第一步" }, desc: { en: "Site architecture · home title · about · services · CTAs", zh: "官网架构 · 首页标题 · 关于我 · 服务介绍 · 行动呼吁" }, result: { en: "Your first official website", zh: "你的第一个官方网站" } },
      { num: 5, icon: Cpu, title: { en: "Replit fundamentals — give your system more energy", zh: "Replit 的基础架构逻辑课程｜为系统增加能量" }, desc: { en: "UI tour · architecture · AI prompting · systematic build mindset", zh: "认识介面 · 架构逻辑 · AI 指令实操 · 系统化建站思维" }, result: { en: "Master the core build logic", zh: "掌握建站核心逻辑" } },
      { num: 6, icon: Globe, title: { en: "Launch your site for real — first contact with customers", zh: "正式落地你的网站｜与你的客人开始第一次接触" }, desc: { en: "Landing page · product page · course page · about page", zh: "Landing Page · 商品页 · 课程页 · 关于我页面完整建置" }, result: { en: "A fully live official website", zh: "完整上线的官方网站" } },
      { num: 7, icon: CreditCard, title: { en: "Wire up payments — start collecting money", zh: "金流串接，开始收钱" }, desc: { en: "Card / LINE Pay / Stripe · register → pay → become member", zh: "信用卡 / LINE Pay / Stripe · 注册→付款→成为会员完整流程" }, result: { en: "A revenue-ready website", zh: "可以收钱的网站" }, hot: true },
      { num: 8, icon: Users, title: { en: "Membership system + automated workflows", zh: "会员系统，自动化流程" }, desc: { en: "Tiered memberships · auto access · point-back · auto operations", zh: "会员等级设计 · 自动开通权限 · 点数回馈 · 自动化营运流程" }, result: { en: "Automated membership system", zh: "自动化会员系统" } },
    ],
  },
  {
    labelKey: "phase3Label", badgeKey: "phase3Badge", color: "from-emerald-500 to-teal-500", warningKey: "phase3Warning", milestoneKey: "phase3Milestone",
    lessons: [
      { num: 9, icon: Search, title: { en: "SEO traffic system — your free customer pipeline", zh: "SEO 流量系统｜免费客户入口" }, desc: { en: "Indexing · keyword strategy · AI bulk content · long-term free traffic", zh: "收录逻辑 · 关键字布局 · AI 文章批量生产 · 长期免费流量" }, result: { en: "A free customer pipeline", zh: "免费客户入口" } },
      { num: 10, icon: BarChart3, title: { en: "GTM tracking — customer behavior analytics", zh: "GTM 数据追踪｜客户行为分析" }, desc: { en: "Click/sign-up/purchase tracking · find conversion drop-offs · data-driven decisions", zh: "点击／注册／成交追踪 · 找出转换断点 · 数据化决策" }, result: { en: "Data-driven operations", zh: "数据化营运能力" } },
      { num: 11, icon: Megaphone, title: { en: "META ads in practice — precise paid traffic", zh: "META 广告实战｜精准流量获取" }, desc: { en: "Cold/warm/retargeting structures · AI-assisted ad copy", zh: "冷流量／热流量／再行销架构 · AI 辅助广告文案" }, result: { en: "Scalable paid traffic", zh: "可放大的付费流量" }, hot: true },
      { num: 12, icon: ShieldCheck, title: { en: "Conversion psychology — turn traffic into orders", zh: "成交心理学｜流量转换订单" }, desc: { en: "Sales-page tuning · trust mechanisms · sales scripts · order conversion", zh: "销售页优化 · 信任建立机制 · 成交话术 · 订单转换" }, result: { en: "Higher overall conversion", zh: "提升整体转换率" } },
    ],
  },
  {
    labelKey: "phase4Label", badgeKey: "phase4Badge", color: "from-orange-500 to-amber-500",
    lessons: [
      { num: 13, icon: MessageSquare, title: { en: "Auto-closing system — LINE + ManyChat", zh: "自动化成交系统｜LINE + ManyChat" }, desc: { en: "Official accounts · ManyChat basics · auto-reply + auto-close flows", zh: "LINE 官方帐号 · ManyChat 基础设定 · 自动回覆与成交流程" }, result: { en: "24-hour auto-closing", zh: "24 小时自动成交" } },
      { num: 14, icon: Bot, title: { en: "ManyChat AI advanced — your dedicated AI assistant", zh: "ManyChat AI 进阶｜打造你的专属 AI 助理" }, desc: { en: "Chat APIs · image-gen APIs · LLM with knowledge base", zh: "文字聊天 API · 生成图片 API · 大语言系统建立知识库" }, result: { en: "An AI that talks, draws and sells", zh: "会说话、会生图、会卖东西的 AI 助理" } },
      { num: 15, icon: Video, title: { en: "AI + CapCut — make your first video", zh: "用 AI + 剪映制作你的第一支影片" }, desc: { en: "Story → script → AI image → CapCut edit → captions/music → publish", zh: "故事 → 脚本 → AI 生图 → 剪映剪辑 → 字幕配乐 → 发布短影音" }, result: { en: "Your first traffic-driving short video", zh: "第一支可带流量的短影音" } },
      { num: 16, icon: Share2, title: { en: "Content compounding — one piece, ten platforms", zh: "内容复利系统｜一份内容十个平台" }, desc: { en: "AI bulk produce · multi-platform distribution · long-tail traffic", zh: "AI 批量产出 · 多平台分发 · 长效流量滚雪球" }, result: { en: "Effortless ongoing exposure", zh: "持续曝光不费力" } },
      { num: 17, icon: RefreshCw, title: { en: "AI revenue loop — your automated money machine", zh: "AI 创业闭环｜打造你的自动赚钱机器" }, desc: { en: "Traffic → close → repeat → scale · long-term operations & growth", zh: "流量 → 成交 → 回购 → 放大 · 长期营运与扩张策略" }, result: { en: "A complete business loop", zh: "完整商业闭环" }, hot: true },
    ],
  },
];

function Curriculum() {
  const { t, lang } = useLang();
  return (
    <section className="py-24 bg-muted/30 relative overflow-hidden border-y border-border/50">
      <div className="absolute top-0 left-0 w-[500px] h-[500px] bg-primary/10 rounded-full blur-[150px] pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-[400px] h-[400px] bg-accent/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-100px" }} className="text-center mb-16">
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">{t("curTitle1")}<span className="text-primary">{t("curTitleHl")}</span></h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">{t("curSubtitle")}</p>
          <div className="w-24 h-1.5 bg-gradient-to-r from-primary to-accent mx-auto rounded-full mt-8" />
        </motion.div>

        <div className="max-w-3xl mx-auto space-y-10">
          {phases.map((phase, pi) => (
            <motion.div key={pi} initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-50px" }} transition={{ duration: 0.5 }}>
              <div className="flex items-center gap-3 mb-4">
                <div className={`h-8 w-1.5 rounded-full bg-gradient-to-b ${phase.color}`} />
                <h3 className="text-lg font-bold text-foreground">{t(phase.labelKey)}</h3>
                <span className="text-xs text-muted-foreground bg-muted/60 px-2.5 py-0.5 rounded-full font-medium">{t(phase.badgeKey)}</span>
              </div>
              <div className="space-y-3">
                {phase.lessons.map((lesson) => {
                  const isHot = lesson.hot;
                  return (
                    <div key={lesson.num} className={`group flex items-center gap-4 px-5 py-4 rounded-xl border transition-all duration-300 hover:-translate-x-1 ${isHot ? "bg-gradient-to-r from-primary/5 to-accent/5 border-primary/40 hover:border-primary" : "bg-card border-border hover:border-primary/30"}`}>
                      <div className={`w-9 h-9 rounded-lg bg-gradient-to-br ${phase.color} flex items-center justify-center shrink-0`}>
                        <span className="text-xs font-black text-white">{String(lesson.num).padStart(2, "0")}</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-sm font-bold text-foreground">{lesson.title[lang]}</h4>
                          {isHot && <span className="text-xs">🔥</span>}
                          {lesson.num >= 13 && <span className="text-[10px] font-bold text-amber-600 bg-amber-500/10 border border-amber-500/30 px-1.5 py-0.5 rounded-full">{t("fullOnly")}</span>}
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">{lesson.desc[lang]}</p>
                      </div>
                      <div className="hidden sm:block shrink-0 text-right">
                        <span className="text-[11px] text-muted-foreground">🎯 {lesson.result[lang]}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
              {phase.warningKey && (
                <div className="mt-3 mx-2 flex items-center gap-2 px-4 py-2.5 rounded-lg bg-orange-500/5 border border-orange-500/20 text-orange-400 text-xs">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{t(phase.warningKey)}</span>
                </div>
              )}
              {phase.milestoneKey && (
                <div className="mt-3 mx-2 flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-500/5 border border-emerald-500/20 text-emerald-600 text-xs font-medium">
                  <span>🏁</span>
                  <span>{t(phase.milestoneKey)}</span>
                </div>
              )}
            </motion.div>
          ))}

          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="mt-12 rounded-2xl p-8 text-center bg-gradient-to-r from-primary/5 to-accent/5 border border-primary/20">
            <h3 className="text-xl font-bold text-foreground mb-2 bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">{t("curClosingTitle")}</h3>
            <p className="text-sm text-muted-foreground tracking-wider">{t("curClosingSub")}</p>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

// ===================== Exclusive resources =====================

const coreAdvantages = [
  { icon: Globe, title: { en: "Your members-only platform", zh: "专属会员平台" }, desc: { en: "Not just a course — a complete online platform. Lessons, AI tools, community: all in one place.", zh: "不只是课程，你会拥有一个完整的线上平台。课程内容、AI 工具、社群交流，全部整合在一个地方。" }, highlight: { en: "Your AI HQ", zh: "你的 AI 创业总部" }, color: "primary" as const },
  { icon: GraduationCap, title: { en: "You can be a teacher too", zh: "你也可以当老师" }, desc: { en: "After learning, you don't just earn with AI — you can also teach what you've learned. The platform supports it.", zh: "学完之后，你不只能用 AI 赚钱 —— 你还可以成为讲师，教别人你学到的东西。平台直接支援你开课。" }, highlight: { en: "Student → Instructor", zh: "从学员变讲师" }, color: "accent" as const },
  { icon: Users, title: { en: "Shared global traffic", zh: "共享全球流量" }, desc: { en: "Once you're on our platform, your courses and services are recommended to all members. No more starting from zero.", zh: "加入我们的平台后，你的课程和服务会被推荐给所有会员。不用自己从零开始找客户。" }, highlight: { en: "Built-in exposure", zh: "一上架就有曝光" }, color: "primary" as const },
];

const bonusItems = [
  { icon: Layout, title: { en: "Pro website template pack", zh: "所有专业网站模板包" }, desc: { en: "Polished templates for every industry — swap copy & images and go live", zh: "各行业精美模板，修改文字图片直接上线" }, video: { webm: "videos/template-pack.webm", mp4: "videos/template-pack.mp4" } },
  { icon: Settings, title: { en: "AI automation template guides", zh: "AI 自动化模板教学" }, desc: { en: "Step-by-step automation setup so the system earns for you", zh: "手把手教你设定自动化，让系统帮你赚钱" }, video: { webm: "videos/ai-automation.webm", mp4: "videos/ai-automation.mp4" } },
  { icon: Package, title: { en: "Underlying API toolkit", zh: "底层 API 商用套件" }, desc: { en: "Provided directly — save big on subscriptions", zh: "直接提供，省下大笔购买费用" }, video: { webm: "videos/api-suite.webm", mp4: "videos/api-suite.mp4" } },
  { icon: BookOpen, title: { en: "Complete course handbook", zh: "完整课程讲义" }, desc: { en: "Illustrated e-book — review anytime after class", zh: "图文并茂电子书，课后随时复习" }, video: { webm: "videos/course-notes.webm", mp4: "videos/course-notes.mp4" } },
  { icon: Headphones, title: { en: "ANDY's personal Q&A", zh: "ANDY 老师亲自解答" }, desc: { en: "1-on-1 mentor group — never get stuck", zh: "专属顾问群 1V1 服务，遇到问题不卡关" }, video: { webm: "videos/andy-support.webm", mp4: "videos/andy-support.mp4" } },
  { icon: RefreshCw, title: { en: "Continuous course updates", zh: "课程持续更新" }, desc: { en: "Ongoing additions like traffic-bot scripts so your content keeps getting found", zh: "补充网站引流机器人脚本教学，让我们的内容永远都被别人看得到" }, video: { webm: "videos/course-updates.webm", mp4: "videos/course-updates.mp4" } },
];

function ExclusiveResources() {
  const { t, lang } = useLang();
  return (
    <section className="py-24 bg-background relative overflow-hidden">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-accent/8 rounded-full blur-[150px] pointer-events-none" />
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-100px" }} className="text-center mb-16">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-accent/10 border border-accent/20 text-accent mb-6">
            <Crown className="w-4 h-4" />
            <span className="text-sm font-bold tracking-wide">{t("exBadge")}</span>
          </div>
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">{t("exTitle1")}<span className="text-primary">{t("exTitleHl")}</span></h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">{t("exSubtitle")}</p>
          <div className="w-24 h-1.5 bg-gradient-to-r from-accent to-primary mx-auto rounded-full mt-8" />
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto mb-16">
          {coreAdvantages.map((item, i) => (
            <motion.div key={i} initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-50px" }} transition={{ delay: i * 0.15, duration: 0.5 }} className={`relative rounded-2xl border-2 p-8 text-center transition-all duration-300 hover:-translate-y-2 ${item.color === "accent" ? "border-accent/30 hover:border-accent/60 bg-gradient-to-br from-accent/5 to-accent/10 hover:shadow-xl hover:shadow-accent/10" : "border-primary/30 hover:border-primary/60 bg-gradient-to-br from-primary/5 to-primary/10 hover:shadow-xl hover:shadow-primary/10"}`}>
              <div className={`w-16 h-16 rounded-2xl mx-auto mb-6 flex items-center justify-center ${item.color === "accent" ? "bg-accent/20" : "bg-primary/20"}`}>
                <item.icon className={`w-8 h-8 ${item.color === "accent" ? "text-accent" : "text-primary"}`} />
              </div>
              <div className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold mb-4 ${item.color === "accent" ? "bg-accent/10 text-accent" : "bg-primary/10 text-primary"}`}>{item.highlight[lang]}</div>
              <h3 className="text-xl font-bold text-foreground mb-3">{item.title[lang]}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{item.desc[lang]}</p>
            </motion.div>
          ))}
        </div>

        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-50px" }} className="max-w-5xl mx-auto">
          <h3 className="text-center text-xl font-bold text-foreground mb-8">{t("exBonusHeading1")}<span className="text-accent">{t("exBonusHeadingHl")}</span></h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {bonusItems.map((bonus, i) => (
              <motion.div key={i} initial={{ opacity: 0, scale: 0.95 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true, margin: "-30px" }} transition={{ delay: i * 0.06, duration: 0.4 }} className="group rounded-xl bg-card border border-border hover:border-accent/30 transition-all duration-300 overflow-hidden flex flex-col">
                <div className="relative w-full aspect-video bg-muted overflow-hidden">
                  <video autoPlay loop muted playsInline className="w-full h-full object-cover">
                    <source src={`${BASE}${bonus.video.webm}`} type="video/webm" />
                    <source src={`${BASE}${bonus.video.mp4}`} type="video/mp4" />
                  </video>
                </div>
                <div className="p-4 flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-accent/15 to-primary/15 flex items-center justify-center shrink-0">
                    <bonus.icon className="w-4 h-4 text-accent" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-foreground mb-1">{bonus.title[lang]}</h4>
                    <p className="text-xs text-muted-foreground leading-relaxed">{bonus.desc[lang]}</p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
}

// ===================== Instructor =====================

const proofPoints = [
  { icon: DollarSign, text: { en: "Built 10+ automated revenue systems with 8-figure cumulative income", zh: "亲手打造 10+ 套自动赚钱系统，累计 8 位数收入" }, highlight: true },
  { icon: Terminal, text: { en: "15-year serial entrepreneur, shareholder of 10+ companies", zh: "15 年连续创业者，持有 10+ 家企业股东身份" } },
  { icon: Users, text: { en: "Successfully integrated a thousand-member platform system", zh: "成功整合千名会员完整平台系统" } },
  { icon: Star, text: { en: "Mentored dozens of students from zero to revenue online", zh: "辅导数十位学员从零到上线赚钱" } },
  { icon: Rocket, text: { en: "Cross-industry: education, marketing, F&B, cleaning, e-commerce, startup advisory", zh: "横跨教育、行销、餐饮、清洁、电商、新创顾问等多元产业" } },
  { icon: Award, text: { en: "Every system in the portfolio is built personally with AI", zh: "前作品集的每一套系统，都是自己用 AI 做的" }, highlight: true },
];

function Instructor() {
  const { t, lang } = useLang();
  return (
    <section className="py-24 bg-muted/20 border-y border-border/50 overflow-hidden">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto bg-card rounded-3xl border border-border p-8 md:p-12 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-primary/10 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/3 pointer-events-none" />
          <div className="grid grid-cols-1 md:grid-cols-12 gap-12 items-center relative z-10">
            <motion.div initial={{ opacity: 0, scale: 0.9 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} className="md:col-span-5">
              <div className="relative flex items-end justify-center">
                <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[85%] h-[85%] rounded-full bg-gradient-to-br from-violet-500/20 via-purple-400/15 to-blue-500/10 blur-2xl" />
                <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[70%] h-[30%] rounded-full bg-violet-500/10 blur-xl" />
                <img src={`${BASE}images/instructor.jpg?v=2`} alt={lang === "zh" ? "ANDY 小安老师" : "ANDY"} className="relative z-10 w-full max-w-[340px] h-auto object-contain drop-shadow-2xl" />
              </div>
            </motion.div>

            <motion.div initial={{ opacity: 0, x: 30 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} className="md:col-span-7">
              <div className="inline-block px-3 py-1 rounded-full bg-accent/10 border border-accent/20 text-accent text-sm font-semibold mb-4">{t("insBadge")}</div>
              <h2 className="text-3xl md:text-5xl font-black text-foreground mb-1">{t("insName")}</h2>
              <div className="flex items-center gap-3 mb-4">
                <p className="text-lg text-muted-foreground">{t("insSubName")}</p>
                <a href="https://www.instagram.com/andy.talking" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-purple-500 to-pink-500 text-white text-sm font-medium hover:opacity-90 transition-opacity">
                  <Instagram className="w-4 h-4" />
                  <span>Instagram</span>
                </a>
              </div>

              <p className="text-muted-foreground text-sm leading-relaxed mb-5">{t("insBio")}</p>

              <div className="relative p-5 rounded-2xl bg-gradient-to-r from-primary/5 to-accent/5 border border-primary/20 mb-8">
                <p className="text-lg text-foreground font-bold leading-relaxed">「{t("insQuote")}」</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {proofPoints.map((point, i) => (
                  <div key={i} className={`flex items-start gap-3 p-3 rounded-xl transition-colors ${point.highlight ? "bg-primary/5 border border-primary/20" : "bg-muted/30"}`}>
                    <div className={`p-1.5 rounded-lg shrink-0 ${point.highlight ? "bg-primary/15" : "bg-muted"}`}>
                      <point.icon className={`w-4 h-4 ${point.highlight ? "text-primary" : "text-muted-foreground"}`} />
                    </div>
                    <span className={`text-sm leading-snug ${point.highlight ? "text-foreground font-medium" : "text-muted-foreground"}`}>{point.text[lang]}</span>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ===================== Portfolio =====================

const projects = [
  { icon: Users, title: { en: "Instructor placement & matching system", zh: "讲师派遣媒合系统" }, result: { en: "Helped 1,000+ instructors", zh: "帮助千位讲师受惠" }, color: "from-violet-500/20 to-purple-500/20", borderColor: "hover:border-violet-500/50", iconColor: "text-violet-400", tagColor: "bg-violet-500/10 text-violet-400 border-violet-500/20", image: "images/portfolio-1.png", url: "https://icta-pro.com" },
  { icon: Gamepad2, title: { en: "Pet-raising gamified app", zh: "宠物养成游戏化 APP" }, result: { en: "Thousands of integrated members", zh: "整合学员数千名" }, color: "from-pink-500/20 to-rose-500/20", borderColor: "hover:border-pink-500/50", iconColor: "text-pink-400", tagColor: "bg-pink-500/10 text-pink-400 border-pink-500/20", image: "images/portfolio-2.png", url: "https://coolmagi.com" },
  { icon: ShoppingBag, title: { en: "Knowledge-commerce integrated site", zh: "知识型电商整合官网" }, result: { en: "Thousands of integrated members", zh: "整合会员数千名" }, color: "from-blue-500/20 to-cyan-500/20", borderColor: "hover:border-blue-500/50", iconColor: "text-blue-400", tagColor: "bg-blue-500/10 text-blue-400 border-blue-500/20", image: "images/portfolio-3.jpg", url: "https://cmsedu-life.com" },
  { icon: MessageCircle, title: { en: "AI companion chat room", zh: "AI 夥伴朋友聊天室" }, result: { en: "AI chat application", zh: "AI 聊天应用系统" }, color: "from-emerald-500/20 to-teal-500/20", borderColor: "hover:border-emerald-500/50", iconColor: "text-emerald-400", tagColor: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20", image: "images/portfolio-4.png", urlLabelKey: "pfNotPublic" as const },
  { icon: Palette, title: { en: "AI creative design platform", zh: "AI 创作设计平台" }, result: { en: "Earns daily on autopilot", zh: "每天自动获利" }, color: "from-orange-500/20 to-amber-500/20", borderColor: "hover:border-orange-500/50", iconColor: "text-orange-400", tagColor: "bg-orange-500/10 text-orange-400 border-orange-500/20", image: "images/portfolio-5.jpg", url: "https://cmai-marker.com" },
  { icon: FileText, title: { en: "AI article auto-IP platform", zh: "AI 文章自动化 IP 经营平台" }, result: { en: "Automated IP operations", zh: "自动化经营 IP" }, color: "from-cyan-500/20 to-sky-500/20", borderColor: "hover:border-cyan-500/50", iconColor: "text-cyan-400", tagColor: "bg-cyan-500/10 text-cyan-400 border-cyan-500/20", image: "images/portfolio-6.png", urlLabelKey: "pfStudentPlatform" as const },
  { icon: Radio, title: { en: "Automated webinar platform", zh: "自动化网路直播研讨会平台" }, result: { en: "Auto instructor sales webinars", zh: "打造自动化讲师销售会" }, color: "from-fuchsia-500/20 to-purple-500/20", borderColor: "hover:border-fuchsia-500/50", iconColor: "text-fuchsia-400", tagColor: "bg-fuchsia-500/10 text-fuchsia-400 border-fuchsia-500/20", image: "images/portfolio-7.png", urlLabelKey: "pfStudentPlatform" as const },
  { icon: Building2, title: { en: "Talent agency showcase site", zh: "娱乐经纪公司展示官方网站" }, result: { en: "Doubled the company's revenue", zh: "为公司带来翻倍业绩" }, color: "from-indigo-500/20 to-blue-500/20", borderColor: "hover:border-indigo-500/50", iconColor: "text-indigo-400", tagColor: "bg-indigo-500/10 text-indigo-400 border-indigo-500/20", image: "images/portfolio-8.png", url: "https://sy-superyoung.com" },
  { icon: Compass, title: { en: "Automated astrology site", zh: "自动化命理网站" }, result: { en: "AI-powered fortune analysis", zh: "AI 智慧命理分析" }, color: "from-amber-500/20 to-yellow-500/20", borderColor: "hover:border-amber-500/50", iconColor: "text-amber-400", tagColor: "bg-amber-500/10 text-amber-400 border-amber-500/20", image: "images/portfolio-9.png" },
  { icon: Film, title: { en: "Parenting medical system", zh: "育儿型医疗系统" }, result: { en: "AI auto video production", zh: "AI 影片自动化制作" }, color: "from-rose-500/20 to-red-500/20", borderColor: "hover:border-rose-500/50", iconColor: "text-rose-400", tagColor: "bg-rose-500/10 text-rose-400 border-rose-500/20", image: "images/portfolio-10.png" },
] as const;

function Portfolio() {
  const { t, lang } = useLang();
  return (
    <section className="py-24 bg-muted/30 relative overflow-hidden border-y border-border/50">
      <div className="absolute top-0 left-0 w-[500px] h-[500px] bg-primary/10 rounded-full blur-[150px] pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-[400px] h-[400px] bg-accent/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-100px" }} className="text-center mb-16">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 text-primary mb-6">
            <ExternalLink className="w-4 h-4" />
            <span className="text-sm font-bold tracking-wide">{t("pfBadge")}</span>
          </div>
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">{t("pfTitle1")}<span className="text-primary">{t("pfTitleHl")}</span></h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">{t("pfSubtitle")}</p>
          <div className="w-24 h-1.5 bg-gradient-to-r from-primary to-accent mx-auto rounded-full mt-8" />
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5 max-w-6xl mx-auto">
          {projects.map((project, i) => (
            <motion.div key={i} initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-50px" }} transition={{ delay: i * 0.05, duration: 0.4 }} className={`group bg-card border border-border rounded-2xl overflow-hidden ${project.borderColor} hover:shadow-lg transition-all duration-300 hover:-translate-y-1`}>
              <div className={`relative w-full aspect-[16/10] bg-gradient-to-br ${project.color} flex items-center justify-center overflow-hidden`}>
                <img src={`${BASE}${project.image}`} alt={project.title[lang]} className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
              </div>
              <div className="p-4">
                <h3 className="text-sm font-bold text-foreground mb-2 leading-snug">{project.title[lang]}</h3>
                <div className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-medium ${project.tagColor}`}>{project.result[lang]}</div>
                {"url" in project && project.url ? (
                  <a href={project.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-[11px] text-primary hover:text-primary/80 transition-colors">
                    <ExternalLink className="w-3 h-3" />
                    <span>{new URL(project.url).hostname}</span>
                  </a>
                ) : "urlLabelKey" in project && project.urlLabelKey ? (
                  <div className="mt-2 inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Lock className="w-3 h-3" />
                    <span>{t(project.urlLabelKey)}</span>
                  </div>
                ) : null}
              </div>
            </motion.div>
          ))}
        </div>

        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mt-12">
          <div className="inline-flex items-center gap-3 px-6 py-3 rounded-2xl bg-card border border-border">
            <MoreHorizontal className="w-5 h-5 text-primary animate-pulse" />
            <span className="text-muted-foreground">{t("pfMore")}</span>
          </div>
          <p className="text-muted-foreground mt-4 text-sm">{t("pfClosing")}</p>
        </motion.div>
      </div>
    </section>
  );
}

// ===================== Testimonials =====================

const testimonials = [
  { name: { en: "Mr. Chen", zh: "陈先生" }, role: { en: "Admin company founder", zh: "行政公司创办人" }, image: "images/avatar-1.jpg", quote: { en: "I used to spend a fortune outsourcing websites — communication overhead was huge. With Nocoding AI's method I built a complete booking system in one weekend by myself!", zh: "以前花了好几十万请人做网站，沟通成本极高。现在用 Nocoding AI 的方法，我自己一个周末就搞定了完整的预约系统！" } },
  { name: { en: "Ms. Lin", zh: "林小姐" }, role: { en: "Freelancer", zh: "自由工作者" }, image: "images/avatar-2.jpg", quote: { en: "I have zero engineering background — with the help of an AI Agent I built a site so professional clients can't believe I made it myself.", zh: "完全没有工程背景的我，透过 AI Agent 的协助，居然能做出这么专业的网站，连客户都不敢相信这是我自己做的。" } },
  { name: { en: "Director Chang", zh: "张总监" }, role: { en: "Marketing agency", zh: "行销代理商" }, image: "images/avatar-3.jpg", quote: { en: "Our delivery speed jumped massively. We can launch client campaign sites much faster, costs are way down, and margins are way up.", zh: "开发效率真的提升太多了！现在我们可以帮客户更快速地上线活动网页，成本大幅降低，利润空间也变大了。" } },
  { name: { en: "Ms. Wang", zh: "王小姐" }, role: { en: "Company admin", zh: "公司行政人员" }, image: "images/avatar-4.jpg", quote: { en: "Internal processes used to fill my whole day. After learning AI automation, forms, notifications and reports all run themselves — one person doing the work of three.", zh: "以前光是处理公司内部流程就忙不完，学了 AI 自动化之后，表单、通知、报表全部自动跑，一个人抵三个人用。" } },
  { name: { en: "Mr. Liu", zh: "刘先生" }, role: { en: "Accountant", zh: "会计" }, image: "images/avatar-5.jpg", quote: { en: "Never thought an accountant could side-hustle with AI! I used the course's method to build an auto-reconciliation system for clients — now I get steady passive income every month.", zh: "没想到会计也能用 AI 做副业！我用课程教的方法，帮客户做了自动对帐系统，现在每月多了一笔稳定的被动收入。" } },
  { name: { en: "Mr. Hsu", zh: "许先生" }, role: { en: "Web freelancer", zh: "网页接案工作者" }, image: "images/avatar-6.jpg", quote: { en: "Projects used to take two months. With AI builds, I deliver in three days. My throughput multiplied — and so did my income.", zh: "以前一个案子做两个月，现在用 AI 建站，三天就能交件。接案效率翻了好几倍，收入也跟着大幅成长。" } },
  { name: { en: "Ms. Huang", zh: "黄小姐" }, role: { en: "Short-form video creator", zh: "短影音媒体创作者" }, image: "images/avatar-7.jpg", quote: { en: "I plugged the course's AI automation into my short-video traffic — fans flow straight to my shop. I'm literally earning while sleeping!", zh: "我把课程学到的 AI 自动化串到我的短影音流量里，粉丝进来就自动导流到我的商城，真的是睡觉也在赚钱！" } },
  { name: { en: "Mr. Wu", zh: "吴先生" }, role: { en: "Designer", zh: "设计师" }, image: "images/avatar-8.jpg", quote: { en: "I only knew design — zero coding. After the course I built my own portfolio site and online project intake. Clients say it looks super professional!", zh: "本来只会设计，完全不懂程式。上完课后我自己做了作品集网站还有线上接案系统，客户都说超专业！" } },
  { name: { en: "Ms. Tsai", zh: "蔡小姐" }, role: { en: "Talent agency owner", zh: "经纪公司负责人" }, image: "images/avatar-9.jpg", quote: { en: "Talent profiles, scheduling, online contracts — all handled by one person with AI. The headcount savings are dozens of times the course price.", zh: "艺人资料管理、档期排程、线上合约，全部用 AI 一个人搞定。省下的人事成本，比课程费用多了几十倍。" } },
];

function Testimonials() {
  const { t, lang } = useLang();
  return (
    <section className="py-24 bg-background relative">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-100px" }} className="text-center mb-16">
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">{t("tsTitle")}</h2>
          <div className="w-24 h-1.5 bg-primary mx-auto rounded-full" />
        </motion.div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl mx-auto">
          {testimonials.map((testi, i) => (
            <motion.div key={i} initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-50px" }} transition={{ delay: (i % 3) * 0.1 }} className="bg-card border border-border rounded-3xl p-8 relative hover:-translate-y-2 transition-transform duration-300">
              <Quote className="absolute top-6 right-6 w-10 h-10 text-primary/10" />
              <div className="flex items-center gap-4 mb-6">
                <img src={`${BASE}${testi.image}`} alt={testi.name[lang]} className="w-16 h-16 rounded-full border-2 border-primary/20 object-cover" />
                <div>
                  <h4 className="text-lg font-bold text-foreground">{testi.name[lang]}</h4>
                  <p className="text-sm text-muted-foreground">{testi.role[lang]}</p>
                </div>
              </div>
              <p className="text-muted-foreground leading-relaxed">"{testi.quote[lang]}"</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ===================== Guarantee =====================

function Guarantee() {
  const { t } = useLang();
  return (
    <section className="py-20 bg-muted/30 relative overflow-hidden border-y border-border/50">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-primary/10 rounded-full blur-[150px] pointer-events-none" />
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div initial={{ opacity: 0, scale: 0.95 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true, margin: "-50px" }} transition={{ duration: 0.6 }} className="max-w-3xl mx-auto text-center">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-br from-primary/20 to-accent/20 border-2 border-primary/30 mb-8">
            <ShieldCheck className="w-10 h-10 text-primary" />
          </div>
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">{t("grTitle1")}<span className="text-primary">{t("grTitleHl")}</span></h2>
          <div className="relative p-8 md:p-10 rounded-2xl bg-card border-2 border-primary/30 shadow-xl shadow-primary/5">
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 flex gap-1">
              {[...Array(5)].map((_, i) => (
                <Star key={i} className="w-5 h-5 text-yellow-500 fill-yellow-500" />
              ))}
            </div>
            <h3 className="text-2xl md:text-3xl font-black text-foreground mb-4">{t("grHeading1")}<span className="text-primary">{t("grHeadingHl")}</span></h3>
            <p className="text-lg text-muted-foreground leading-relaxed mb-6 max-w-xl mx-auto">
              {t("grBody1")}<span className="text-foreground font-bold">{t("grBodyBold")}</span>{t("grBody2")}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-8">
              {[
                { label: t("grStep1"), desc: t("grStep1Desc") },
                { label: t("grStep2"), desc: t("grStep2Desc") },
                { label: t("grStep3"), desc: t("grStep3Desc") },
              ].map((step, i) => (
                <div key={i} className="flex flex-col items-center gap-2 p-4 rounded-xl bg-muted/50">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center">
                    <span className="text-xs font-black text-white">{i + 1}</span>
                  </div>
                  <span className="text-sm font-bold text-foreground">{step.label}</span>
                  <span className="text-xs text-muted-foreground">{step.desc}</span>
                </div>
              ))}
            </div>
          </div>
          <p className="text-sm text-muted-foreground mt-6">{t("grFooter")}</p>
        </motion.div>
      </div>
    </section>
  );
}

// ===================== Pricing strip =====================

function PricingStrip() {
  const { t } = useLang();
  const starterFeatures = [t("starter1"), t("starter2"), t("starter3"), t("starter4"), t("starter5")];
  const fullFeatures = [t("full1"), t("full2"), t("full3"), t("full4"), t("full5"), t("full6"), t("full7")];
  return (
    <section className="py-24 bg-background relative">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-100px" }} className="text-center mb-12">
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-4">{t("pricingStripTitle1")}<span className="text-primary">{t("pricingStripTitleHl")}</span></h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">{t("pricingSubtitle")}</p>
        </motion.div>

        <div className="grid md:grid-cols-2 gap-6 max-w-4xl mx-auto">
          <div className="relative rounded-2xl border-2 border-border bg-card p-8 flex flex-col">
            <div className="mb-6">
              <h3 className="text-2xl font-black text-foreground mb-1">{t("starter")}</h3>
              <p className="text-sm text-muted-foreground">{t("starterTagline")}</p>
            </div>
            <div className="mb-6">
              <div className="flex items-baseline gap-1"><span className="text-5xl font-black text-foreground">$99</span></div>
              <p className="text-xs text-muted-foreground mt-1">{t("perOneTime")}</p>
            </div>
            <ul className="space-y-3 mb-8 flex-1">
              {starterFeatures.map((f, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-foreground">
                  <Check className="w-4 h-4 text-primary mt-0.5 shrink-0" /><span>{f}</span>
                </li>
              ))}
            </ul>
            <Link href="/global/checkout?plan=starter" className="w-full text-center font-bold py-3 rounded-xl border-2 border-primary text-primary hover:bg-primary hover:text-white transition-all">{t("starterCta")}</Link>
          </div>

          <div className="relative rounded-2xl border-2 border-primary bg-gradient-to-br from-primary/5 to-accent/5 shadow-2xl shadow-primary/20 p-8 flex flex-col">
            <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-gradient-to-r from-primary to-accent text-white px-4 py-1 rounded-full text-xs font-bold uppercase tracking-wider whitespace-nowrap">{t("bestValue")}</div>
            <div className="mb-6">
              <h3 className="text-2xl font-black text-foreground mb-1">{t("full")}</h3>
              <p className="text-sm text-muted-foreground">{t("fullTagline")}</p>
            </div>
            <div className="mb-6">
              <div className="flex items-baseline gap-1"><span className="text-5xl font-black text-foreground">$200</span></div>
              <p className="text-xs text-muted-foreground mt-1">{t("perOneTime")}</p>
            </div>
            <ul className="space-y-3 mb-8 flex-1">
              {fullFeatures.map((f, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-foreground">
                  <Check className="w-4 h-4 text-primary mt-0.5 shrink-0" /><span>{f}</span>
                </li>
              ))}
            </ul>
            <Link href="/global/checkout?plan=full" className="w-full text-center font-bold py-3 rounded-xl bg-gradient-to-r from-primary to-accent text-white hover:opacity-90 transition-all shadow-lg shadow-primary/30">{t("fullCta")}</Link>
          </div>
        </div>

        <p className="text-center text-xs text-muted-foreground mt-8 max-w-xl mx-auto">{t("paymentNote")}</p>
      </div>
    </section>
  );
}

// ===================== Footer =====================

function GlobalFooter() {
  const { t } = useLang();
  return (
    <footer className="bg-background py-12 border-t border-border">
      <div className="container mx-auto px-4">
        <div className="flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-2">
            <img src="/logo-nobg.png" alt="Nocoding AI University" className="w-8 h-8 object-contain" />
            <span className="text-xl font-black tracking-tight text-foreground">{t("footerBrandPrefix")}<span className="text-primary">AI</span>{t("footerBrandSuffix")}</span>
          </div>
          <div className="flex gap-6">
            <a href={`${BASE}terms`} className="text-muted-foreground hover:text-foreground transition-colors">{t("footerTerms")}</a>
            <a href={`${BASE}privacy`} className="text-muted-foreground hover:text-foreground transition-colors">{t("footerPrivacy")}</a>
            <a href="/student-portal/login" className="text-muted-foreground hover:text-foreground transition-colors">{t("footerStudentPortal")}</a>
          </div>
        </div>
        <div className="mt-8 pt-8 border-t border-border/50 text-center md:text-left flex flex-col md:flex-row justify-between text-sm text-muted-foreground">
          <p>© {new Date().getFullYear()} Nocoding AI University. {t("footerCopyright")}</p>
          <p className="mt-2 md:mt-0">{t("footerTagline")}</p>
        </div>
      </div>
    </footer>
  );
}

// ===================== Page =====================

export default function Global() {
  const { t, lang } = useLang();
  const [showBar, setShowBar] = useState(false);
  const pricingRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onScroll() {
      setShowBar(window.scrollY > 400);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (typeof window.fbq === "function") {
      window.fbq("track", "ViewContent", {
        content_name: "Nocoding AI Global Landing",
        content_category: "global_landing",
      });
    }
  }, []);

  function scrollToPricing() {
    pricingRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/30 selection:text-primary-foreground">
      {/* Top mini header for language toggle + student login */}
      <header className="absolute top-0 left-0 right-0 z-30">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-end gap-3">
          <LanguageToggle />
          <a href="/student-portal/login" className="text-sm text-muted-foreground hover:text-foreground transition-colors">{t("studentLogin")}</a>
        </div>
      </header>

      {/* Hero */}
      <section className="relative pt-20 pb-8 sm:pt-24 sm:pb-12 bg-gradient-to-b from-primary/5 via-background to-background">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-[1600px]">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="text-center mb-8">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-bold mb-4">
              <Play className="w-3.5 h-3.5" />
              {t("vslHeroBadge")}
            </div>
            <h1 className="text-3xl md:text-5xl font-black text-foreground mb-3 leading-tight">
              {t("vslHeroTitle1")}
              <span className="bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-transparent">{t("vslHeroTitleHl")}</span>
            </h1>
            <p className="text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto">{t("vslHeroSubtitle")}</p>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.2 }} className="rounded-2xl overflow-hidden shadow-2xl shadow-blue-500/30 border-4 border-blue-500 ring-4 ring-blue-500/20 bg-black mx-auto max-w-5xl">
            <div style={{ padding: "56.25% 0 0 0", position: "relative" }}>
              <iframe
                src="https://player.vimeo.com/video/1193560749?badge=0&autopause=0&player_id=0&app_id=58479&playsinline=1&dnt=1"
                allow="autoplay; fullscreen; picture-in-picture; encrypted-media; clipboard-write"
                allowFullScreen
                style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%" }}
                title="AI Entrepreneur seminar"
              />
            </div>
          </motion.div>

          <div className="flex justify-center mt-4">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-muted/60 border border-border text-xs text-muted-foreground">
              <Globe className="w-3.5 h-3.5 text-primary" />
              <span>
                {lang === "en"
                  ? "Seminar spoken in Traditional Chinese · Simplified Chinese & English subtitles available"
                  : "说明会以繁体中文进行，提供简体中文与英文字幕"}
              </span>
            </div>
          </div>

          <div className="text-center mt-6">
            <button
              type="button"
              onClick={scrollToPricing}
              className="group inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl font-black text-base sm:text-lg bg-gradient-to-r from-primary to-accent text-white shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 transition-all hover:-translate-y-0.5"
            >
              <ShoppingCart className="w-5 h-5" />
              {t("vslHeroCta")}
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </button>
            <p className="text-xs text-muted-foreground mt-3">{t("vslHeroNote")}</p>
          </div>
        </div>
      </section>

      <main>
        <CareerPainPoints />
        <MarketTruth />
        <CoursePreview />
        <Curriculum />
        <ExclusiveResources />
        <Instructor />
        <Portfolio />
        <Testimonials />
        <Guarantee />
      </main>

      <div ref={pricingRef} className="scroll-mt-4 border-t border-border bg-gradient-to-b from-muted/30 to-background">
        <PricingStrip />
      </div>

      <GlobalFooter />
      <FloatingBar show={showBar} onSelectPlan={scrollToPricing} />
    </div>
  );
}
