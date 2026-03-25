import { motion } from "framer-motion";
import { Check, X } from "lucide-react";

const otherCourse = {
  price: "NT$17,000",
  items: [
    { label: "學會建網站", included: true },
    { label: "學會賺錢", included: false },
    { label: "學會帶流量", included: false },
    { label: "學會自動成交", included: false },
  ],
};

const thisCourse = {
  price: "NT$6,980",
  items: [
    { label: "學會建網站", included: true },
    { label: "學會賺錢", included: true },
    { label: "學會帶流量", included: true },
    { label: "學會自動成交", included: true },
    { label: "學會打造一人公司", included: true },
  ],
};

export function ComparisonSection() {
  return (
    <section className="py-20 relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-background via-muted/20 to-background pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          className="text-center mb-14"
        >
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-4">
            同樣學 AI，<span className="text-primary">差距在哪？</span>
          </h2>
          <div className="w-20 h-1.5 bg-gradient-to-r from-primary to-accent mx-auto rounded-full mt-6" />
        </motion.div>

        <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8 items-start">
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: "-50px" }}
            transition={{ duration: 0.5 }}
            className="rounded-2xl border border-border bg-card p-6 sm:p-8 relative"
          >
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-muted-foreground/30 to-muted-foreground/10 rounded-t-2xl" />
            <div className="text-center mb-6">
              <p className="text-sm text-muted-foreground font-medium mb-2">別人的課</p>
              <p className="text-3xl sm:text-4xl font-black text-muted-foreground">{otherCourse.price}</p>
            </div>

            <div className="space-y-3">
              {otherCourse.items.map((item) => (
                <div key={item.label} className="flex items-center gap-3 py-2">
                  {item.included ? (
                    <div className="w-6 h-6 rounded-full bg-emerald-500/15 flex items-center justify-center shrink-0">
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                    </div>
                  ) : (
                    <div className="w-6 h-6 rounded-full bg-red-500/15 flex items-center justify-center shrink-0">
                      <X className="w-3.5 h-3.5 text-red-400" />
                    </div>
                  )}
                  <span className={`text-sm ${item.included ? "text-foreground" : "text-muted-foreground line-through"}`}>
                    {item.label}
                  </span>
                </div>
              ))}
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: "-50px" }}
            transition={{ duration: 0.5, delay: 0.15 }}
            className="rounded-2xl border-2 border-primary/50 bg-gradient-to-b from-primary/5 to-accent/5 p-6 sm:p-8 relative shadow-lg shadow-primary/10"
          >
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-primary to-accent rounded-t-2xl" />
            <div className="absolute -top-3 left-1/2 -translate-x-1/2">
              <span className="bg-gradient-to-r from-primary to-accent text-white text-xs font-bold px-4 py-1 rounded-full shadow-md">
                超值推薦
              </span>
            </div>

            <div className="text-center mb-6 mt-1">
              <p className="text-sm text-primary font-bold mb-2">這堂課</p>
              <p className="text-3xl sm:text-4xl font-black text-foreground">{thisCourse.price}</p>
              <p className="text-xs text-muted-foreground mt-1">不到別人的一半價格</p>
            </div>

            <div className="space-y-3">
              {thisCourse.items.map((item, i) => (
                <motion.div
                  key={item.label}
                  initial={{ opacity: 0, x: 10 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.3 + i * 0.08 }}
                  className="flex items-center gap-3 py-2"
                >
                  <div className="w-6 h-6 rounded-full bg-emerald-500/20 flex items-center justify-center shrink-0">
                    <Check className="w-3.5 h-3.5 text-emerald-500" strokeWidth={3} />
                  </div>
                  <span className="text-sm font-medium text-foreground">{item.label}</span>
                </motion.div>
              ))}
            </div>
          </motion.div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 15 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.5 }}
          className="text-center mt-12"
        >
          <p className="text-2xl sm:text-3xl font-black text-foreground">
            你決定。
          </p>
        </motion.div>
      </div>
    </section>
  );
}
