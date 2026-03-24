import { motion } from "framer-motion";
import { Check, ArrowRight, Crown, Zap } from "lucide-react";
import { EwebinarButton } from "./EwebinarButton";

const plans = [
  {
    name: "免費說明會",
    price: "NT$ 0",
    priceNote: "完全免費",
    icon: Zap,
    color: "from-blue-500 to-cyan-500",
    borderColor: "border-blue-500/30 hover:border-blue-500/60",
    popular: false,
    features: [
      "90 分鐘線上直播",
      "AI 一人公司完整藍圖",
      "現場示範系統搭建",
      "真實變現案例拆解",
      "限時優惠資格",
    ],
    cta: "立即報名免費說明會",
    ctaStyle: "bg-card border-2 border-blue-500/50 text-foreground hover:bg-blue-500/10",
    isEwebinar: true,
  },
  {
    name: "完整課程方案",
    price: "NT$ 15,800",
    priceNote: "早鳥優惠中",
    icon: Crown,
    color: "from-primary to-accent",
    borderColor: "border-primary/40 hover:border-primary",
    popular: true,
    features: [
      "12 堂完整影音課程",
      "AI 自動賺錢系統全套建置",
      "6 大素材包（價值超過課程）",
      "專屬學員社群終身存取",
      "ANDY 老師親自技術支援",
      "課程持續更新",
      "1V1 專屬顧問服務",
    ],
    cta: "立即加入完整課程",
    ctaStyle: "bg-gradient-to-r from-primary to-accent text-white shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40",
    href: "/student-portal/dashboard",
  },
];

export function PricingSection() {
  return (
    <section id="pricing" className="py-24 bg-background relative overflow-hidden">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[800px] bg-primary/8 rounded-full blur-[150px] pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          className="text-center mb-16"
        >
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">
            選擇你的<span className="text-primary">起步方式</span>
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            不確定？先免費參加說明會，看懂系統再做決定
          </p>
          <div className="w-24 h-1.5 bg-gradient-to-r from-primary to-accent mx-auto rounded-full mt-8" />
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
          {plans.map((plan, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-50px" }}
              transition={{ delay: i * 0.15, duration: 0.5 }}
              className={`relative rounded-2xl border-2 ${plan.borderColor} bg-card p-8 transition-all duration-300 hover:shadow-xl ${plan.popular ? "ring-2 ring-primary/20" : ""}`}
            >
              {plan.popular && (
                <div className="absolute -top-4 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full bg-gradient-to-r from-primary to-accent text-white text-sm font-bold shadow-lg">
                  最受歡迎
                </div>
              )}

              <div className="flex items-center gap-3 mb-6">
                <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${plan.color} flex items-center justify-center`}>
                  <plan.icon className="w-5 h-5 text-white" />
                </div>
                <h3 className="text-xl font-bold text-foreground">{plan.name}</h3>
              </div>

              <div className="mb-6">
                <span className="text-4xl font-black text-foreground">{plan.price}</span>
                <span className="text-sm text-muted-foreground ml-2">{plan.priceNote}</span>
              </div>

              <ul className="space-y-3 mb-8">
                {plan.features.map((feature, fi) => (
                  <li key={fi} className="flex items-start gap-3">
                    <div className={`w-5 h-5 rounded-full bg-gradient-to-br ${plan.color} flex items-center justify-center shrink-0 mt-0.5`}>
                      <Check className="w-3 h-3 text-white" />
                    </div>
                    <span className="text-sm text-foreground">{feature}</span>
                  </li>
                ))}
              </ul>

              {plan.isEwebinar ? (
                <EwebinarButton className="w-full">
                  <span className={`group w-full inline-flex items-center justify-center gap-2 px-6 py-4 rounded-xl font-bold transition-all duration-300 hover:-translate-y-1 cursor-pointer ${plan.ctaStyle}`}>
                    {plan.cta}
                    <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                  </span>
                </EwebinarButton>
              ) : (
                <a
                  href={plan.href}
                  className={`group w-full inline-flex items-center justify-center gap-2 px-6 py-4 rounded-xl font-bold transition-all duration-300 hover:-translate-y-1 ${plan.ctaStyle}`}
                >
                  {plan.cta}
                  <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </a>
              )}
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
