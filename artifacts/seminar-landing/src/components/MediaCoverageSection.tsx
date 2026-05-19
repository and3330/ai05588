import { motion } from "framer-motion";
import { Newspaper, ExternalLink } from "lucide-react";

const mediaItems = [
  {
    name: "經濟日報",
    image: `${import.meta.env.BASE_URL}images/media-udn.png`,
    url: "https://share.google/glbdh892cIzbRkgAc",
  },
  {
    name: "工商時報",
    image: `${import.meta.env.BASE_URL}images/media-ctee.png`,
    url: "https://www.ctee.com.tw/news/20260327700614-431202",
  },
  {
    name: "中國時報",
    image: `${import.meta.env.BASE_URL}images/media-chinatimes.png`,
    url: "https://turnnewsapp.com/ct/eventct/399111.html",
  },
];

export function MediaCoverageSection() {
  return (
    <section className="py-24 bg-muted/20 border-y border-border/50">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-12"
        >
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 text-primary mb-6">
            <Newspaper className="w-4 h-4" />
            <span className="text-sm font-medium">媒體報導</span>
          </div>
          <h2 className="text-3xl md:text-5xl font-bold text-foreground">
            各大媒體爭相報導
          </h2>
        </motion.div>

        <div className="relative -mx-4 sm:-mx-6 lg:-mx-8">
          <div className="overflow-x-auto snap-x snap-mandatory scroll-px-4 sm:scroll-px-6 lg:scroll-px-8 [scrollbar-width:thin] pb-4">
            <div className="flex gap-5 px-4 sm:px-6 lg:px-8 w-max">
              {mediaItems.map((item, i) => (
                <motion.a
                  key={i}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.08 }}
                  className="group snap-start shrink-0 w-[280px] sm:w-[340px] md:w-[380px] bg-card rounded-2xl border border-border/50 shadow-lg shadow-black/[0.03] overflow-hidden hover:border-primary/30 hover:shadow-xl hover:-translate-y-1 transition-all duration-300"
                >
                  <div className="aspect-[4/3] overflow-hidden">
                    <img
                      src={item.image}
                      alt={`${item.name}報導`}
                      className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
                    />
                  </div>
                  <div className="p-5 flex items-center justify-between">
                    <span className="text-lg font-bold text-foreground">{item.name}</span>
                    <ExternalLink className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />
                  </div>
                </motion.a>
              ))}
            </div>
          </div>
          <p className="text-center text-xs text-muted-foreground mt-2">← 左右滑動查看更多報導 →</p>
        </div>
      </div>
    </section>
  );
}
