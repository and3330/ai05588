import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { ArrowRight } from "lucide-react";

const EWEBINAR_URL = "https://ictaorg.ewebinar.com/webinar/23759";

const HIDDEN_PATHS = ["/checkout"];

export function EwebinarFixedBar() {
  const [location] = useLocation();
  const hidden = HIDDEN_PATHS.some((p) => location === p || location.startsWith(p + "/"));

  if (hidden) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 bg-[#cf3939] shadow-lg safe-area-bottom">
      <div className="container mx-auto px-4 py-3 flex items-center justify-center">
        <a
          href={EWEBINAR_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 text-white font-bold text-base sm:text-lg hover:opacity-90 transition-opacity active:scale-95 py-1 px-4"
          style={{ WebkitTapHighlightColor: "transparent", touchAction: "manipulation" }}
        >
          立即免費報名說明會
          <ArrowRight className="w-5 h-5" />
        </a>
      </div>
    </div>
  );
}
