import { useEffect, useRef } from "react";

const EWEBINAR_CONFIG = {
  isReview: false,
  mode: "public",
  openInPopup: false,
  for: "Registration",
  type: "FixedBar",
  source: "官網說明會",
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
  gdprBannerText: "**COOKIES POLICY** 🍪\n\nWe use cookies to ensure you and our webinar hosts get the best experience on eWebinar. We hope you think that's sweet. If you agree, please press \"OK\".",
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

export function EwebinarFixedBar() {
  const rootId = useRef(`ew_${++counter}`);
  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    loadWidgetScript();

    const w = window as any;
    const ew = w["_ew"];
    if (typeof ew === "function") {
      ew("init", { ...EWEBINAR_CONFIG, root: rootId.current });
      if (typeof w.ewInit === "function") w.ewInit();
    }
  }, []);

  return <div id={rootId.current} />;
}
