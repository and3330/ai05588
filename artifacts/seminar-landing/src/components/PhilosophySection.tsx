import { motion } from "framer-motion";

export function PhilosophySection() {
  return (
    <section id="philosophy" className="relative py-20 sm:py-28 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-purple-950 to-slate-900" />

      <div className="absolute inset-0 opacity-[0.07]">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 rounded-full bg-purple-400 blur-[120px]" />
        <div className="absolute bottom-1/4 right-1/4 w-80 h-80 rounded-full bg-blue-400 blur-[100px]" />
      </div>

      <div className="absolute left-0 top-0 w-full h-px bg-gradient-to-r from-transparent via-purple-500/40 to-transparent" />
      <div className="absolute left-0 bottom-0 w-full h-px bg-gradient-to-r from-transparent via-purple-500/40 to-transparent" />

      <div className="container relative z-10 mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.7, ease: "easeOut" }}
          >
            <p className="text-purple-300/80 text-sm tracking-[0.25em] uppercase mb-8 font-medium">
              Course Philosophy
            </p>
          </motion.div>

          <motion.blockquote
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.8, delay: 0.15, ease: "easeOut" }}
            className="space-y-6"
          >
            <p className="text-lg sm:text-xl leading-relaxed text-white/70 font-light">
              在 AI 時代，很多人學會了更多工具，
              <br className="hidden sm:block" />
              卻依然無法改變收入與人生的選擇，
              <br className="hidden sm:block" />
              只是更有效率地替別人工作。
            </p>

            <div className="w-12 h-px bg-purple-400/50 mx-auto" />

            <p className="text-lg sm:text-xl leading-relaxed text-white/80">
              這門課的初衷，是讓你不再只是工具的使用者，
              <br className="hidden sm:block" />
              而是能
              <span className="text-purple-300 font-medium">掌握收入與未來</span>
              的人。
            </p>

            <p className="text-lg sm:text-xl leading-relaxed text-white/80">
              從
              <span className="text-purple-300 font-medium">商業本質</span>
              出發，結合
              <span className="text-purple-300 font-medium"> AI </span>
              與
              <span className="text-purple-300 font-medium"> Vibe Coding</span>
              ，
              <br className="hidden sm:block" />
              將想法變成真正能收錢的產品。
            </p>

            <div className="w-12 h-px bg-purple-400/50 mx-auto" />

            <p className="text-xl sm:text-2xl leading-relaxed text-white font-normal">
              當你擁有自己的收入系統，
              <br className="hidden sm:block" />
              你得到的不只是收入，
              <br className="hidden sm:block" />
              而是
              <span className="bg-gradient-to-r from-purple-300 via-purple-200 to-blue-300 bg-clip-text text-transparent font-semibold">
                選擇生活的自由
              </span>
              。
            </p>
          </motion.blockquote>

          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.6, delay: 0.5 }}
            className="mt-10"
          >
            <p className="text-sm text-purple-300/50 tracking-wide">— ANDY 小安老師</p>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
