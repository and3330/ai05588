import { motion } from "framer-motion";
import { Check, ArrowRight, Crown, Zap, Gift } from "lucide-react";
import { EwebinarButton } from "./EwebinarButton";

const plans = [
  {
    name: "免費說明會 + 限定優惠",
    price: "NT$ 0",
    priceNote: "說明會免費",
    discountedPrice: "NT$ 5,980",
    originalPrice: "NT$ 15,800",
    discountLabel: "說明會限定價",
    icon: Zap,
    color: "from-blue-500 to-cyan-500",
    borderColor: "border-blue-500/30 hover:border-blue-500/60",
    popular: false,
    features: [
      "90 分鐘線上直播說明會",
      "AI 一人公司完整藍圖",
      "現場示範系統搭建",
      "說明會後獨享最低價 NT$5,980",
      "所有素材包全部贈送",
    ],
    cta: "先免費聽說明會",
    ctaStyle: "bg-card border-2 border-blue-500/50 text-foreground hover:bg-blue-500/10",
    isEwebinar: true,
  },
  {
    name: "直接購買完整課程",
    price: "NT$ 6,980",
    priceNote: "",
    originalPrice: "NT$ 15,800",
    icon: Crown,
    color: "from-primary to-accent",
    borderColor: "border-primary/40 hover:border-primary",
    popular: true,
    features: [
      "12 堂完整影音課程",
      "AI 自動賺錢系統全套建置",
      "所有素材包免費贈送",
      "專屬學員社群終身存取",
      "ANDY 老師親自技術支援",
      "課程持續更新",
      "1V1 專屬顧問服務",
    ],
    cta: "立即購買，馬上開始",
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
            先聽說明會拿最低價，或直接購買馬上開始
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
                  不想等，直接開始
                </div>
              )}

              <div className="flex items-center gap-3 mb-6">
                <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${plan.color} flex items-center justify-center`}>
                  <plan.icon className="w-5 h-5 text-white" />
                </div>
                <h3 className="text-xl font-bold text-foreground">{plan.name}</h3>
              </div>

              <div className="mb-2">
                <span className="text-sm text-muted-foreground line-through mr-2">{plan.originalPrice}</span>
              </div>
              <div className="mb-1">
                <span className="text-4xl font-black text-foreground">{plan.price}</span>
                {plan.priceNote && (
                  <span className="text-sm text-muted-foreground ml-2">{plan.priceNote}</span>
                )}
              </div>
              {"discountedPrice" in plan && plan.discountedPrice && (
                <div className="mb-6">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-green-500/10 text-green-600 text-sm font-bold">
                    <Gift className="w-3.5 h-3.5" />
                    {plan.discountLabel}：{plan.discountedPrice}
                  </span>
                </div>
              )}
              {!("discountedPrice" in plan && plan.discountedPrice) && <div className="mb-6" />}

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
