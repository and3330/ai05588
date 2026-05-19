import { motion } from "framer-motion";
import { useTrackView } from "../lib/useTrackView";
import { tracking } from "../lib/tracking";

export function VimeoSection() {
  const trackRef = useTrackView(() => tracking.watchVideo("intro_vimeo"));

  return (
    <section ref={trackRef} className="py-16 sm:py-24 bg-gradient-to-b from-background to-muted/30">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-4xl">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-50px" }}
          transition={{ duration: 0.6 }}
          className="rounded-2xl overflow-hidden shadow-2xl shadow-primary/10 border border-border/50"
        >
          <div style={{ padding: "75% 0 0 0", position: "relative" }}>
            <iframe
              src="https://player.vimeo.com/video/1193729748?badge=0&autopause=0&player_id=0&app_id=58479%2Fembed"
              allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
              allowFullScreen
              style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%" }}
            />
          </div>
        </motion.div>
      </div>
    </section>
  );
}
