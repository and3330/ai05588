import { motion } from "framer-motion";
import { Newspaper, ExternalLink } from "lucide-react";

const mediaItems = [
  {
    name: "經濟日報",
    url: "https://share.google/glbdh892cIzbRkgAc",
  },
  {
    name: "工商時報",
    url: "https://www.ctee.com.tw/news/20260327700614-431202",
  },
  {
    name: "中時電子報",
    url: "https://turnnewsapp.com/ct/eventct/399111.html",
  },
];

export function MediaCoverageSection() {
  return (
    <section className="py-16 bg-background">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-10"
        >
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 text-primary mb-6">
            <Newspaper className="w-4 h-4" />
            <span className="text-sm font-medium">媒體報導</span>
          </div>
          <h2 className="text-2xl md:text-3xl font-bold text-foreground">
            各大媒體爭相報導
          </h2>
        </motion.div>

        <div className="flex flex-col sm:flex-row items-stretch justify-center gap-5 max-w-4xl mx-auto">
          {mediaItems.map((item, i) => (
            <motion.a
              key={i}
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              initial={{ opacity: 0, y: 15 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className="group flex-1 flex items-center justify-between gap-4 bg-card rounded-2xl p-6 border border-border/50 shadow-lg shadow-black/[0.03] hover:border-primary/30 hover:shadow-xl hover:-translate-y-1 transition-all duration-300"
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                  <Newspaper className="w-6 h-6 text-primary" />
                </div>
                <span className="text-lg font-bold text-foreground">{item.name}</span>
              </div>
              <ExternalLink className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors shrink-0" />
            </motion.a>
          ))}
        </div>
      </div>
    </section>
  );
}
