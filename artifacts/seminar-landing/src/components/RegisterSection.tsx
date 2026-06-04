import { motion } from "framer-motion";
import { useTrackView } from "../lib/useTrackView";
import { tracking } from "../lib/tracking";
import { ZoomableImage } from "./ZoomableImage";
import { SeminarCard, DirectPurchaseCard } from "./PricingSection";

const SEMINAR_REGISTER_URL = "https://ictaorg.ewebinar.com/webinar/23759";

function openRegisterPopup() {
  tracking.ctaClick("免費報名課前說明會", "register");

  const ewButton =
    document.querySelector<HTMLElement>("#w1775097737885 .ewebinar__RegisterButton") ??
    document.querySelector<HTMLElement>(".ewebinar__RegisterButton");

  if (ewButton) {
    ewButton.click();
    return;
  }

  window.open(SEMINAR_REGISTER_URL, "_blank", "noopener,noreferrer");
}

export function RegisterSection() {
  const trackRef = useTrackView(() => tracking.viewContent("register"));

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
          className="max-w-4xl mx-auto"
        >
          <ZoomableImage
            src="https://ictapro.b-cdn.net/ChatGPT%20Image%202026%E5%B9%B45%E6%9C%8820%E6%97%A5%20%E4%B8%8A%E5%8D%8803_06_06.png"
            alt="名額倒數中，立即免費報名"
            className="w-full h-auto rounded-2xl shadow-2xl shadow-primary/10 border border-border"
          />
        </motion.div>

        <div id="register-cards" className="max-w-4xl mx-auto mt-12 grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8 items-stretch scroll-mt-24">
          <SeminarCard id="register-seminar-card" onRegister={openRegisterPopup} />
          <DirectPurchaseCard id="register-purchase-card" />
        </div>
      </div>
    </section>
  );
}
