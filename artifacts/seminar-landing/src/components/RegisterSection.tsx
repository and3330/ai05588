import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { useTrackView } from "../lib/useTrackView";
import { tracking } from "../lib/tracking";
import { ZoomableImage } from "./ZoomableImage";

const SEMINAR_REGISTER_URL = "https://ictaorg.ewebinar.com/webinar/23759";

function openRegisterPopup() {
  tracking.ctaClick("免費報名課前說明會", "register");

  const width = 480;
  const height = 720;
  const dualLeft = window.screenLeft ?? window.screenX ?? 0;
  const dualTop = window.screenTop ?? window.screenY ?? 0;
  const winWidth = window.innerWidth || document.documentElement.clientWidth || screen.width;
  const winHeight = window.innerHeight || document.documentElement.clientHeight || screen.height;
  const left = dualLeft + (winWidth - width) / 2;
  const top = dualTop + (winHeight - height) / 2;

  const popup = window.open(
    SEMINAR_REGISTER_URL,
    "ewebinarRegister",
    `scrollbars=yes,resizable=yes,width=${width},height=${height},top=${top},left=${left}`,
  );

  if (!popup) {
    window.open(SEMINAR_REGISTER_URL, "_blank", "noopener,noreferrer");
  } else {
    popup.focus();
  }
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

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-50px" }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="max-w-4xl mx-auto mt-10 flex justify-center"
        >
          <button
            type="button"
            onClick={openRegisterPopup}
            className="group inline-flex items-center justify-center gap-2 px-10 py-5 rounded-2xl font-bold text-lg sm:text-xl transition-all duration-300 hover:-translate-y-1 bg-gradient-to-r from-primary to-accent text-white shadow-xl shadow-primary/30 hover:shadow-2xl hover:shadow-primary/50 w-full sm:w-auto"
          >
            免費報名課前說明會
            <ArrowRight className="w-6 h-6 group-hover:translate-x-1 transition-transform" />
          </button>
        </motion.div>
      </div>
    </section>
  );
}
