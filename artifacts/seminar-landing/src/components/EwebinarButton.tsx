import { useEffect, useRef } from "react";

let widgetCounter = 0;
let scriptLoaded = false;
let scriptLoading = false;
const pendingInits: Array<() => void> = [];

const EWEBINAR_CONFIG = {
  isReview: false,
  mode: "public",
  openInPopup: false,
  for: "Registration",
  type: "Button",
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

function loadScript(callback: () => void) {
  if (scriptLoaded) {
    callback();
    return;
  }

  pendingInits.push(callback);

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
    pendingInits.forEach((fn) => fn());
    pendingInits.length = 0;
  };
  document.head.appendChild(js);
}

function callEw(widgetId: string) {
  const w = window as any;
  if (typeof w._ew === "function") {
    try {
      w._ew("init", { ...EWEBINAR_CONFIG, root: widgetId });
      if (typeof w.ewInit === "function") w.ewInit();
    } catch (_) {}
  }
}

interface EwebinarButtonProps {
  className?: string;
  children?: React.ReactNode;
}

export function EwebinarButton({ className, children }: EwebinarButtonProps) {
  const idRef = useRef(`ew_btn_${++widgetCounter}`);
  const widgetId = idRef.current;

  useEffect(() => {
    loadScript(() => {
      setTimeout(() => callEw(widgetId), 300);
    });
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
