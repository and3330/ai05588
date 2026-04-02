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
    duration: 3024,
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
    btnText: "立即開始AI大學的第一堂課",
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
let scriptReady = false;
const readyCallbacks: (() => void)[] = [];

function loadWidgetScript(onReady: () => void) {
  if (scriptReady) {
    onReady();
    return;
  }
  readyCallbacks.push(onReady);
  if (scriptLoaded) return;
  scriptLoaded = true;

  const w = window as any;
  w["eWidget"] = "_ew";

  if (document.getElementById("_ew")) {
    scriptReady = true;
    readyCallbacks.forEach((cb) => cb());
    readyCallbacks.length = 0;
    return;
  }

  const js = document.createElement("script");
  js.id = "_ew";
  js.src = "https://app.ewebinar.com/widget.js";
  js.async = true;
  js.onload = () => {
    scriptReady = true;
    readyCallbacks.forEach((cb) => cb());
    readyCallbacks.length = 0;
  };
  const fjs = document.getElementsByTagName("script")[0];
  if (fjs?.parentNode) fjs.parentNode.insertBefore(js, fjs);
}

function injectGdprHideStyles() {
  if (document.getElementById("ew-gdpr-hide")) return;
  const style = document.createElement("style");
  style.id = "ew-gdpr-hide";
  style.textContent = `
    [class*="GdprBanner"], [class*="gdpr"], [class*="Gdpr"],
    [class*="CookieBanner"], [class*="cookie-banner"], [class*="cookieBanner"],
    [class*="cookie-consent"], [class*="CookieConsent"], [class*="consent-banner"],
    [class*="ConsentBanner"], [class*="privacy-banner"], [class*="PrivacyBanner"],
    [id*="gdpr"], [id*="cookie-banner"], [id*="cookie-consent"],
    .cc-banner, .cc-window, .cc-revoke,
    [data-testid*="gdpr"], [data-testid*="cookie"] {
      display: none !important;
      visibility: hidden !important;
      opacity: 0 !important;
      height: 0 !important;
      max-height: 0 !important;
      overflow: hidden !important;
      pointer-events: none !important;
    }
  `;
  document.head.appendChild(style);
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

    injectGdprHideStyles();

    loadWidgetScript(() => {
      const w = window as any;
      const ew = w["_ew"];
      if (typeof ew === "function") {
        ew("init", { ...EWEBINAR_CONFIG, root: rootId.current });
      } else if (Array.isArray(ew)) {
        ew.push(["init", { ...EWEBINAR_CONFIG, root: rootId.current }]);
      }
      if (typeof w.ewInit === "function") w.ewInit();
    });

    const gdprInterval = setInterval(() => {
      const banners = document.querySelectorAll(
        '[class*="GdprBanner"], [class*="gdpr"], [class*="Gdpr"], [class*="CookieBanner"], [class*="cookie-consent"], [class*="CookieConsent"], .cc-banner, .cc-window'
      );
      banners.forEach((el) => {
        (el as HTMLElement).style.display = "none";
        const okBtn = el.querySelector('button, [class*="accept"], [class*="Accept"], [class*="ok"], [class*="OK"]');
        if (okBtn) (okBtn as HTMLElement).click();
      });
    }, 500);

    const isProduction = window.location.hostname === "noncodingai.com" || window.location.hostname === "www.noncodingai.com";
    const timeout = setTimeout(() => {
      const fixedBarEl = document.querySelector(".ewebinar__FixedBar, .ewebinar__Widget");
      if (!fixedBarEl && isProduction) {
        setWidgetFailed(true);
      }
    }, 10000);

    return () => {
      clearTimeout(timeout);
      clearInterval(gdprInterval);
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
