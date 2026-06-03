import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { useTrackView } from "../lib/useTrackView";
import { tracking } from "../lib/tracking";
import { ZoomableImage } from "./ZoomableImage";

const SEMINAR_REGISTER_URL = "https://ictaorg.ewebinar.com/webinar/23759";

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
          className="max-w-4xl mx-auto mb-8 text-center"
        >
          <a
            href={SEMINAR_REGISTER_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => tracking.ctaClick("立即免費報名說明會", "register")}
            className="group inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl font-bold text-base sm:text-lg transition-all duration-300 hover:-translate-y-1 bg-gradient-to-r from-primary to-accent text-white shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40"
          >
            立即免費報名說明會
            <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
          </a>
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
