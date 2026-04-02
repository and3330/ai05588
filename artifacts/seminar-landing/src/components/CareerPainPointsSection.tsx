import { motion } from "framer-motion";
import {
  Briefcase, Palette, Building2, GraduationCap,
  UtensilsCrossed, Home, Sparkles, ShoppingBag,
  Megaphone, PenTool,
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
    pain: "收入只有一條線，時間被綁住",
    solution: "建立副業網站，下班後自動收錢",
    money: "接案、賣數位產品",
  },
  {
    icon: Palette,
    career: "自由業者",
    pain: "接案不穩定，停了就沒收入",
    solution: "打造個人品牌官網，客戶主動找上門",
    money: "官網收名單、自動成交",
  },
  {
    icon: Building2,
    career: "老闆",
    pain: "什麼都要親自處理，離不開公司",
    solution: "建立自動化系統，減少人力依賴",
    money: "自動化客服、自動化行銷",
  },
  {
    icon: GraduationCap,
    career: "講師老師",
    pain: "只能賣時間，無法規模化",
    solution: "建立線上課程平台，知識變現",
    money: "課程販售、會員訂閱",
  },
  {
    icon: UtensilsCrossed,
    career: "餐廳老闆",
    pain: "沒有數位化，只靠口碑",
    solution: "建立預約系統、外送頁面、會員回購",
    money: "線上預約收費",
  },
  {
    icon: Home,
    career: "房仲",
    pain: "客戶來源靠關係，不穩定",
    solution: "個人官網＋買家需求表單，自動收詢問",
    money: "官網帶進新詢問",
  },
  {
    icon: Sparkles,
    career: "命理老師",
    pain: "沒有線上收費系統",
    solution: "預約系統＋金流串接，客戶自助付款",
    money: "線上預約直接收錢",
  },
  {
    icon: ShoppingBag,
    career: "電商賣家",
    pain: "只靠平台，沒有自己的流量",
    solution: "獨立官網＋SEO，不被平台抽成",
    money: "官網直售省手續費",
  },
  {
    icon: Megaphone,
    career: "行銷人員",
    pain: "技能在幫別人賺錢，自己沒收入",
    solution: "打包自己的服務，開始接案或開課",
    money: "顧問服務、代操廣告",
  },
  {
    icon: PenTool,
    career: "創作者",
    pain: "有流量但不知道怎麼變現",
    solution: "建立會員系統＋數位產品，流量變收入",
    money: "會員訂閱、數位產品",
  },
];

export function CareerPainPointsSection() {
  return (
    <section className="py-24 bg-muted/30 relative overflow-hidden border-y border-border/50">
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-accent/8 rounded-full blur-[150px] pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-primary/8 rounded-full blur-[120px] pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          className="text-center mb-16"
        >
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">
            不同身份，<span className="text-primary">同一個解法</span>
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            不管你現在的職業是什麼，這套課程都能幫你找到最快的賺錢路徑。
          </p>
          <div className="w-24 h-1.5 bg-gradient-to-r from-primary to-accent mx-auto rounded-full mt-8" />
        </motion.div>

        <div className="hidden md:block max-w-5xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-50px" }}
            className="rounded-2xl border border-border overflow-hidden bg-card"
          >
            <div className="grid grid-cols-[140px_1fr_1fr_160px] bg-gradient-to-r from-primary/10 to-accent/10 border-b border-border">
              <div className="px-4 py-3 text-sm font-bold text-foreground">職業</div>
              <div className="px-4 py-3 text-sm font-bold text-foreground">最大痛點</div>
              <div className="px-4 py-3 text-sm font-bold text-foreground">這套課程幫你做什麼</div>
              <div className="px-4 py-3 text-sm font-bold text-foreground">最快賺錢方式</div>
            </div>
            {careers.map((row, i) => {
              const Icon = row.icon;
              return (
                <div
                  key={i}
                  className={`grid grid-cols-[140px_1fr_1fr_160px] border-b border-border/50 last:border-b-0 hover:bg-primary/5 transition-colors ${i % 2 === 0 ? "bg-card" : "bg-muted/20"}`}
                >
                  <div className="px-4 py-3.5 flex items-center gap-2">
                    <Icon className="w-4 h-4 text-primary shrink-0" />
                    <span className="text-sm font-semibold text-foreground">{row.career}</span>
                  </div>
                  <div className="px-4 py-3.5 text-sm text-red-500/80">{row.pain}</div>
                  <div className="px-4 py-3.5 text-sm text-muted-foreground">{row.solution}</div>
                  <div className="px-4 py-3.5">
                    <span className="text-xs font-medium text-primary bg-primary/10 px-2 py-1 rounded-full">
                      {row.money}
                    </span>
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
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-30px" }}
                transition={{ delay: i * 0.05 }}
                className="bg-card border border-border rounded-xl p-5 hover:border-primary/30 transition-all"
              >
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                    <Icon className="w-4 h-4 text-primary" />
                  </div>
                  <h4 className="text-base font-bold text-foreground">{row.career}</h4>
                </div>
                <div className="space-y-2 text-sm">
                  <div>
                    <span className="text-muted-foreground">痛點：</span>
                    <span className="text-red-500/80">{row.pain}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">課程幫你：</span>
                    <span className="text-foreground">{row.solution}</span>
                  </div>
                  <div className="pt-1">
                    <span className="text-xs font-medium text-primary bg-primary/10 px-2 py-1 rounded-full">
                      💰 {row.money}
                    </span>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
