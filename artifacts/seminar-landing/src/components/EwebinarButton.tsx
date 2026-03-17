import { useEffect, useRef } from "react";

let widgetCounter = 0;

const EWEBINAR_CONFIG = {
  isReview: false,
  mode: "public" as const,
  openInPopup: false,
  for: "Registration" as const,
  type: "Button" as const,
  source: "\u53f0\u7063",
  url: "https://ictaorg.ewebinar.com/webinar/ai-23759",
  shortUrl: "https://ictaorg.ewebinar.com/webinar/23759",
  sessions: [],
  formType: "LatestForm",
  ewebinar: {
    title: "AI%E5%A4%A7%E5%AD%B8",
    borderRadius: 0,
    primaryColor: "#0079c1ff",
    readableColor: "#ffffff",
    readableActionColor: "#ffffff",
    readableOnWhiteColor: "#0079c1ff",
    language: "zh-Hant",
    duration: 1804,
    actionColor: "#cf3939ff",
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
    btnText: "Register now",
    showButtonTimer: true,
    buttonPrimaryColor: "#5c28f0ff",
    buttonReadableColor: "#ffffff",
    align: "Center",
    isFullWidth: false,
    step1BtnText: "Complete sign up \u2192",
  },
};

interface EwebinarButtonProps {
  className?: string;
  children?: React.ReactNode;
}

export function EwebinarButton({ className, children }: EwebinarButtonProps) {
  const idRef = useRef(`ew_btn_${++widgetCounter}`);
  const widgetId = idRef.current;

  useEffect(() => {
    function initWidget() {
      const w = window as any;
      if (w._ew) {
        w._ew("init", { ...EWEBINAR_CONFIG, root: widgetId });
        if (w.ewInit) w.ewInit();
      }
    }

    if (document.getElementById("_ew_script")) {
      const checkReady = setInterval(() => {
        if ((window as any)._ew) {
          clearInterval(checkReady);
          initWidget();
        }
      }, 200);
      return () => clearInterval(checkReady);
    }

    (window as any)._ew = (window as any)._ew || function (...args: any[]) {
      ((window as any)._ew.q = (window as any)._ew.q || []).push(args);
    };

    const js = document.createElement("script");
    js.id = "_ew_script";
    js.src = "https://app.ewebinar.com/widget.js";
    js.onload = () => initWidget();
    document.head.appendChild(js);
  }, [widgetId]);

  if (children) {
    return (
      <div className={className} style={{ display: "inline-block" }}>
        <div id={widgetId}>{children}</div>
      </div>
    );
  }

  return <div id={widgetId} className={className} />;
}
