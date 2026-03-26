import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";

const EWEBINAR_URL = "https://ictaorg.ewebinar.com/webinar/23759";

const EWEBINAR_CONFIG = {
  isReview: false,
  mode: "public",
  openInPopup: false,
  for: "Registration",
  type: "RegForm",
  source: "官網說明會",
  url: "https://noncodingai.com/",
  shortUrl: EWEBINAR_URL,
  sessions: [],
  formType: "FastRendering",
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
    btnText: "報名 NonCoding大學的第一堂課",
    showButtonTimer: true,
    buttonPrimaryColor: "#0079c1ff",
    buttonReadableColor: "#ffffff",
    align: "Center",
    isFullWidth: false,
    step1BtnText: "Complete sign up →",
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

export function EwebinarButton() {
  const rootId = useRef(`ew_${++counter}`);
  const initialized = useRef(false);
  const [widgetLoaded, setWidgetLoaded] = useState(false);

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

    const checkInterval = setInterval(() => {
      const container = document.getElementById(rootId.current);
      if (container && container.querySelector("form, .ewebinar__RegForm, input")) {
        setWidgetLoaded(true);
        clearInterval(checkInterval);
      }
    }, 500);

    setTimeout(() => clearInterval(checkInterval), 8000);

    return () => clearInterval(checkInterval);
  }, []);

  return (
    <div>
      <div id={rootId.current} />
      {!widgetLoaded && (
        <div className="text-center">
          <a
            href={EWEBINAR_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl font-bold text-white bg-gradient-to-r from-primary to-accent shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 transition-all duration-300 hover:-translate-y-1"
          >
            立即免費報名說明會
            <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
          </a>
        </div>
      )}
    </div>
  );
}
