import { motion } from "framer-motion";
import { Crown, Globe, GraduationCap, Users, Layout, Settings, Package, BookOpen, Headphones, RefreshCw } from "lucide-react";

const coreAdvantages = [
  {
    icon: Globe,
    title: "專屬會員平台",
    desc: "不只是課程，你會擁有一個完整的線上平台。課程內容、AI 工具、社群交流，全部整合在一個地方。",
    highlight: "你的 AI 創業總部",
    color: "primary",
  },
  {
    icon: GraduationCap,
    title: "你也可以當老師",
    desc: "學完之後，你不只能用 AI 賺錢——你還可以成為講師，教別人你學到的東西。平台直接支援你開課。",
    highlight: "從學員變講師",
    color: "accent",
  },
  {
    icon: Users,
    title: "共享全球流量",
    desc: "加入我們的平台後，你的課程和服務會被推薦給所有會員。不用自己從零開始找客戶。",
    highlight: "一上架就有曝光",
    color: "primary",
  },
];

const bonusItems: Array<{
  icon: typeof Layout;
  title: string;
  desc: string;
  video?: { webm: string; mp4: string };
}> = [
  { icon: Layout, title: "所有專業網站模板包", desc: "各行業精美模板，修改文字圖片直接上線", video: { webm: "videos/template-pack.webm", mp4: "videos/template-pack.mp4" } },
  { icon: Settings, title: "AI 自動化模板教學", desc: "手把手教你設定自動化，讓系統幫你賺錢", video: { webm: "videos/ai-automation.webm", mp4: "videos/ai-automation.mp4" } },
  { icon: Package, title: "底層 API 商用套件", desc: "直接提供，省下大筆購買費用", video: { webm: "videos/api-suite.webm", mp4: "videos/api-suite.mp4" } },
  { icon: BookOpen, title: "完整課程講義", desc: "圖文並茂電子書，課後隨時複習", video: { webm: "videos/course-notes.webm", mp4: "videos/course-notes.mp4" } },
  { icon: Headphones, title: "ANDY 老師親自解答", desc: "專屬顧問群 1V1 服務，遇到問題不卡關", video: { webm: "videos/andy-support.webm", mp4: "videos/andy-support.mp4" } },
  { icon: RefreshCw, title: "課程持續更新", desc: "補充網站引流機器人腳本教學，讓我們的內容永遠都被別人看得到", video: { webm: "videos/course-updates.webm", mp4: "videos/course-updates.mp4" } },
];

export function ExclusiveResourcesSection() {
  return (
    <section className="py-24 bg-background relative overflow-hidden">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-accent/8 rounded-full blur-[150px] pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          className="text-center mb-16"
        >
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-accent/10 border border-accent/20 text-accent mb-6">
            <Crown className="w-4 h-4" />
            <span className="text-sm font-bold tracking-wide">你在別處得不到的</span>
          </div>
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">
            不只教你技術，還給你<span className="text-primary">一整套資源</span>
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            別人只給你課程影片。我們直接給你平台、流量、和成為講師的機會——這才是真正的差異。
          </p>
          <div className="w-24 h-1.5 bg-gradient-to-r from-accent to-primary mx-auto rounded-full mt-8" />
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto mb-16">
          {coreAdvantages.map((item, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-50px" }}
              transition={{ delay: i * 0.15, duration: 0.5 }}
              className={`relative rounded-2xl border-2 p-8 text-center transition-all duration-300 hover:-translate-y-2 ${
                item.color === "accent"
                  ? "border-accent/30 hover:border-accent/60 bg-gradient-to-br from-accent/5 to-accent/10 hover:shadow-xl hover:shadow-accent/10"
                  : "border-primary/30 hover:border-primary/60 bg-gradient-to-br from-primary/5 to-primary/10 hover:shadow-xl hover:shadow-primary/10"
              }`}
            >
              <div className={`w-16 h-16 rounded-2xl mx-auto mb-6 flex items-center justify-center ${
                item.color === "accent" ? "bg-accent/20" : "bg-primary/20"
              }`}>
                <item.icon className={`w-8 h-8 ${item.color === "accent" ? "text-accent" : "text-primary"}`} />
              </div>
              <div className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold mb-4 ${
                item.color === "accent" ? "bg-accent/10 text-accent" : "bg-primary/10 text-primary"
              }`}>
                {item.highlight}
              </div>
              <h3 className="text-xl font-bold text-foreground mb-3">{item.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
            </motion.div>
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-50px" }}
          className="max-w-5xl mx-auto"
        >
          <h3 className="text-center text-xl font-bold text-foreground mb-8">
            報名再送，<span className="text-accent">全套賺錢工具包</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {bonusItems.map((bonus, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, scale: 0.95 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true, margin: "-30px" }}
                transition={{ delay: i * 0.06, duration: 0.4 }}
                className={`group rounded-xl bg-card border border-border hover:border-accent/30 transition-all duration-300 overflow-hidden ${bonus.video ? "flex flex-col" : "flex items-start gap-4 p-5"}`}
              >
                {bonus.video ? (
                  <>
                    <div className="relative w-full aspect-video bg-muted overflow-hidden">
                      <video
                        autoPlay
                        loop
                        muted
                        playsInline
                        className="w-full h-full object-cover"
                      >
                        <source src={`${import.meta.env.BASE_URL}${bonus.video.webm}`} type="video/webm" />
                        <source src={`${import.meta.env.BASE_URL}${bonus.video.mp4}`} type="video/mp4" />
                      </video>
                    </div>
                    <div className="p-4 flex items-start gap-3">
                      <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-accent/15 to-primary/15 flex items-center justify-center shrink-0">
                        <bonus.icon className="w-4 h-4 text-accent" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-foreground mb-1">{bonus.title}</h4>
                        <p className="text-xs text-muted-foreground leading-relaxed">{bonus.desc}</p>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-accent/15 to-primary/15 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform duration-300">
                      <bonus.icon className="w-5 h-5 text-accent" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-foreground mb-1">{bonus.title}</h4>
                      <p className="text-xs text-muted-foreground leading-relaxed">{bonus.desc}</p>
                    </div>
                  </>
                )}
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
