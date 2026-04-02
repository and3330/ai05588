import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { ArrowRight } from "lucide-react";

const EWEBINAR_URL = "https://ictaorg.ewebinar.com/webinar/23759";

const EWEBINAR_CONFIG = {
  isReview: false,
  mode: "public",
  openInPopup: false,
  for: "Registration",
  type: "FixedBar",
  source: "官網說明會",
  url: "https://noncodingai.com/",
  shortUrl: EWEBINAR_URL,
  sessions: [],
  formType: "LatestForm",
  ewebinar: {
    title: "AI%20%E4%B8%80%E4%BA%BA%E5%85%AC%E5%8F%B8%EF%BD%9C%E6%89%93%E9%80%A0%E4%BD%A0%E7%9A%84%E8%87%AA%E5%8B%95%E8%B3%BA%E9%8C%A2%E7%B3%BB%E7%B5%B1",
    borderRadius: 0,
    primaryColor: "#0079c1ff",
    readableColor: "#ffffff",
    actionColor: "#cf3939ff",
    readableActionColor: "#ffffff",
    readableOnWhiteColor: "#0079c1ff",
    language: "zh-Hant",
    duration: 3038,
  },
  showGdprBanner: false,
  gdprBannerMode: "NoBanner",
  gdprBannerText: "",
  hideBranding: false,
  teamId: "989",
  carouselId: "",
  isWebinarRegPage: false,
  isMobile: false,
  initialized: false,
  multiStepRegistration: false,
  inSeriesLandingPage: false,
  showTimeZone: false,
  button: {
    btnText: "立即開始 AI 大學的第一堂課",
    showButtonTimer: true,
    buttonPrimaryColor: "#cf3939ff",
    buttonReadableColor: "#ffffff",
    align: "Center",
    isFullWidth: false,
    step1BtnText: "Complete sign up →",
  },
  fixedBar: {
    showTitle: false,
  },
};

let scriptLoaded = false;
function loadWidgetScript() {
  if (scriptLoaded) return;
  scriptLoaded = true;
  const w = window as any;
  w["eWidget"] = "_ew";
  w["_ew"] = w["_ew"] || function (...args: any[]) {
    (w["_ew"].q = w["_ew"].q || []).push(args);
  };
  if (document.getElementById("_ew")) return;
  const js = document.createElement("script");
  js.id = "_ew";
  js.src = "https://app.ewebinar.com/widget.js";
  js.async = true;
  const fjs = document.getElementsByTagName("script")[0];
  if (fjs?.parentNode) fjs.parentNode.insertBefore(js, fjs);
}

let counter = 0;

const HIDDEN_PATHS = ["/checkout"];

export function EwebinarFixedBar() {
  const rootId = useRef(`ew_${++counter}`);
  const initialized = useRef(false);
  const [widgetFailed, setWidgetFailed] = useState(false);

  const [location] = useLocation();
  const hidden = HIDDEN_PATHS.some((p) => location === p || location.startsWith(p + "/"));

  useEffect(() => {
    if (hidden) return;
    if (initialized.current) return;
    initialized.current = true;
    loadWidgetScript();

    const w = window as any;
    const ew = w["_ew"];
    if (typeof ew === "function") {
      ew("init", { ...EWEBINAR_CONFIG, root: rootId.current });
      if (typeof w.ewInit === "function") w.ewInit();
    }

    function killGdprBanner() {
      const bannerClassPatterns = [
        "GdprBanner", "gdpr", "Gdpr", "CookieBanner",
        "cookie-banner", "cookieBanner", "cookie-consent",
        "CookieConsent", "consent-banner", "ConsentBanner",
        "privacy-banner", "PrivacyBanner", "cc-banner", "cc-window",
      ];
      const selectorList = bannerClassPatterns
        .flatMap(p => [`[class*="${p}"]`, `[id*="${p}"]`])
        .join(", ");

      document.querySelectorAll(selectorList).forEach((el) => {
        (el as HTMLElement).style.cssText = "display:none!important;visibility:hidden!important;height:0!important;overflow:hidden!important;";
      });

      document.querySelectorAll(
        bannerClassPatterns.flatMap(p => [`[class*="${p}"] button`, `[class*="${p}"] a`]).join(", ")
      ).forEach((btn) => {
        (btn as HTMLElement).click();
      });

      document.querySelectorAll("div, section, aside").forEach((el) => {
        const text = (el as HTMLElement).innerText || "";
        const cls = el.className || "";
        if (
          (text.includes("cookie") || text.includes("Cookie") || text.includes("GDPR") || text.includes("隱私")) &&
          (text.includes("同意") || text.includes("接受") || text.includes("Accept") || text.includes("OK") || text.includes("Got it"))
        ) {
          const style = window.getComputedStyle(el);
          if (style.position === "fixed" || style.position === "sticky") {
            (el as HTMLElement).style.cssText = "display:none!important;";
          }
        }
      });
    }

    const gdprInterval = setInterval(killGdprBanner, 500);
    const gdprTimeout = setTimeout(() => clearInterval(gdprInterval), 15000);

    const observer = new MutationObserver(() => killGdprBanner());
    observer.observe(document.body, { childList: true, subtree: true });

    const timeout = setTimeout(() => {
      const fixedBarEl = document.querySelector(".ewebinar__FixedBar, .ewebinar__Widget");
      if (!fixedBarEl) {
        setWidgetFailed(true);
      }
    }, 6000);

    return () => {
      clearTimeout(timeout);
      clearInterval(gdprInterval);
      clearTimeout(gdprTimeout);
      observer.disconnect();
    };
  }, [hidden]);

  if (hidden) return null;

  return (
    <>
      <div id={rootId.current} />
      {widgetFailed && (
        <div className="fixed bottom-0 left-0 right-0 z-50 bg-[#cf3939] shadow-lg">
          <div className="container mx-auto px-4 py-3 flex items-center justify-center">
            <a
              href={EWEBINAR_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-white font-bold text-base hover:opacity-90 transition-opacity"
            >
              立即免費報名說明會
              <ArrowRight className="w-5 h-5" />
            </a>
          </div>
        </div>
      )}
    </>
  );
}
