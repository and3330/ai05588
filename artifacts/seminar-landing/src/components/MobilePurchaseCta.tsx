import { motion } from "framer-motion";
import { ShoppingCart, ArrowDown, ArrowRight } from "lucide-react";
import { tracking } from "../lib/tracking";

interface MobilePurchaseCtaProps {
  source: string;
  heading?: string;
  /** When true, this is the final CTA at the bottom and links to the real checkout. */
  isFinal?: boolean;
  /** Bottom-card price props (only used when isFinal). */
  price?: number;
  originalPrice?: number;
  badge?: string;
  href?: string;
  /** Optional id, used so mid-page CTAs can anchor-scroll to the final one. */
  id?: string;
}

export const MOBILE_PURCHASE_BOTTOM_ID = "mobile-purchase-bottom";

export function MobilePurchaseCta({
  source,
  heading = "不想聽免費講座？那就直接購買吧",
  isFinal = false,
  price,
  originalPrice,
  badge,
  href,
  id,
}: MobilePurchaseCtaProps) {
  const targetHref = isFinal ? href ?? "#" : `#${MOBILE_PURCHASE_BOTTOM_ID}`;
  const ButtonIcon = isFinal ? ShoppingCart : ArrowDown;
  const buttonLabel = isFinal ? "直接查看方案購買" : "前往購買區";

  return (
    <motion.div
      id={id}
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-50px" }}
      transition={{ duration: 0.5 }}
      className="lg:hidden mx-3 sm:mx-6 my-6 rounded-2xl border-2 border-primary/40 bg-gradient-to-br from-primary/10 via-card to-accent/10 p-4 shadow-xl shadow-primary/10 scroll-mt-24"
    >
      <p className="text-center text-sm font-bold text-foreground mb-3">
        {heading}
      </p>

      {isFinal && price !== undefined && (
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
      )}

      <a
        href={targetHref}
        onClick={() => tracking.clickCheckout(source)}
        className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl font-black text-sm bg-gradient-to-r from-primary to-accent text-white shadow-lg shadow-primary/25"
      >
        <ButtonIcon className="w-4 h-4" />
        {buttonLabel}
        <ArrowRight className="w-4 h-4" />
      </a>
    </motion.div>
  );
}
