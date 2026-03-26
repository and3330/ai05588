import { useEffect, useRef } from "react";

const EWEBINAR_CONFIG = {
  isReview: false,
  mode: "public",
  openInPopup: false,
  for: "Registration",
  type: "Button",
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

let widgetCounter = 0;

interface EwebinarButtonProps {
  className?: string;
  children?: React.ReactNode;
}

export function EwebinarButton({ className, children }: EwebinarButtonProps) {
  const rootId = useRef(`ew_root_${++widgetCounter}`);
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

  if (children) {
    return (
      <div className={className} style={{ display: "inline-block" }}>
        <div id={rootId.current} style={{ display: "none" }} />
        <div
          style={{ cursor: "pointer" }}
          onClick={() => {
            const container = document.getElementById(rootId.current);
            const btn = container?.querySelector("button, a, [role='button']") as HTMLElement | null;
            if (btn) {
              btn.click();
            } else {
              window.open("https://ictaorg.ewebinar.com/webinar/23759", "_blank");
            }
          }}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              const container = document.getElementById(rootId.current);
              const btn = container?.querySelector("button, a, [role='button']") as HTMLElement | null;
              if (btn) btn.click();
            }
          }}
        >
          {children}
        </div>
      </div>
    );
  }

  return (
    <div className={className}>
      <div id={rootId.current} />
    </div>
  );
}
