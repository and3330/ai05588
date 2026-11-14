import { motion } from "framer-motion";
import { ExternalLink, Mic, Code2, Monitor, Smartphone, Globe, Download, Apple } from "lucide-react";
import { BeautifulButton } from "@/components/ui/beautiful-button";

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.12 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: "spring" as const, stiffness: 300, damping: 24 },
  },
};

const SOFTWARE_LIST = [
  {
    name: "Typeless",
    tagline: "語音轉文字神器，按一個鍵就開始講話",
    description:
      "Typeless 是這套課程最重要的工具之一。它可以讓你按一個鍵就開始講話，AI 幫你把話整理成重點、文案、指令，完全不用打字。裝好之後，你會發現學習速度快了兩倍。",
    url: "https://www.typeless.com/?via=anting",
    icon: Mic,
    gradient: "from-violet-500/10 to-purple-500/10",
    borderColor: "border-violet-500/20",
    iconBg: "bg-violet-500/15",
    iconColor: "text-violet-600",
    platforms: ["Mac", "Windows"],
  },
  {
    name: "Replit AI",
    tagline: "隨時隨地用 AI 編程，打造你的自動化工具",
    description:
      "Replit AI 是一款強大的 AI 編程工具，讓你不需要寫程式也能用 AI 幫你建立網站、應用程式和自動化工具。有桌面版、手機版和網頁版，不管在哪裡都能隨時開始你的 AI 建造之旅。",
    url: "https://replit.com/desktop",
    icon: Code2,
    gradient: "from-blue-500/10 to-cyan-500/10",
    borderColor: "border-blue-500/20",
    iconBg: "bg-blue-500/15",
    iconColor: "text-blue-600",
    platforms: ["Mac", "Windows", "iOS", "Android", "Web"],
    notes: [
      { icon: "desktop", text: "點擊下方按鈕可直接下載電腦桌面版（Mac / Windows）" },
      { icon: "android", text: "Android / Google 用戶：請至 Google Play 商店搜尋「Replit」下載" },
      { icon: "apple", text: "蘋果用戶：請至 App Store 搜尋「Replit」下載" },
    ],
  },
];

function PlatformBadge({ label }: { label: string }) {
  const iconMap: Record<string, React.ElementType> = {
    Mac: Monitor,
    Windows: Monitor,
    iOS: Smartphone,
    Android: Smartphone,
    Web: Globe,
  };
  const Icon = iconMap[label] || Globe;
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-muted text-xs font-medium text-muted-foreground">
      <Icon className="w-3 h-3" />
      {label}
    </span>
  );
}

export default function SoftwareRecommendations() {
  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="show"
      className="space-y-8"
    >
      <motion.div variants={itemVariants}>
        <h1 className="text-2xl sm:text-3xl font-display font-bold text-foreground">
          軟體推薦下載
        </h1>
        <p className="text-muted-foreground mt-2 text-lg">
          安裝這些工具，讓你的學習效率翻倍
        </p>
      </motion.div>

      <div className="grid gap-6">
        {SOFTWARE_LIST.map((sw) => {
          const Icon = sw.icon;
          return (
            <motion.div
              key={sw.name}
              variants={itemVariants}
              className={`bg-gradient-to-br ${sw.gradient} rounded-[2rem] p-8 sm:p-10 border ${sw.borderColor}`}
            >
              <div className="flex flex-col sm:flex-row gap-6">
                <div
                  className={`w-16 h-16 rounded-2xl ${sw.iconBg} flex items-center justify-center shrink-0`}
                >
                  <Icon className={`w-8 h-8 ${sw.iconColor}`} />
                </div>

                <div className="flex-1 space-y-4">
                  <div>
                    <h2 className="text-2xl font-display font-bold text-foreground">
                      {sw.name}
                    </h2>
                    <p className="text-base font-medium text-muted-foreground mt-1">
                      {sw.tagline}
                    </p>
                  </div>

                  <p className="text-muted-foreground leading-relaxed">
                    {sw.description}
                  </p>

                  <div className="flex flex-wrap gap-2">
                    {sw.platforms.map((p) => (
                      <PlatformBadge key={p} label={p} />
                    ))}
                  </div>

                  {(sw as any).notes && (
                    <div className="space-y-2 bg-white/60 rounded-xl p-4 border border-border/30">
                      {(sw as any).notes.map((note: { icon: string; text: string }, i: number) => (
                        <div key={i} className="flex items-start gap-2.5 text-sm text-foreground">
                          {note.icon === "desktop" && <Download className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />}
                          {note.icon === "android" && <Smartphone className="w-4 h-4 text-green-600 mt-0.5 shrink-0" />}
                          {note.icon === "apple" && <Apple className="w-4 h-4 text-gray-700 mt-0.5 shrink-0" />}
                          <span>{note.text}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <BeautifulButton
                    variant="primary"
                    size="lg"
                    className="gap-2 mt-2"
                    onClick={() => window.open(sw.url, "_blank")}
                  >
                    前往下載 {sw.name}
                    <ExternalLink className="w-4 h-4" />
                  </BeautifulButton>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>
    </motion.div>
  );
}
