import React from "react";
import { motion } from "framer-motion";
import { Megaphone, Pin, Loader2, Calendar } from "lucide-react";

interface Announcement {
  id: number;
  title: string;
  content: string;
  pinned: boolean;
  createdAt: string;
}

const containerVariants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.08 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { type: "spring" as const, stiffness: 300, damping: 24 } },
};

function formatDate(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleDateString("zh-TW", { year: "numeric", month: "long", day: "numeric" });
}

export default function Announcements() {
  const [announcements, setAnnouncements] = React.useState<Announcement[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    fetch("/api/announcements", { credentials: "include" })
      .then((r) => r.json())
      .then((data) => setAnnouncements(data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="w-10 h-10 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="show" className="space-y-8">
      <motion.div variants={itemVariants}>
        <h1 className="text-3xl font-display font-bold text-foreground">課程公告</h1>
        <p className="text-muted-foreground mt-2 text-lg">老師的最新消息與課程動態</p>
      </motion.div>

      {announcements.length === 0 ? (
        <motion.div variants={itemVariants} className="text-center py-16">
          <Megaphone className="w-12 h-12 text-muted-foreground/40 mx-auto mb-4" />
          <p className="text-muted-foreground">目前還沒有公告</p>
        </motion.div>
      ) : (
        <div className="space-y-4">
          {announcements.map((a) => (
            <motion.div
              key={a.id}
              variants={itemVariants}
              className={`rounded-2xl p-6 sm:p-8 border ${
                a.pinned
                  ? "bg-gradient-to-br from-amber-500/5 to-orange-500/5 border-amber-500/20"
                  : "bg-white border-border"
              }`}
            >
              <div className="flex items-start gap-3 mb-3">
                {a.pinned && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-700 text-xs font-medium shrink-0">
                    <Pin className="w-3 h-3" />
                    置頂
                  </span>
                )}
                <h2 className="text-xl font-display font-bold text-foreground flex-1">
                  {a.title}
                </h2>
              </div>
              <div className="text-muted-foreground leading-relaxed whitespace-pre-wrap">
                {a.content}
              </div>
              <div className="flex items-center gap-1.5 mt-4 text-xs text-muted-foreground/60">
                <Calendar className="w-3.5 h-3.5" />
                {formatDate(a.createdAt)}
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </motion.div>
  );
}
