import { useEffect, useRef, useCallback } from "react";

let scriptLoaded = false;
let scriptLoading = false;
const pendingCallbacks: Array<() => void> = [];

const EWEBINAR_URL = "https://ictaorg.ewebinar.com/webinar/23759";

const EWEBINAR_CONFIG = {
  isReview: false,
  mode: "public",
  openInPopup: true,
  for: "Registration",
  type: "Button",
  source: "\u5b98\u7db2\u8aaa\u660e\u6703",
  url: "https://noncodingai.com/",
  shortUrl: "https://ictaorg.ewebinar.com/webinar/23759",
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
  showGdprBanner: true,
  gdprBannerMode: "ShowBanner",
  gdprBannerText: "**COOKIES POLICY** \ud83c\udf6a\n\nWe use cookies to ensure you and our webinar hosts get the best experience on eWebinar. We hope you think that's sweet. If you agree, please press \"OK\".",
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
    btnText: "\u7acb\u5373\u53c3\u8207 AI \u5927\u5b78\u7684\u7b2c\u4e00\u5802\u8ab2",
    showButtonTimer: true,
    buttonPrimaryColor: "#0079c1ff",
    buttonReadableColor: "#ffffff",
    align: "Center",
    isFullWidth: false,
    step1BtnText: "Complete sign up \u2192",
  },
};

function loadEwebinarScript(callback: () => void) {
  if (scriptLoaded) {
    callback();
    return;
  }

  pendingCallbacks.push(callback);
  if (scriptLoading) return;
  scriptLoading = true;

  const w = window as any;
  w.eWidget = "_ew";
  w._ew = w._ew || function (...args: any[]) {
    (w._ew.q = w._ew.q || []).push(args);
  };

  const js = document.createElement("script");
  js.src = "https://app.ewebinar.com/widget.js";
  js.async = true;
  js.onload = () => {
    scriptLoaded = true;
    pendingCallbacks.forEach((fn) => fn());
    pendingCallbacks.length = 0;
  };
  js.onerror = () => {
    pendingCallbacks.forEach((fn) => fn());
    pendingCallbacks.length = 0;
  };
  document.head.appendChild(js);
}

function autoDismissCookieBanner() {
  const dismiss = () => {
    const selectors = [
      '[class*="gdpr"] button',
      '[class*="cookie"] button',
      '[class*="consent"] button',
      '[class*="banner"] button[class*="accept"]',
      '[class*="banner"] button[class*="agree"]',
      '[class*="Cookie"] button',
      '.ewebinar-gdpr-banner button',
      '[data-testid*="cookie"] button',
      '[data-testid*="consent"] button',
    ];

    for (const sel of selectors) {
      document.querySelectorAll(sel).forEach((btn) => {
        (btn as HTMLElement).click();
      });
    }

    document.querySelectorAll('[class*="gdpr"], [class*="cookie-banner"], [class*="cookie-consent"], .ewebinar-gdpr-banner').forEach((el) => {
      (el as HTMLElement).style.display = "none";
    });
  };

  dismiss();
  setTimeout(dismiss, 1000);
  setTimeout(dismiss, 3000);
  setTimeout(dismiss, 5000);

  const observer = new MutationObserver(() => { dismiss(); });
  observer.observe(document.body, { childList: true, subtree: true });
  setTimeout(() => observer.disconnect(), 10000);
}

let hiddenWidgetId: string | null = null;

function ensureHiddenWidget() {
  if (hiddenWidgetId) return hiddenWidgetId;

  hiddenWidgetId = "ew_hidden_root";
  const container = document.createElement("div");
  container.id = hiddenWidgetId;
  container.style.cssText = "position:fixed;left:-9999px;top:-9999px;width:0;height:0;overflow:hidden;pointer-events:none;";
  document.body.appendChild(container);

  loadEwebinarScript(() => {
    const w = window as any;
    if (typeof w._ew === "function") {
      try {
        w._ew("init", { ...EWEBINAR_CONFIG, root: hiddenWidgetId, openInPopup: true });
        if (typeof w.ewInit === "function") w.ewInit();
      } catch (_) {}
    }
  });

  autoDismissCookieBanner();

  return hiddenWidgetId;
}

interface EwebinarButtonProps {
  className?: string;
  children?: React.ReactNode;
}

export function EwebinarButton({ className, children }: EwebinarButtonProps) {
  const initialized = useRef(false);

  useEffect(() => {
    if (!initialized.current) {
      initialized.current = true;
      ensureHiddenWidget();
    }
  }, []);

  const handleClick = useCallback(() => {
    const w = window as any;

    const hiddenBtn = document.querySelector(`#${hiddenWidgetId} button, #${hiddenWidgetId} [role="button"]`);
    if (hiddenBtn) {
      (hiddenBtn as HTMLElement).click();
      return;
    }

    if (typeof w._ew === "function") {
      try {
        w._ew("openPopup");
      } catch (_) {}
      return;
    }

    window.open(EWEBINAR_URL, "_blank", "noopener,noreferrer");
  }, []);

  if (children) {
    return (
      <div
        className={className}
        style={{ display: "inline-block", cursor: "pointer" }}
        onClick={handleClick}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") handleClick(); }}
      >
        {children}
      </div>
    );
  }

  return (
    <button
      className={className}
      onClick={handleClick}
      style={{ cursor: "pointer" }}
    >
      免費報名
    </button>
  );
}
