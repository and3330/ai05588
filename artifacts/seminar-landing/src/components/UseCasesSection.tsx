import { motion } from "framer-motion";
import { Globe, Mail, Calculator, Bot, BarChart3, ShoppingCart, Users, RefreshCw } from "lucide-react";

const useCases = [
  {
    icon: Globe,
    title: "品牌形象網站",
    desc: "高質感 Landing Page，含預約按鈕與作品集，讓客戶一眼就信任你。",
    audience: "創業者、自由工作者",
  },
  {
    icon: Users,
    title: "客戶名單自動收集",
    desc: "訪客填單自動建檔，同時發送確認信，省下大量人工回覆時間。",
    audience: "業務、行銷、團購主",
  },
  {
    icon: Mail,
    title: "自動 Email 行銷系統",
    desc: "客戶完成動作後自動觸發 Email，確認訂單、發送通知一次搞定。",
    audience: "電商賣家、課程講師",
  },
  {
    icon: Calculator,
    title: "互動報價計算機",
    desc: "訪客即時試算價格，你在後台一目瞭然所有詢問紀錄。",
    audience: "接案者、保險業務、顧問",
  },
  {
    icon: Bot,
    title: "AI 智能客服系統",
    desc: "24 小時不打烊的 AI 客服，自動回覆、自動成交、自動收款。",
    audience: "電商賣家、服務業者",
  },
  {
    icon: BarChart3,
    title: "數據分析儀表板",
    desc: "即時追蹤流量、轉換率、用戶行為，用數據驅動每一個決策。",
    audience: "行銷人員、產品經理",
  },
  {
    icon: ShoppingCart,
    title: "完整銷售 CRM 系統",
    desc: "客戶資料、互動紀錄、付款狀態一目瞭然，管理銷售流程超輕鬆。",
    audience: "業務團隊、課程講師",
  },
  {
    icon: RefreshCw,
    title: "全自動再行銷跟進",
    desc: "潛在客戶自動跟進，定時發送提醒，不錯過任何成交機會。",
    audience: "業務、電商賣家",
  },
];

export function UseCasesSection() {
  return (
    <section className="py-24 bg-muted/30 relative overflow-hidden border-y border-border/50">
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-accent/10 rounded-full blur-[150px] pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-primary/8 rounded-full blur-[120px] pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          className="text-center mb-16"
        >
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">
            學完之後，你能<span className="text-primary">做到什麼？</span>
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            不是玩具專案，是真正能用在工作上、幫你賺錢的商業系統
          </p>
          <div className="w-24 h-1.5 bg-gradient-to-r from-primary to-accent mx-auto rounded-full mt-8" />
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 max-w-6xl mx-auto">
          {useCases.map((item, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-50px" }}
              transition={{ delay: i * 0.06, duration: 0.5 }}
              className="group relative p-6 rounded-2xl bg-card border border-border hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5 transition-all duration-300"
            >
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary/15 to-accent/15 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300">
                <item.icon className="w-6 h-6 text-primary" />
              </div>
              <h3 className="text-lg font-bold text-foreground mb-2">{item.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed mb-4">{item.desc}</p>
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-medium">
                {item.audience}
              </span>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
