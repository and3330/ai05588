import { motion } from "framer-motion";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "./ui/accordion";
import {
  Briefcase, Palette, Building2, GraduationCap,
  UtensilsCrossed, Home, Sparkles, ShoppingBag,
  Megaphone, PenTool, AlertTriangle, Wrench, TrendingUp,
  Lightbulb, Bot, Banknote,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

interface CareerRow {
  icon: LucideIcon;
  career: string;
  pain: string;
  solution: string;
  money: string;
}

const careers: CareerRow[] = [
  {
    icon: Briefcase,
    career: "上班族",
    pain: "收入只有一條線，時間被綁住。",
    solution: "建立副業網站，下班後自動收錢。",
    money: "接案、販售數位產品。",
  },
  {
    icon: Palette,
    career: "自由業者",
    pain: "接案不穩定，停了就沒收入。",
    solution: "打造個人品牌官網，讓客戶主動找上門。",
    money: "官網收名單、自動成交。",
  },
  {
    icon: Building2,
    career: "老闆",
    pain: "什麼都要親自處理，離不開公司。",
    solution: "建立自動化系統，減少人力依賴。",
    money: "自動化客服、自動化行銷。",
  },
  {
    icon: GraduationCap,
    career: "講師／老師",
    pain: "只能靠時間，無法規模化。",
    solution: "建立線上課程平台，把知識變現。",
    money: "課程販售、會員訂閱。",
  },
  {
    icon: UtensilsCrossed,
    career: "餐廳老闆",
    pain: "沒有數位化，只靠口碑。",
    solution: "建立預約系統、外送頁面、會員回購機制。",
    money: "線上預約收費。",
  },
  {
    icon: Home,
    career: "房仲",
    pain: "客戶來源靠關係，不穩定。",
    solution: "建立個人官網＋買家需求表單，自動收詢問。",
    money: "官網帶進新詢問。",
  },
  {
    icon: Sparkles,
    career: "命理老師",
    pain: "沒有線上收費系統。",
    solution: "建立預約系統＋金流串接，客戶自動付款。",
    money: "線上預約直接收錢。",
  },
  {
    icon: ShoppingBag,
    career: "電商賣家",
    pain: "只靠平台，沒有自己的流量。",
    solution: "建立獨立官網＋SEO，不被平台抽成。",
    money: "官網直售，省下平台手續費。",
  },
  {
    icon: Megaphone,
    career: "行銷人員",
    pain: "技能都在幫別人賺錢，自己沒有收入系統。",
    solution: "打包自己的服務，開始接案或開課。",
    money: "顧問服務、代操廣告。",
  },
  {
    icon: PenTool,
    career: "創作者",
    pain: "有流量，但不知道怎麼變現。",
    solution: "建立會員系統＋數位產品，讓流量變收入。",
    money: "會員訂閱、數位產品。",
  },
];

const blocks = [
  {
    key: "pain" as const,
    label: "最大痛點",
    icon: AlertTriangle,
    accent: "text-rose-400",
    box: "border-rose-500/20 bg-rose-500/[0.04]",
  },
  {
    key: "solution" as const,
    label: "這套課程幫你做什麼",
    icon: Wrench,
    accent: "text-sky-400",
    box: "border-sky-500/20 bg-sky-500/[0.04]",
  },
  {
    key: "money" as const,
    label: "最快賺錢方式",
    icon: TrendingUp,
    accent: "text-emerald-400",
    box: "border-emerald-500/20 bg-emerald-500/[0.04]",
  },
];

export function CareerPainPointsSection() {
  return (
    <section className="py-24 relative overflow-hidden border-y border-sky-500/15 bg-slate-950 text-slate-100">
      {/* tech grid + glows */}
      <div
        className="absolute inset-0 opacity-[0.18] pointer-events-none"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(56,189,248,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(16,185,129,0.10) 1px, transparent 1px)",
          backgroundSize: "44px 44px",
        }}
      />
      <div className="absolute top-0 right-0 w-[520px] h-[520px] bg-sky-500/15 rounded-full blur-[150px] pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[460px] h-[460px] bg-emerald-500/15 rounded-full blur-[140px] pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          className="text-center mb-12 sm:mb-14"
        >
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-sky-500/15 to-emerald-500/15 border border-sky-400/30 text-sky-300 text-[11px] sm:text-xs font-bold mb-4">
            <Bot className="w-3.5 h-3.5" />
            各行各業適用
          </div>
          <h2 className="text-3xl md:text-5xl font-black mb-4 leading-tight">
            各行各業都能用
            <br className="sm:hidden" />
            <span className="bg-gradient-to-r from-sky-400 via-cyan-300 to-emerald-400 bg-clip-text text-transparent">
              {" "}這套 AI 系統創業！
            </span>
          </h2>
          <p className="text-base sm:text-lg text-slate-300 max-w-2xl mx-auto leading-relaxed">
            一套系統，幫你建立自動化賺錢機器，從此收入不再靠時間換錢！
          </p>
          <div className="w-24 h-1.5 bg-gradient-to-r from-sky-400 to-emerald-400 mx-auto rounded-full mt-7" />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-50px" }}
          transition={{ duration: 0.6 }}
          className="max-w-3xl mx-auto"
        >
          <Accordion
            type="single"
            collapsible
            defaultValue="career-0"
            className="space-y-3"
          >
            {careers.map((c, i) => (
              <AccordionItem
                key={c.career}
                value={`career-${i}`}
                className="border-b-0 rounded-2xl border border-sky-500/15 bg-white/[0.03] backdrop-blur-sm overflow-hidden transition-colors hover:border-sky-400/40 data-[state=open]:border-sky-400/50 data-[state=open]:bg-white/[0.05]"
              >
                <AccordionTrigger className="px-4 sm:px-5 py-4 hover:no-underline group">
                  <span className="flex items-center gap-3 min-w-0">
                    <span className="shrink-0 w-10 h-10 rounded-xl bg-gradient-to-br from-sky-500 to-emerald-500 flex items-center justify-center shadow-lg shadow-sky-500/20">
                      <c.icon className="w-5 h-5 text-white" />
                    </span>
                    <span className="text-base sm:text-lg font-bold text-slate-100 group-hover:text-sky-300 transition-colors">
                      {c.career}
                    </span>
                  </span>
                </AccordionTrigger>
                <AccordionContent className="px-4 sm:px-5 pb-5 pt-0">
                  <div className="space-y-2.5 border-t border-white/10 pt-4">
                    {blocks.map((b) => (
                      <div
                        key={b.key}
                        className={`rounded-xl border p-3 sm:p-3.5 ${b.box}`}
                      >
                        <div className="flex items-center gap-1.5 mb-1">
                          <b.icon className={`w-4 h-4 ${b.accent}`} />
                          <span className={`text-xs font-black tracking-wide ${b.accent}`}>
                            {b.label}
                          </span>
                        </div>
                        <p className="text-sm sm:text-[15px] text-slate-200 leading-relaxed pl-[1.4rem]">
                          {c[b.key]}
                        </p>
                      </div>
                    ))}
                  </div>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </motion.div>

        {/* bottom 3-line punchline */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-50px" }}
          transition={{ duration: 0.6 }}
          className="max-w-3xl mx-auto mt-10 grid gap-3 sm:grid-cols-3"
        >
          {[
            { icon: Lightbulb, text: "你負責發想與決定", color: "text-amber-300", ring: "border-amber-400/30" },
            { icon: Bot, text: "AI 幫你打造網站、系統、自動化流程", color: "text-sky-300", ring: "border-sky-400/30" },
            { icon: Banknote, text: "系統幫你 24H 自動賺錢！", color: "text-emerald-300", ring: "border-emerald-400/30" },
          ].map((row) => (
            <div
              key={row.text}
              className={`rounded-2xl border ${row.ring} bg-white/[0.03] p-4 text-center`}
            >
              <row.icon className={`w-6 h-6 mx-auto mb-2 ${row.color}`} />
              <p className="text-sm font-bold text-slate-100 leading-snug">{row.text}</p>
            </div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
