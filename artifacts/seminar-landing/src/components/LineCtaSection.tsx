import { motion } from "framer-motion";
import { MessageCircle } from "lucide-react";

const LINE_URL = "https://lin.ee/xTi1XBz";

interface LineCtaSectionProps {
  compact?: boolean;
}

export function LineCtaSection({ compact }: LineCtaSectionProps) {
  if (compact) {
    return (
      <div className="text-center">
        <p className="text-muted-foreground mb-3">
          還有問題嗎？可以直接問官方
        </p>
        <a
          href={LINE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#06C755] text-white font-bold hover:bg-[#05b34d] transition-all hover:-translate-y-0.5 shadow-md"
        >
          <MessageCircle className="w-5 h-5" />
          加入 LINE 直接詢問官方
        </a>
      </div>
    );
  }

  return (
    <section className="py-16 bg-gradient-to-b from-background to-muted/30">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="max-w-2xl mx-auto text-center"
        >
          <div className="bg-card rounded-2xl p-8 border border-border/50 shadow-sm">
            <div className="w-16 h-16 rounded-full bg-[#06C755]/10 flex items-center justify-center mx-auto mb-5">
              <MessageCircle className="w-8 h-8 text-[#06C755]" />
            </div>
            <h3 className="text-2xl font-bold text-foreground mb-2">
              還有問題嗎？可以直接問官方
            </h3>
            <p className="text-muted-foreground mb-6">
              加入 LINE 直接詢問官方，任何關於課程的問題都可以問
            </p>
            <a
              href={LINE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-8 py-4 rounded-xl bg-[#06C755] text-white font-bold text-lg hover:bg-[#05b34d] transition-all hover:-translate-y-0.5 shadow-lg shadow-[#06C755]/25 hover:shadow-xl hover:shadow-[#06C755]/40"
            >
              <MessageCircle className="w-5 h-5" />
              加入 LINE 直接詢問
            </a>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
