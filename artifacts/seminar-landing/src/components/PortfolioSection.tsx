import { motion } from "framer-motion";
import { ExternalLink, Lock, Users, Gamepad2, ShoppingBag, MessageCircle, Palette, FileText, Radio, Building2, Compass, Film } from "lucide-react";

const projects: Array<{
  icon: typeof Users;
  title: string;
  result: string;
  color: string;
  borderColor: string;
  iconColor: string;
  tagColor: string;
  image: string;
  url?: string;
  urlLabel?: string;
}> = [
  {
    icon: Users,
    title: "講師派遣媒合系統",
    result: "幫助千位講師受惠",
    color: "from-violet-500/20 to-purple-500/20",
    borderColor: "hover:border-violet-500/50",
    iconColor: "text-violet-400",
    tagColor: "bg-violet-500/10 text-violet-400 border-violet-500/20",
    image: "images/portfolio-1.png",
    url: "https://icta-pro.com",
  },
  {
    icon: Gamepad2,
    title: "寵物養成遊戲化 APP",
    result: "整合學員數千名",
    color: "from-pink-500/20 to-rose-500/20",
    borderColor: "hover:border-pink-500/50",
    iconColor: "text-pink-400",
    tagColor: "bg-pink-500/10 text-pink-400 border-pink-500/20",
    image: "images/portfolio-2.png",
    url: "https://coolmagi.com",
  },
  {
    icon: ShoppingBag,
    title: "知識型電商整合官網",
    result: "整合會員數千名",
    color: "from-blue-500/20 to-cyan-500/20",
    borderColor: "hover:border-blue-500/50",
    iconColor: "text-blue-400",
    tagColor: "bg-blue-500/10 text-blue-400 border-blue-500/20",
    image: "images/portfolio-3.jpg",
    url: "https://cmsedu-life.com",
  },
  {
    icon: MessageCircle,
    title: "AI 夥伴朋友聊天室",
    result: "AI 聊天應用系統",
    color: "from-emerald-500/20 to-teal-500/20",
    borderColor: "hover:border-emerald-500/50",
    iconColor: "text-emerald-400",
    tagColor: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    image: "images/portfolio-4.png",
    urlLabel: "未開放",
  },
  {
    icon: Palette,
    title: "AI 創作設計平台",
    result: "每天自動獲利",
    color: "from-orange-500/20 to-amber-500/20",
    borderColor: "hover:border-orange-500/50",
    iconColor: "text-orange-400",
    tagColor: "bg-orange-500/10 text-orange-400 border-orange-500/20",
    image: "images/portfolio-5.jpg",
    url: "https://cmai-marker.com",
  },
  {
    icon: FileText,
    title: "AI 文章自動化 IP 經營平台",
    result: "自動化經營 IP",
    color: "from-cyan-500/20 to-sky-500/20",
    borderColor: "hover:border-cyan-500/50",
    iconColor: "text-cyan-400",
    tagColor: "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
    image: "images/portfolio-6.png",
    urlLabel: "學員平台",
  },
  {
    icon: Radio,
    title: "自動化網路直播研討會平台",
    result: "打造自動化講師銷售會",
    color: "from-fuchsia-500/20 to-purple-500/20",
    borderColor: "hover:border-fuchsia-500/50",
    iconColor: "text-fuchsia-400",
    tagColor: "bg-fuchsia-500/10 text-fuchsia-400 border-fuchsia-500/20",
    image: "images/portfolio-7.png",
    urlLabel: "學員平台",
  },
  {
    icon: Building2,
    title: "娛樂經紀公司展示官方網站",
    result: "為公司帶來翻倍業績",
    color: "from-indigo-500/20 to-blue-500/20",
    borderColor: "hover:border-indigo-500/50",
    iconColor: "text-indigo-400",
    tagColor: "bg-indigo-500/10 text-indigo-400 border-indigo-500/20",
    image: "images/portfolio-8.png",
    url: "https://sy-superyoung.com",
  },
  {
    icon: Compass,
    title: "自動化命理網站",
    result: "AI 智慧命理分析",
    color: "from-amber-500/20 to-yellow-500/20",
    borderColor: "hover:border-amber-500/50",
    iconColor: "text-amber-400",
    tagColor: "bg-amber-500/10 text-amber-400 border-amber-500/20",
    image: "images/portfolio-9.png",
  },
  {
    icon: Film,
    title: "育兒型醫療系統",
    result: "AI 影片自動化製作",
    color: "from-rose-500/20 to-red-500/20",
    borderColor: "hover:border-rose-500/50",
    iconColor: "text-rose-400",
    tagColor: "bg-rose-500/10 text-rose-400 border-rose-500/20",
    image: "images/portfolio-10.png",
  },
];

