import { useEffect } from "react";
import { useLocation } from "wouter";

const HIDDEN_PATHS = ["/checkout", "/buy"];

export function EwebinarFixedBar() {
  const [location] = useLocation();
  const hidden = HIDDEN_PATHS.some((p) => location === p || location.startsWith(p + "/"));

  useEffect(() => {
    const ewRoot = document.getElementById("w1775097737885");
    if (ewRoot) {
      ewRoot.style.display = hidden ? "none" : "";
    }

    const fixedBars = document.querySelectorAll(".ewebinar__FixedBar, .ewebinar__Widget");
    fixedBars.forEach((el) => {
      (el as HTMLElement).style.display = hidden ? "none" : "";
    });
  }, [hidden]);

  useEffect(() => {
    const gdprInterval = setInterval(() => {
      try {
        const banners = document.querySelectorAll(
          '[class*="GdprBanner"], [class*="gdpr"], [class*="Gdpr"], [class*="CookieBanner"], [class*="cookie-consent"], [class*="CookieConsent"], .cc-banner, .cc-window'
        );
        banners.forEach((el) => {
          (el as HTMLElement).style.display = "none";
          try {
            const okBtn = el.querySelector('button[class*="accept"], button[class*="Accept"], [class*="accept-btn"], [class*="AcceptBtn"]');
            if (okBtn && typeof (okBtn as HTMLElement).click === "function") {
              (okBtn as HTMLElement).click();
            }
          } catch (_) {}
        });
      } catch (_) {}
    }, 500);

    return () => clearInterval(gdprInterval);
  }, []);

  return null;
}
