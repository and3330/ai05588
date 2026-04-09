type FbqParams = Record<string, unknown>;

function fbq(eventType: "track" | "trackCustom", eventName: string, params?: FbqParams) {
  if (typeof window !== "undefined" && typeof window.fbq === "function") {
    if (params) {
      window.fbq(eventType, eventName, params);
    } else {
      window.fbq(eventType, eventName);
    }
  }
}

function gtag(eventName: string, params?: Record<string, unknown>) {
  if (typeof window !== "undefined" && typeof window.gtag === "function") {
    window.gtag("event", eventName, params || {});
  }
}

const COURSE_NAME = "AI創業家｜用AI打造你的第一個賺錢系統";

const firedEvents = new Set<string>();
function fireOnce(key: string, fn: () => void) {
  if (firedEvents.has(key)) return;
  firedEvents.add(key);
  fn();
}

export const tracking = {
  viewContent(section: string) {
    fireOnce(`view_${section}`, () => {
      fbq("track", "ViewContent", { content_name: section, content_category: "landing_section" });
      gtag("view_content", { content_name: section });
    });
  },

  scrollDepth(percent: number) {
    fireOnce(`scroll_${percent}`, () => {
      fbq("trackCustom", "ScrollDepth", { percent, page: window.location.pathname });
      gtag("scroll_depth", { percent, page: window.location.pathname });
    });
  },

  ctaClick(buttonName: string, location: string) {
    fbq("trackCustom", "CtaClick", { button_name: buttonName, location });
    gtag("cta_click", { button_name: buttonName, location });
  },

  aiUpgradeStart(industry: string) {
    fbq("trackCustom", "AiUpgradeStart", { industry, content_name: COURSE_NAME });
    gtag("ai_upgrade_start", { industry });
  },

  aiUpgradeComplete(industry: string) {
    fbq("track", "Lead", { content_name: `AI分析：${industry}`, content_category: "ai_upgrade" });
    gtag("generate_lead", { source: "ai_upgrade", industry });
  },

  viewPricing() {
    fireOnce("view_pricing", () => {
      fbq("trackCustom", "ViewPricing", { content_name: COURSE_NAME });
      gtag("view_pricing", { content_name: COURSE_NAME });
    });
  },

  clickCheckout(source: string) {
    fbq("trackCustom", "ClickCheckout", { source, content_name: COURSE_NAME });
    gtag("click_checkout", { source });
  },

  watchVideo(videoName: string) {
    fireOnce(`video_${videoName}`, () => {
      fbq("trackCustom", "WatchVideo", { video_name: videoName });
      gtag("watch_video", { video_name: videoName });
    });
  },

  viewTestimonials() {
    fireOnce("view_testimonials", () => {
      fbq("trackCustom", "ViewTestimonials", { content_name: COURSE_NAME });
      gtag("view_testimonials", {});
    });
  },

  viewInstructor() {
    fireOnce("view_instructor", () => {
      fbq("trackCustom", "ViewInstructor", { content_name: COURSE_NAME });
      gtag("view_instructor", {});
    });
  },

  viewCurriculum() {
    fireOnce("view_curriculum", () => {
      fbq("trackCustom", "ViewCurriculum", { content_name: COURSE_NAME });
      gtag("view_curriculum", {});
    });
  },

  viewFaq() {
    fireOnce("view_faq", () => {
      fbq("trackCustom", "ViewFAQ", { content_name: COURSE_NAME });
      gtag("view_faq", {});
    });
  },
};
