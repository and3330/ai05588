import { motion } from "framer-motion";
import { ShoppingCart, ArrowRight } from "lucide-react";
import { tracking } from "../lib/tracking";

interface MobilePurchaseCtaProps {
  source: string;
  heading?: string;
  price: number;
  originalPrice?: number;
  badge?: string;
  href: string;
}

export function MobilePurchaseCta({
  source,
  heading = "不想等說明會？",
  price,
  originalPrice,
  badge,
  href,
}: MobilePurchaseCtaProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-50px" }}
      transition={{ duration: 0.5 }}
      className="lg:hidden mx-3 sm:mx-6 my-6 rounded-2xl border-2 border-primary/40 bg-gradient-to-br from-primary/10 via-card to-accent/10 p-4 shadow-xl shadow-primary/10"
    >
      <p className="text-center text-sm font-bold text-muted-foreground mb-3">
        {heading}
      </p>
      <div className="flex items-end justify-between gap-3 mb-3">
        <div>
          <p className="text-[10px] font-bold text-muted-foreground">主課程優惠價</p>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span className="text-2xl font-black text-primary leading-none">
              NT$ {price.toLocaleString()}
            </span>
            {originalPrice && (
              <span className="text-xs line-through text-muted-foreground">
                {originalPrice.toLocaleString()}
              </span>
            )}
          </div>
        </div>
        {badge && (
          <span className="px-2 py-1 rounded-md bg-red-500/15 text-red-500 text-[11px] font-black whitespace-nowrap">
            {badge}
          </span>
        )}
      </div>
      <a
        href={href}
        onClick={() => tracking.clickCheckout(source)}
        className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl font-black text-sm bg-gradient-to-r from-primary to-accent text-white shadow-lg shadow-primary/25"
      >
        <ShoppingCart className="w-4 h-4" />
        直接查看方案購買
        <ArrowRight className="w-4 h-4" />
      </a>
    </motion.div>
  );
}
