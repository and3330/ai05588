import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2, XCircle, MapPin, Calendar, Users, Laptop, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Separator } from "@/components/ui/separator";

const fadeIn = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: "easeOut" } }
} as const;

const staggerContainer = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1 }
  }
};

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground overflow-x-hidden selection:bg-primary/20">
      
      {/* Navigation / Header (Minimal) */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-md border-b border-border/50">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="font-serif font-semibold text-lg tracking-wider text-primary">雲停駐</div>
          <Button variant="default" className="rounded-full px-6 font-medium shadow-sm hover:shadow-md transition-all" onClick={() => document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' })}>
            立即報名
          </Button>
        </div>
      </header>

      <main className="pt-24 pb-32">
        
        {/* 1. Hero Section */}
        <section className="relative pt-20 pb-32 px-6 overflow-hidden">
          <div className="absolute inset-0 -z-10 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px]"></div>
          <div className="absolute inset-0 -z-10 bg-gradient-to-t from-background via-transparent to-transparent"></div>
          
          <motion.div 
            className="max-w-4xl mx-auto text-center space-y-8"
            initial="hidden"
            animate="visible"
            variants={staggerContainer}
          >
            <motion.div variants={fadeIn} className="mb-8">
              <img
                src="https://ictapro.b-cdn.net/ChatGPT%20Image%202026%E5%B9%B45%E6%9C%8829%E6%97%A5%20%E4%B8%8B%E5%8D%8807_57_03.png"
                alt="雲停駐 Notion 系統設計｜初階工作坊 課程橫幅"
                className="w-full h-auto rounded-3xl shadow-xl border border-border"
              />
            </motion.div>
            <motion.div variants={fadeIn} className="inline-flex items-center rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-sm font-medium text-primary mb-4">
              Notion 系統設計｜初階工作坊
            </motion.div>
            <motion.h1 variants={fadeIn} className="text-4xl md:text-6xl lg:text-7xl font-serif font-semibold leading-[1.15] text-foreground tracking-tight">
              從混亂到清晰的<br className="hidden md:block"/>三小時實作旅程
            </motion.h1>
            <motion.p variants={fadeIn} className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed">
              資訊散落各地、專案多頭燒？這是一堂帶你建立個人專屬系統的工作坊，從核心邏輯到實作，找回生活的掌控感。
            </motion.p>
            <motion.div variants={fadeIn} className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-8">
              <Button size="lg" className="w-full sm:w-auto rounded-full px-8 h-14 text-base shadow-lg shadow-primary/20 hover:shadow-xl hover:shadow-primary/30 transition-all hover:-translate-y-0.5" onClick={() => document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' })}>
                立即報名工作坊
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
              <Button size="lg" variant="outline" className="w-full sm:w-auto rounded-full px-8 h-14 text-base bg-background/50 backdrop-blur" onClick={() => document.getElementById('details')?.scrollIntoView({ behavior: 'smooth' })}>
                了解課程詳情
              </Button>
            </motion.div>
          </motion.div>
        </section>

        {/* 2. Pain Points */}
        <section className="py-24 bg-foreground text-background">
          <motion.div 
            className="max-w-5xl mx-auto px-6"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={staggerContainer}
          >
            <div className="grid md:grid-cols-2 gap-16 items-center">
              <motion.div variants={fadeIn} className="space-y-6">
                <h2 className="text-3xl md:text-4xl font-serif font-medium leading-tight">你是否也面臨這些困境？</h2>
                <p className="text-background/70 text-lg leading-relaxed">工具換了又換，效率卻沒有提升。每天忙碌，卻感覺原地踏步。</p>
              </motion.div>
              <motion.div variants={fadeIn} className="space-y-4">
                {[
                  "資訊散落在各種軟體、筆記到處都是",
                  "手上專案很多，卻說不清楚現在最重要的是什麼",
                  "每天都很忙，卻講不出自己到底在忙什麼",
                  "試過 Notion，但越用越亂、最後放棄"
                ].map((pain, i) => (
                  <div key={i} className="flex items-start gap-4 p-4 rounded-2xl bg-background/5 border border-background/10">
                    <XCircle className="w-6 h-6 text-red-400 shrink-0 mt-0.5" />
                    <p className="text-background/90 text-lg">{pain}</p>
                  </div>
                ))}
              </motion.div>
            </div>
          </motion.div>
        </section>

        {/* 3. Outcomes */}
        <section className="py-32 px-6">
          <motion.div 
            className="max-w-5xl mx-auto"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={staggerContainer}
          >
            <motion.div variants={fadeIn} className="text-center mb-16 space-y-4">
              <h2 className="text-3xl md:text-4xl font-serif font-semibold text-foreground">你會帶走的學習成果</h2>
              <p className="text-lg text-muted-foreground">不只是學習軟體操作，而是建立一套能伴隨你成長的思維系統。</p>
            </motion.div>

            <div className="grid sm:grid-cols-2 gap-6">
              {[
                { title: "理解核心邏輯", desc: "理解 Notion 的核心操作與背後的系統邏輯，不再死背功能。" },
                { title: "三層架構建立", desc: "建立「專案 — 任務 — 靈感」三層架構，將複雜資訊歸位。" },
                { title: "專屬工作流", desc: "設計屬於自己的工作流頁面，打造每天打開就能開始做事的儀表板。" },
                { title: "持續優化能力", desc: "具備持續優化系統的能力，讓系統隨著你的生活階段彈性調整。" }
              ].map((outcome, i) => (
                <motion.div key={i} variants={fadeIn} className="p-8 rounded-3xl bg-card border border-border shadow-sm hover:shadow-md transition-shadow">
                  <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mb-6">
                    <CheckCircle2 className="w-6 h-6 text-primary" />
                  </div>
                  <h3 className="text-xl font-semibold mb-3">{outcome.title}</h3>
                  <p className="text-muted-foreground leading-relaxed">{outcome.desc}</p>
                </motion.div>
              ))}
            </div>
          </motion.div>
        </section>

        {/* 4. Target Audience */}
        <section className="py-24 bg-secondary/50 px-6 border-y border-border/50">
          <motion.div 
            className="max-w-5xl mx-auto"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={staggerContainer}
          >
            <div className="grid md:grid-cols-2 gap-8">
              <motion.div variants={fadeIn} className="p-10 rounded-3xl bg-card shadow-sm border border-primary/20 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-bl-full -z-10"></div>
                <h3 className="text-2xl font-serif font-semibold mb-6 flex items-center gap-3">
                  <div className="w-2 h-8 bg-primary rounded-full"></div>
                  適合誰來
                </h3>
                <ul className="space-y-4">
                  {["教育工作者", "內容創作者", "自由接案者", "活動企劃", "想建立長期系統的人", "Notion 小白"].map((item, i) => (
                    <li key={i} className="flex items-center gap-3 text-lg text-card-foreground/80">
                      <div className="w-1.5 h-1.5 rounded-full bg-primary/60 shrink-0"></div>
                      {item}
                    </li>
                  ))}
                </ul>
              </motion.div>

              <motion.div variants={fadeIn} className="p-10 rounded-3xl bg-card shadow-sm border border-border relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-muted rounded-bl-full -z-10"></div>
                <h3 className="text-2xl font-serif font-semibold mb-6 flex items-center gap-3">
                  <div className="w-2 h-8 bg-muted-foreground/30 rounded-full"></div>
                  不適合誰
                </h3>
                <ul className="space-y-4">
                  {["只想買現成模板而不想思考的人", "只想複製別人架構的人", "不願意動手實作的人", "已經熟悉 Notion 進階用法的人"].map((item, i) => (
                    <li key={i} className="flex items-start gap-3 text-lg text-card-foreground/70">
                      <div className="w-1.5 h-1.5 rounded-full bg-muted-foreground/40 shrink-0 mt-2.5"></div>
                      <span className="leading-snug">{item}</span>
                    </li>
                  ))}
                </ul>
              </motion.div>
            </div>
          </motion.div>
        </section>

        {/* 5. Workshop Details & Pricing */}
        <section id="details" className="py-32 px-6">
          <motion.div 
            className="max-w-4xl mx-auto"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={staggerContainer}
          >
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-serif font-semibold text-foreground mb-4">工作坊資訊</h2>
              <p className="text-lg text-muted-foreground">小班制實作教學，確保每位學員都能獲得充分指導。</p>
            </div>

            <div className="grid md:grid-cols-2 gap-12">
              <motion.div variants={fadeIn} className="space-y-8">
                <div className="flex items-start gap-5">
                  <div className="w-12 h-12 rounded-2xl bg-secondary flex items-center justify-center shrink-0">
                    <Calendar className="w-5 h-5 text-foreground" />
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-1">時間</h4>
                    <p className="text-xl font-medium">2026/03/29（日）</p>
                    <p className="text-foreground/80 mt-1">14:00–17:00（共三小時）</p>
                  </div>
                </div>

                <div className="flex items-start gap-5">
                  <div className="w-12 h-12 rounded-2xl bg-secondary flex items-center justify-center shrink-0">
                    <MapPin className="w-5 h-5 text-foreground" />
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-1">上課方式</h4>
                    <p className="text-xl font-medium">線上課程</p>
                    <p className="text-foreground/80 mt-1">全程線上進行，共三小時</p>
                  </div>
                </div>

                <div className="flex items-start gap-5">
                  <div className="w-12 h-12 rounded-2xl bg-secondary flex items-center justify-center shrink-0">
                    <Users className="w-5 h-5 text-foreground" />
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-1">名額</h4>
                    <p className="text-xl font-medium">小班制</p>
                    <p className="text-foreground/80 mt-1">5 人開班、10 人滿班</p>
                  </div>
                </div>

                <div className="flex items-start gap-5">
                  <div className="w-12 h-12 rounded-2xl bg-secondary flex items-center justify-center shrink-0">
                    <Laptop className="w-5 h-5 text-foreground" />
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-1">備註</h4>
                    <p className="text-xl font-medium">需自備筆電</p>
                  </div>
                </div>
              </motion.div>

              <motion.div id="pricing" variants={fadeIn} className="p-8 rounded-3xl bg-foreground text-background shadow-xl flex flex-col justify-between relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-primary/20 rounded-full blur-3xl -z-10 translate-x-1/3 -translate-y-1/3"></div>
                
                <div>
                  <div className="inline-flex rounded-full border border-background/20 bg-background/10 px-3 py-1 text-sm mb-8">
                    報名截止：2026/03/26
                  </div>
                  <div className="space-y-2 mb-8">
                    <p className="text-background/60 line-through text-lg">原價 US$399</p>
                    <div className="flex items-baseline gap-2">
                      <span className="text-5xl font-bold tracking-tight">US$99</span>
                      <span className="text-background/60">/人</span>
                    </div>
                    <p className="text-sm text-primary/80 mt-2">2026 第一場優惠價（恕不開立發票）</p>
                  </div>
                </div>

                <div className="space-y-4">
                  <Button className="w-full h-14 text-lg rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg transition-transform hover:-translate-y-0.5">
                    <a href="#" className="w-full h-full flex items-center justify-center">立即報名工作坊</a>
                  </Button>
                  <p className="text-center text-sm text-background/50">點擊跳轉至報名表單</p>
                </div>
              </motion.div>
            </div>
          </motion.div>
        </section>

        {/* 6. Instructor */}
        <section className="py-24 bg-card border-y border-border px-6">
          <motion.div 
            className="max-w-3xl mx-auto flex flex-col md:flex-row items-center gap-12"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={staggerContainer}
          >
            <motion.div variants={fadeIn} className="w-48 h-48 rounded-full overflow-hidden shrink-0 border-8 border-background shadow-xl">
              <img
                src="https://ictapro.b-cdn.net/63150a94-282a-4a0f-a9d5-87a285f0bffc.webp"
                alt="講師雲停"
                className="w-full h-full object-cover"
              />
            </motion.div>
            <motion.div variants={fadeIn} className="text-center md:text-left space-y-4">
              <h4 className="text-sm font-semibold text-primary uppercase tracking-wider">講師介紹</h4>
              <h2 className="text-3xl font-serif font-semibold">雲停</h2>
              <p className="text-lg text-foreground/80 leading-relaxed">
                教育設計師 ／ 繪本故事家 ／ 自由創作者
              </p>
              <p className="text-muted-foreground leading-relaxed">
                擅長將複雜的資訊結構化，透過設計思考與說故事的能力，幫助學員從混亂中理出頭緒，打造專屬的清晰生活系統。
              </p>
            </motion.div>
          </motion.div>
        </section>

        {/* 7. FAQ & Policies */}
        <section className="py-32 px-6">
          <motion.div 
            className="max-w-3xl mx-auto space-y-20"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={staggerContainer}
          >
            <motion.div variants={fadeIn}>
              <h2 className="text-3xl font-serif font-semibold mb-8 text-center">常見問題</h2>
              <Accordion type="single" collapsible className="w-full">
                <AccordionItem value="item-1" className="border-border">
                  <AccordionTrigger className="text-lg font-medium hover:text-primary transition-colors">沒用過 Notion 可以參加嗎？</AccordionTrigger>
                  <AccordionContent className="text-muted-foreground text-base leading-relaxed">
                    可以，課程從最基礎的系統邏輯開始，會帶你一步步理解核心操作。
                  </AccordionContent>
                </AccordionItem>
                <AccordionItem value="item-2" className="border-border">
                  <AccordionTrigger className="text-lg font-medium hover:text-primary transition-colors">上完課就能完全掌握嗎？</AccordionTrigger>
                  <AccordionContent className="text-muted-foreground text-base leading-relaxed">
                    你會理解整體架構並建置出雛形，但系統需要時間適應，仍需要後續自己練習與調整。
                  </AccordionContent>
                </AccordionItem>
                <AccordionItem value="item-3" className="border-border">
                  <AccordionTrigger className="text-lg font-medium hover:text-primary transition-colors">之後有進階班嗎？</AccordionTrigger>
                  <AccordionContent className="text-muted-foreground text-base leading-relaxed">
                    建議先實際使用一段時間，讓系統融入日常，再評估是否需要進階功能。
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </motion.div>

            <motion.div variants={fadeIn} className="p-8 rounded-3xl bg-secondary/50 border border-border">
              <h3 className="text-xl font-serif font-semibold mb-6 flex items-center gap-2">
                取消與退費機制
              </h3>
              <ul className="space-y-4 text-muted-foreground">
                <li className="flex gap-4"><div className="w-1.5 h-1.5 rounded-full bg-foreground/30 shrink-0 mt-2"></div><p><strong>開課 7 天前取消：</strong>全額退費（扣除金流手續費），或保留一次轉場名額</p></li>
                <li className="flex gap-4"><div className="w-1.5 h-1.5 rounded-full bg-foreground/30 shrink-0 mt-2"></div><p><strong>開課前 3–7 天取消：</strong>僅能保留至下一場</p></li>
                <li className="flex gap-4"><div className="w-1.5 h-1.5 rounded-full bg-foreground/30 shrink-0 mt-2"></div><p><strong>開課前 3 天內或未出席：</strong>恕不退費</p></li>
                <li className="flex gap-4"><div className="w-1.5 h-1.5 rounded-full bg-foreground/30 shrink-0 mt-2"></div><p><strong>因人數不足無法開課：</strong>全額退費或轉至下一場</p></li>
              </ul>
            </motion.div>

          </motion.div>
        </section>

        {/* 8. Bottom CTA */}
        <section className="py-24 px-6 bg-primary text-primary-foreground text-center">
          <motion.div 
            className="max-w-2xl mx-auto space-y-8"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fadeIn}
          >
            <h2 className="text-3xl md:text-4xl font-serif font-medium">準備好找回清晰的生活了嗎？</h2>
            <p className="text-primary-foreground/80 text-lg">保留三個小時給自己，打造專屬的數位大腦。</p>
            <div className="flex flex-col sm:flex-row justify-center gap-4 pt-4">
              <Button size="lg" variant="secondary" className="rounded-full px-8 h-14 text-base text-primary font-medium hover:-translate-y-0.5 transition-transform">
                <a href="#" className="w-full h-full flex items-center justify-center">立即報名工作坊</a>
              </Button>
            </div>
          </motion.div>
        </section>
      </main>

      {/* Footer */}
      <footer className="py-12 text-center text-muted-foreground border-t border-border">
        <div className="max-w-5xl mx-auto px-6 space-y-8">
          <div className="flex flex-col sm:flex-row justify-center gap-6 text-sm">
            <a href="#" className="hover:text-foreground transition-colors underline underline-offset-4 decoration-border">預約 Notion 服務諮詢</a>
            <span className="hidden sm:inline text-border">|</span>
            <a href="#" className="hover:text-foreground transition-colors underline underline-offset-4 decoration-border">一對一教學／客製化頁面諮詢</a>
          </div>
          <p className="text-sm">© 2026 雲停駐. All rights reserved.</p>
        </div>
      </footer>

    </div>
  );
}
