import React from "react";
import { easyTextPx, type TextSize } from "@/lib/easy-mode";

/** How large the phone really draws a character of the given class, in CSS px. */
function drawnPx(className: string): number {
  const probe = document.createElement("span");
  probe.className = className;
  probe.setAttribute("aria-hidden", "true");
  // Chinese characters are exactly one font size wide.
  probe.textContent = "國".repeat(20);
  document.body.appendChild(probe);
  const px = probe.getBoundingClientRect().width / 20;
  probe.remove();
  return px;
}

/**
 * Puts the 簡易版 text size on the page while the calling component is shown. Some browsers (the ones inside
 * LINE and other Android apps) enlarge the letters by the phone's own text setting on top of ours, and CSS can
 * neither see nor stop that. So the letters are measured, and the root size is set to land on the wanted size.
 */
export function useEasyText(size: TextSize) {
  React.useLayoutEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      root.style.fontSize = "16px";
      const wanted = easyTextPx(drawnPx("easy-probe-phone"), root.clientWidth, size);
      const drawn = drawnPx("easy-probe-rem");
      root.style.fontSize = `${drawn > 0 ? (16 * wanted) / drawn : wanted}px`;
    };
    root.dataset.easy = size;
    apply();
    // Only a new width matters: the on-screen keyboard changes the height alone.
    let width = root.clientWidth;
    const onResize = () => { if (root.clientWidth !== width) { width = root.clientWidth; apply(); } };
    // The student may have changed the phone's text size and come back.
    const onReturn = () => { if (!document.hidden) apply(); };
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onReturn);
    return () => {
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onReturn);
      delete root.dataset.easy;
      root.style.fontSize = "";
    };
  }, [size]);
}