export function PortfolioSection() {
  return (
    <section className="py-24 bg-muted/30 relative overflow-hidden border-y border-border/50">
      <div className="absolute top-0 left-0 w-[500px] h-[500px] bg-primary/10 rounded-full blur-[150px] pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-[400px] h-[400px] bg-accent/10 rounded-full blur-[120px] pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          className="text-center mb-8"
        >
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 text-primary mb-6">
            <ExternalLink className="w-4 h-4" />
            <span className="text-sm font-bold tracking-wide">講師的 AI 作品集</span>
          </div>
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">
            學員很厲害，<span className="text-primary">但講師更厲害。</span>
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            這些系統透過 AI 轉型，每一套系統創造百萬收入
          </p>
          <div className="w-24 h-1.5 bg-gradient-to-r from-primary to-accent mx-auto rounded-full mt-8" />
        </motion.div>

        <div className="relative -mx-4 sm:-mx-6 lg:-mx-8">
        <div data-testid="instructor-portfolio-track" role="region" aria-label="講師作品列表，可左右捲動" tabIndex={0} className="overflow-x-auto snap-x snap-proximity scroll-px-4 sm:scroll-px-6 lg:scroll-px-8 [scrollbar-width:thin] pb-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
        <div className="flex gap-2 sm:gap-3 px-4 sm:px-6 lg:px-8 w-max">
          {projects.map((project, i) => (
            <motion.div
              key={i}
              initial={false}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-50px" }}
              transition={{ delay: i * 0.05, duration: 0.4 }}
              className={`group snap-start shrink-0 w-[132px] sm:w-[150px] md:w-[160px] bg-card border border-border rounded-xl overflow-hidden ${project.borderColor} hover:shadow-lg transition-all duration-300 hover:-translate-y-1`}
            >
              <div className={`relative w-full aspect-[16/10] bg-gradient-to-br ${project.color} flex items-center justify-center overflow-hidden`}>
                {project.image ? (
                  <img
                    src={`${import.meta.env.BASE_URL}${project.image}`}
                    alt={project.title}
                    loading="lazy"
                    decoding="async"
                    className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                ) : (
                  <>
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_50%,rgba(255,255,255,0.05),transparent_60%)]" />
                    <project.icon className={`w-10 h-10 ${project.iconColor} opacity-40 group-hover:opacity-70 group-hover:scale-110 transition-all duration-300`} />
                    <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-muted/80 backdrop-blur-sm">
                      <span className="text-[10px] text-muted-foreground">截圖待補</span>
                    </div>
                  </>
                )}
              </div>

              <div className="p-2.5">
                <h3 className="text-xs font-bold text-foreground mb-1.5 leading-snug line-clamp-2 min-h-8">{project.title}</h3>
                <div className={`inline-flex max-w-full items-center px-1.5 py-0.5 rounded-lg border text-[10px] leading-snug font-medium ${project.tagColor}`}>
                  {project.result}
                </div>
                {project.url ? (
                  <a
                    href={project.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 flex min-w-0 items-center gap-1 text-[10px] text-primary hover:text-primary/80 transition-colors"
                  >
                    <ExternalLink className="w-3 h-3 shrink-0" />
                    <span className="truncate">{new URL(project.url).hostname}</span>
                  </a>
                ) : project.urlLabel ? (
                  <div className="mt-2 inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Lock className="w-3 h-3" />
                    <span>{project.urlLabel}</span>
                  </div>
                ) : null}
              </div>
            </motion.div>
          ))}
        </div>
        </div>
          <p className="text-center text-xs text-muted-foreground mt-2">← 左右滑動查看更多作品 →</p>
        </div>

      </div>
    </section>
  );
}
