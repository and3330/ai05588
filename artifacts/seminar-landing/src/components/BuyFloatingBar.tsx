import { useEffect, useState } from "react";
import { ShoppingCart, ArrowRight } from "lucide-react";
import { tracking } from "../lib/tracking";
import { useSeminarPricing } from "./CountdownTimer";

export function BuyFloatingBar() {
  const [show, setShow] = useState(false);
  const { priceLabel } = useSeminarPricing();

  useEffect(() => {
    function onScroll() {
      setShow(window.scrollY > 600);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div
      className={`fixed bottom-0 left-0 right-0 z-40 transition-transform duration-300 ${show ? "translate-y-0 pointer-events-auto" : "translate-y-full pointer-events-none"}`}
      role="region"
      aria-label="購買課程"
      aria-hidden={!show}
      inert={!show ? true : undefined}
    >
      <div className="bg-background/95 backdrop-blur-md border-t border-border shadow-2xl shadow-primary/10">
        <div className="container mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="hidden sm:block min-w-0">
            <div className="text-xs text-muted-foreground">第二波早鳥價</div>
            <div className="flex items-baseline gap-2">
              <span className="text-xs text-muted-foreground line-through">NT$ 29,600</span>
              <span className="text-xl font-black text-foreground">{priceLabel}</span>
            </div>
          </div>
          <a
            href="/checkout"
            onClick={() => tracking.clickCheckout("buy_floating_bar")}
            className="group flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-black text-base bg-gradient-to-r from-primary to-accent text-white shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 transition-all"
          >
            <ShoppingCart className="w-5 h-5" />
            <span className="sm:hidden">立即購買 {priceLabel}</span>
            <span className="hidden sm:inline">立即購買，馬上開始</span>
            <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
          </a>
        </div>
      </div>
    </div>
  );
}
