import { motion } from "framer-motion";
import { MessageCircle, Phone } from "lucide-react";

const LINE_URL = "https://lin.ee/xTi1XBz";
const WHATSAPP_URL = "https://wa.me/85251648207";

interface LineCtaSectionProps {
  compact?: boolean;
  title?: string;
}

export function LineCtaSection({ compact, title = "還有問題嗎？可以直接問官方" }: LineCtaSectionProps) {
  if (compact) {
    return (
      <div className="text-center">
        <p className="text-muted-foreground mb-3">
          {title}
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <a
            href={LINE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#06C755] text-white font-bold hover:bg-[#05b34d] transition-all hover:-translate-y-0.5 shadow-md"
          >
            <MessageCircle className="w-5 h-5" />
            LINE 詢問
          </a>
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#25D366] text-white font-bold hover:bg-[#1da851] transition-all hover:-translate-y-0.5 shadow-md"
          >
            <Phone className="w-5 h-5" />
            WhatsApp 詢問
          </a>
        </div>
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
            <div className="flex items-center justify-center gap-3 mb-5">
              <div className="w-14 h-14 rounded-full bg-[#06C755]/10 flex items-center justify-center">
                <MessageCircle className="w-7 h-7 text-[#06C755]" />
              </div>
              <div className="w-14 h-14 rounded-full bg-[#25D366]/10 flex items-center justify-center">
                <Phone className="w-7 h-7 text-[#25D366]" />
              </div>
            </div>
            <h3 className="text-2xl font-bold text-foreground mb-2">
              {title}
            </h3>
            <p className="text-muted-foreground mb-6">
              可以直接加入 LINE 或 WhatsApp，詢問課程與報名問題。
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <a
                href={LINE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-8 py-4 rounded-xl bg-[#06C755] text-white font-bold text-lg hover:bg-[#05b34d] transition-all hover:-translate-y-0.5 shadow-lg shadow-[#06C755]/25 hover:shadow-xl hover:shadow-[#06C755]/40"
              >
                <MessageCircle className="w-5 h-5" />
                LINE 詢問
              </a>
              <a
                href={WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-8 py-4 rounded-xl bg-[#25D366] text-white font-bold text-lg hover:bg-[#1da851] transition-all hover:-translate-y-0.5 shadow-lg shadow-[#25D366]/25 hover:shadow-xl hover:shadow-[#25D366]/40"
              >
                <Phone className="w-5 h-5" />
                WhatsApp 詢問
              </a>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
