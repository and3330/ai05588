import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { useTrackView } from "../lib/useTrackView";
import { tracking } from "../lib/tracking";
import { ZoomableImage } from "./ZoomableImage";

declare global {
  interface Window {
    _ew?: (...args: unknown[]) => void;
  }
}

const EW_ROOT_ID = "w1780472850130";

const EW_CONFIG = {
  root: EW_ROOT_ID,
  isReview: false,
  mode: "public",
  openInPopup: true,
  for: "Registration",
  type: "Button",
  source: "官網",
  url: "https://noncodingai.com/",
  shortUrl: "https://ictaorg.ewebinar.com/webinar/23759",
  sessions: [],
  formType: "LatestForm",
  ewebinar: {
    title:
      "AI%20%E4%B8%80%E4%BA%BA%E5%85%AC%E5%8F%B8%EF%BD%9C%E6%89%93%E9%80%A0%E4%BD%A0%E7%9A%84%E8%87%AA%E5%8B%95%E8%B3%BA%E9%8C%A2%E7%B3%BB%E7%B5%B1",
    borderRadius: 0,
    primaryColor: "#0079c1ff",
    readableColor: "#ffffff",
    actionColor: "#cf3939ff",
    readableActionColor: "#ffffff",
    readableOnWhiteColor: "#0079c1ff",
    language: "zh-Hant",
    duration: 2915,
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
    btnText: "免費報名課前說明會",
    showButtonTimer: true,
    buttonPrimaryColor: "#0079c1ff",
    buttonReadableColor: "#ffffff",
    align: "Center",
    isFullWidth: false,
    step1BtnText: "Complete sign up →",
  },
};

export function RegisterSection() {
  const trackRef = useTrackView(() => tracking.viewContent("register"));
  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    let tries = 0;
    const timer = setInterval(() => {
      tries += 1;
      if (typeof window !== "undefined" && typeof window._ew === "function") {
        window._ew("init", EW_CONFIG);
        clearInterval(timer);
      } else if (tries > 40) {
        clearInterval(timer);
      }
    }, 150);

    return () => clearInterval(timer);
  }, []);

  return (
    <section id="register" ref={trackRef} className="py-24 relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-background to-primary/10 z-0" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary/20 rounded-full blur-[120px] pointer-events-none z-0" />

      <div className="container mx-auto px-4 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-50px" }}
          transition={{ duration: 0.6 }}
          className="max-w-4xl mx-auto mb-8 flex justify-center"
          onClick={() => tracking.ctaClick("免費報名課前說明會", "register")}
        >
          <div id={EW_ROOT_ID} className="w-full max-w-sm" />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-50px" }}
          transition={{ duration: 0.6 }}
          className="max-w-4xl mx-auto"
        >
          <ZoomableImage
            src="https://ictapro.b-cdn.net/ChatGPT%20Image%202026%E5%B9%B45%E6%9C%8820%E6%97%A5%20%E4%B8%8A%E5%8D%8803_06_06.png"
            alt="名額倒數中，立即免費報名"
            className="w-full h-auto rounded-2xl shadow-2xl shadow-primary/10 border border-border"
          />
        </motion.div>
      </div>
    </section>
  );
}
