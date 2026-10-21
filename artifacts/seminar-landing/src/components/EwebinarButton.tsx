import { useEffect } from "react";
import { useLocation } from "wouter";

const HIDDEN_PATHS = ["/vsl", "/index2", "/checkout", "/physical-class", "/physical-classes", "/webout", "/thank-you", "/course", "/global", "/buy"];

export function EwebinarFixedBar() {
  const [location] = useLocation();
  const hidden = HIDDEN_PATHS.some((p) => location === p || location.startsWith(p + "/"));

  useEffect(() => {
    function applyHide() {
      const ewRoot = document.getElementById("w1775097737885");
      if (ewRoot) {
        if (hidden) {
          ewRoot.style.setProperty("display", "none", "important");
          ewRoot.setAttribute("aria-hidden", "true");
        } else {
          ewRoot.style.removeProperty("display");
          ewRoot.removeAttribute("aria-hidden");
        }
      }

      const widgets = document.querySelectorAll(
        ".ewebinar__FixedBar, .ewebinar__Widget, [class*='ewebinar'], [class*='Ewebinar']"
      );
      widgets.forEach((el) => {
        const node = el as HTMLElement;
        // The vendor also adds ewebinar classes to document-level ancestors.
        // Never hide the document or our application along with its widget.
        const appRoot = document.getElementById("root");
        if (node === document.body || node === document.documentElement || (appRoot && node.contains(appRoot))) return;
        if (hidden) {
          node.style.setProperty("display", "none", "important");
          node.style.setProperty("visibility", "hidden", "important");
        } else {
          node.style.removeProperty("display");
          node.style.removeProperty("visibility");
        }
      });
    }

    applyHide();

    if (!hidden) return;
    const interval = setInterval(applyHide, 300);
    const observer = new MutationObserver(applyHide);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      clearInterval(interval);
      observer.disconnect();
    };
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
