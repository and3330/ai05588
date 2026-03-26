import { useEffect, useCallback, useRef } from "react";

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

let widgetReady = false;
let widgetRootId = "ew_widget_root";
let scriptLoaded = false;

function initWidget() {
  if (scriptLoaded) return;
  scriptLoaded = true;

  const w = window as any;
  w.eWidget = "_ew";
  w._ew = w._ew || function (...args: any[]) {
    (w._ew.q = w._ew.q || []).push(args);
  };

  let container = document.getElementById(widgetRootId);
  if (!container) {
    container = document.createElement("div");
    container.id = widgetRootId;
    container.style.cssText = "position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;";
    document.body.appendChild(container);
  }

  const js = document.createElement("script");
  js.src = "https://app.ewebinar.com/widget.js";
  js.async = true;
  js.onload = () => {
    try {
      if (typeof w._ew === "function") {
        w._ew("init", { ...EWEBINAR_CONFIG, root: widgetRootId, openInPopup: true });
        if (typeof w.ewInit === "function") w.ewInit();
      }
    } catch (_) {}

    setTimeout(() => {
      const btn = document.querySelector(`#${widgetRootId} button, #${widgetRootId} [role="button"]`);
      if (btn) {
        widgetReady = true;
      }
    }, 2000);
  };
  document.head.appendChild(js);
}

function tryOpenPopup(): boolean {
  const w = window as any;

  if (widgetReady) {
    const btn = document.querySelector(`#${widgetRootId} button, #${widgetRootId} [role="button"]`) as HTMLElement | null;
    if (btn) {
      btn.click();
      return true;
    }
  }

  if (w.eWebinarRegistration && typeof w.eWebinarRegistration.open === "function") {
    try { w.eWebinarRegistration.open(); return true; } catch (_) {}
  }

  if (typeof w._ew === "function" && w._ew.q === undefined) {
    try { w._ew("openPopup"); return true; } catch (_) {}
  }

  return false;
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
      initWidget();
    }
  }, []);

  const handleClick = useCallback(() => {
    if (!tryOpenPopup()) {
      window.open(EWEBINAR_URL, "_blank", "noopener,noreferrer");
    }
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
    <button className={className} onClick={handleClick} style={{ cursor: "pointer" }}>
      免費報名
    </button>
  );
}
