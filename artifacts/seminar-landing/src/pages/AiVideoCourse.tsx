import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Play,
  Globe,
  Sparkles,
  Zap,
  Layers,
  Image as ImageIcon,
  Award,
  CheckCircle,
  Eye,
  EyeOff,
  ShoppingCart,
  ArrowRight,
  ShieldCheck,
  Loader2,
  CreditCard,
  Banknote,
  X,
  MessageCircle,
  Users,
  GraduationCap,
  BookOpen,
} from "lucide-react";
import { CONTRACT_VERSION } from "../components/PurchaseAgreement";
import { Footer } from "../components/Footer";

const LINE_URL = "https://lin.ee/xTi1XBz";
const VIMEO_ID = "";

const COUNTRY_CODES = [
  { code: "+886", label: "🇹🇼 +886" },
  { code: "+852", label: "🇭🇰 +852" },
  { code: "+60", label: "🇲🇾 +60" },
  { code: "+65", label: "🇸🇬 +65" },
  { code: "+86", label: "🇨🇳 +86" },
  { code: "+853", label: "🇲🇴 +853" },
  { code: "+1", label: "🇺🇸 +1" },
  { code: "+81", label: "🇯🇵 +81" },
];

const HIGHLIGHTS = [
  { icon: Sparkles, title: "實例拆解", desc: "揭秘商用 AI 影片的成功案例與工作流" },
  { icon: Zap, title: "極簡流程", desc: "拒絕複雜，只教最快、最精準的製作步驟" },
  { icon: Layers, title: "強大黑科技", desc: "突破難關，實現「人物一致性」深度綁定" },
  { icon: ImageIcon, title: "風格進化", desc: "從寫實到動漫，隨心轉換多元風格" },
];

const AWARDS = [
  "Bouquet wiz AI MV 冠軍",
  "愛奇藝「與AI共生」短片大賽 三等獎",
  "台北生成藝術節 第三名",
];

const CURRICULUM = [
  { num: "01", title: "從零到一！AI 影像體驗與工具介紹", desc: "建立基礎認知，認識業界最高效的 AI 影音工具組合" },
  { num: "02", title: "黃金三秒的秘密", desc: "廣告分鏡與基礎運鏡，抓住觀眾注意力的關鍵技術" },
  { num: "03", title: "打造虛擬代言人", desc: "建立品牌人設與動態表現，創造專屬虛擬形象" },
  { num: "04", title: "商品置入的魔法", desc: "局部重繪與場景替換，無痕完成商品融入畫面" },
  { num: "05", title: "品牌視覺大改造", desc: "風格轉換與節慶行銷，輕鬆切換多元視覺風格" },
  { num: "06", title: "轉換的說服之聲", desc: "廣告口白與 CTA 設計，提升轉換率的聲音技術" },
  { num: "07", title: "產品的視覺震撼", desc: "物理模擬與特效動態，打造高質感商品鏡頭" },
  { num: "08", title: "牽動消費的節奏", desc: "廣告配樂與聲音商標，建立品牌聽覺記憶" },
  { num: "09", title: "商用多畫面拼圖", desc: "多工具複合實戰，整合各家 AI 工具的完整流程" },
  { num: "10", title: "你的第一支 AI 商業短影音", desc: "從構思到成品，產出能立即發布的商業作品" },
];

export default function AiVideoCourse() {
  const formRef = useRef<HTMLDivElement>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [countryCode, setCountryCode] = useState("+886");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showPaymentModal, setShowPaymentModal] = useState(false);

  useEffect(() => {
    if (typeof window.fbq === "function") {
      window.fbq("track", "ViewContent", {
        content_name: "AI 影音實戰直播課",
        currency: "TWD",
        value: 5980,
      });
    }
  }, []);

  function scrollToForm() {
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function validateForm(): string | null {
    if (!name.trim() || !email.trim() || !phone.trim() || !password) {
      return "請填寫所有欄位";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "請填寫有效的 Email";
    if (password.length < 6) return "密碼至少需要 6 個字元";
    if (!agreed) return "請先勾選同意購課條款";
    return null;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const err = validateForm();
    if (err) {
      setError(err);
      return;
    }
    setShowPaymentModal(true);
  }

  async function handleEcpayInstallmentPay(months: 3 | 6) {
    setShowPaymentModal(false);
    setError("");
    setLoading(true);
    try {
      const fullPhone = `${countryCode}${phone.trim().replace(/^0+/, "")}`;
      const res = await fetch("/api/ecpay/installment-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: fullPhone,
          password,
          plan: "ai-video",
          installment: months,
          contractVersion: CONTRACT_VERSION,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "建立綠界分期付款失敗");
        setLoading(false);
        return;
      }
      if (typeof window.fbq === "function") {
        window.fbq("track", "AddPaymentInfo", {
          content_name: "AI 影音實戰 10 堂課",
          currency: "TWD",
          value: 5980,
        });
      }
      const { apiUrl, params } = data as { apiUrl: string; params: Record<string, string> };
      const form = document.createElement("form");
      form.method = "POST";
      form.action = apiUrl;
      form.acceptCharset = "UTF-8";
      form.style.display = "none";
      for (const [k, v] of Object.entries(params)) {
        const input = document.createElement("input");
        input.type = "hidden";
        input.name = k;
        input.value = String(v ?? "");
        form.appendChild(input);
      }
      document.body.appendChild(form);
      form.submit();
    } catch {
      setError("網路錯誤，請稍後再試");
      setLoading(false);
    }
  }

  async function handleStripePay() {
    setShowPaymentModal(false);
    setError("");
    setLoading(true);
    try {
      const fullPhone = `${countryCode}${phone.trim().replace(/^0+/, "")}`;
      const res = await fetch("/api/stripe/landing-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: fullPhone,
          password,
          plan: "ai-video",
          contractVersion: CONTRACT_VERSION,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "建立付款連結失敗");
        return;
      }
      if (typeof window.fbq === "function") {
        window.fbq("track", "AddPaymentInfo", {
          content_name: "AI 影音實戰直播課",
          currency: "TWD",
          value: 5980,
        });
      }
      if (data.url) window.location.href = data.url;
    } catch {
      setError("網路錯誤，請稍後再試");
    } finally {
      setLoading(false);
    }
  }

  function goToLine() {
    setShowPaymentModal(false);
    window.open(LINE_URL, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/30">
      {/* Hero */}
      <section className="relative pt-12 pb-10 sm:pt-16 sm:pb-14 bg-gradient-to-b from-primary/5 via-background to-background overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-[700px] bg-primary/10 rounded-full blur-[150px] pointer-events-none" />
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-[1400px] relative">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-center mb-8"
          >
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-bold mb-4">
              <Play className="w-3.5 h-3.5" />
              AI 大學｜10 堂完整課程（直播 + 錄播）
            </div>
            <h1 className="text-3xl md:text-5xl font-black mb-3 leading-tight">
              AI 影音實戰：
              <br className="md:hidden" />
              <span className="bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-transparent">
                從零打造高質感商業影片
              </span>
            </h1>
            <p className="text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto">
              AI 產圖已經不夠看，如何讓人物「聽話」動起來，甚至保持長相一致？
              <br className="hidden sm:block" />
              業界最高效的商用 AI 影音工作流，一次學會。
            </p>
          </motion.div>

          {/* Video / placeholder */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.15 }}
            className="rounded-2xl overflow-hidden shadow-2xl shadow-primary/20 border-4 border-primary/40 ring-4 ring-primary/10 bg-black mx-auto max-w-4xl"
          >
            <div style={{ padding: "56.25% 0 0 0", position: "relative" }}>
              {VIMEO_ID ? (
                <iframe
                  src={`https://player.vimeo.com/video/${VIMEO_ID}?badge=0&autopause=0&playsinline=1&dnt=1`}
                  allow="autoplay; fullscreen; picture-in-picture; encrypted-media; clipboard-write"
                  allowFullScreen
                  style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%" }}
                  title="AI 影音實戰課程預告"
                />
              ) : (
                <div
                  style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%" }}
                  className="flex flex-col items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white text-center px-6"
                >
                  <Play className="w-12 h-12 sm:w-16 sm:h-16 text-primary/80 mb-3" />
                  <p className="text-base sm:text-lg font-bold">課程預告影片即將上線</p>
                  <p className="text-xs sm:text-sm text-white/60 mt-1">10 堂課完整解鎖商業 AI 影音工作流</p>
                </div>
              )}
            </div>
          </motion.div>

          {/* Course Format */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.25 }}
            className="mt-6 mx-auto max-w-3xl grid grid-cols-1 sm:grid-cols-2 gap-3"
          >
            <div className="flex items-center gap-3 px-5 py-4 rounded-2xl bg-card border-2 border-primary/30">
              <BookOpen className="w-6 h-6 text-primary shrink-0" />
              <div>
                <p className="text-xs text-muted-foreground">課程形式</p>
                <p className="text-sm sm:text-base font-bold">10 堂完整課程</p>
                <p className="text-xs text-muted-foreground">直播 + 錄播 · 可重複觀看</p>
              </div>
            </div>
            <div className="flex items-center gap-3 px-5 py-4 rounded-2xl bg-card border-2 border-accent/30">
              <Globe className="w-6 h-6 text-accent shrink-0" />
              <div>
                <p className="text-xs text-muted-foreground">上課方式</p>
                <p className="text-sm sm:text-base font-bold">線上學習</p>
                <p className="text-xs text-muted-foreground">付款後寄送開課通知與專屬連結</p>
              </div>
            </div>
          </motion.div>

          <div className="text-center mt-7">
            <button
              type="button"
              onClick={scrollToForm}
              className="group inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl font-black text-base sm:text-lg bg-gradient-to-r from-primary to-accent text-white shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 transition-all hover:-translate-y-0.5"
            >
              <ShoppingCart className="w-5 h-5" />
              立即報名 NT$ 5,980
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </button>
            <p className="text-xs text-muted-foreground mt-3">
              <span className="line-through">原價 NT$ 36,900</span>
              <span className="ml-2 inline-block px-2 py-0.5 rounded bg-red-500/10 text-red-500 font-bold">
                AI 大學優惠價 · 省 NT$ 30,920
              </span>
            </p>
          </div>
        </div>
      </section>

      {/* Course Highlights */}
      <section className="py-14 sm:py-20 bg-muted/20">
        <div className="container mx-auto px-4 max-w-6xl">
          <div className="text-center mb-10">
            <p className="text-sm font-bold text-primary mb-2">課程精華搶先看</p>
            <h2 className="text-2xl sm:text-4xl font-black">
              不只理論，更是<span className="text-primary">能直接變現</span>的影音技術
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {HIGHLIGHTS.map((h) => (
              <motion.div
                key={h.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5 }}
                className="p-6 rounded-2xl bg-card border border-border hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5 transition-all"
              >
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center mb-4">
                  <h.icon className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-lg font-bold mb-1.5">{h.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{h.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Curriculum */}
      <section className="py-14 sm:py-20">
        <div className="container mx-auto px-4 max-w-5xl">
          <div className="text-center mb-10">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-bold mb-3">
              <BookOpen className="w-3.5 h-3.5" />
              10 堂課完整大綱
            </div>
            <h2 className="text-2xl sm:text-4xl font-black mb-2">
              從工具入門到<span className="text-primary">商業變現</span>
            </h2>
            <p className="text-sm text-muted-foreground">每堂課都對應一個可實際商用的場景</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {CURRICULUM.map((c, i) => (
              <motion.div
                key={c.num}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-50px" }}
                transition={{ duration: 0.4, delay: (i % 2) * 0.1 }}
                className="group relative flex gap-4 p-5 rounded-2xl bg-card border border-border hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5 transition-all"
              >
                <div className="shrink-0">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center text-white font-black text-base shadow-lg shadow-primary/20">
                    {c.num}
                  </div>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold text-primary mb-1">第 {parseInt(c.num, 10)} 堂</div>
                  <h3 className="text-base sm:text-lg font-bold leading-snug mb-1.5">{c.title}</h3>
                  <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">{c.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>

          <div className="text-center mt-10">
            <button
              type="button"
              onClick={scrollToForm}
              className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl font-black text-sm sm:text-base bg-gradient-to-r from-primary to-accent text-white shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 transition-all hover:-translate-y-0.5"
            >
              <ShoppingCart className="w-5 h-5" />
              立即報名 NT$ 5,980
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      </section>

      {/* Instructor */}
      <section className="py-14 sm:py-20">
        <div className="container mx-auto px-4 max-w-4xl">
          <div className="text-center mb-8">
            <p className="text-sm font-bold text-primary mb-2">講師介紹</p>
            <h2 className="text-2xl sm:text-4xl font-black">黃宏瑞 老師</h2>
          </div>
          <div className="rounded-3xl bg-gradient-to-br from-primary/5 via-card to-accent/5 border-2 border-primary/20 p-7 sm:p-10">
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
              <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center shrink-0 shadow-xl">
                <GraduationCap className="w-14 h-14 text-white" />
              </div>
              <div className="flex-1 text-center sm:text-left">
                <h3 className="text-xl sm:text-2xl font-black mb-2">黃宏瑞</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  日本東京大學碩士 · 幻詠資訊 AI 內容負責人
                  <br />
                  AI 影音競賽獲獎常客 · 資深 AI 導入顧問
                </p>
                <div className="space-y-2">
                  <p className="text-sm font-bold flex items-center justify-center sm:justify-start gap-2 mb-2">
                    <Award className="w-4 h-4 text-yellow-500" />
                    獲獎紀錄
                  </p>
                  <ul className="space-y-1.5">
                    {AWARDS.map((a) => (
                      <li key={a} className="flex items-start gap-2 text-sm">
                        <CheckCircle className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                        <span>{a}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Limited Promo Banner */}
      <section className="py-8">
        <div className="container mx-auto px-4 max-w-4xl">
          <div className="rounded-2xl bg-gradient-to-r from-orange-500/10 via-red-500/10 to-orange-500/10 border-2 border-orange-500/40 p-5 sm:p-6 text-center">
            <div className="inline-flex items-center gap-2 mb-2">
              <Users className="w-5 h-5 text-orange-600" />
              <p className="text-sm font-bold text-orange-700 dark:text-orange-400">AI 大學限定優惠</p>
            </div>
            <p className="text-base sm:text-lg font-bold">
              原價 NT$ 36,900 · 學員專屬優惠價 NT$ 5,980
            </p>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1">
              名額有限，售完即恢復原價
            </p>
          </div>
        </div>
      </section>

      {/* Form */}
      <section ref={formRef} className="py-14 sm:py-20 bg-gradient-to-b from-background to-muted/30 scroll-mt-4">
        <div className="container mx-auto px-4 max-w-2xl">
          <div className="text-center mb-8">
            <h2 className="text-2xl sm:text-4xl font-black mb-2">立即報名</h2>
            <p className="text-sm text-muted-foreground">填寫資料 → 選擇付款方式 → 完成報名</p>
          </div>

          <div className="rounded-3xl border-2 border-primary/40 bg-card p-6 sm:p-8 shadow-xl shadow-primary/5">
            {/* Price Display */}
            <div className="text-center mb-6 pb-6 border-b border-border">
              <p className="text-sm text-muted-foreground line-through mb-1">
                原價 NT$ 36,900
              </p>
              <div className="flex items-baseline justify-center gap-1.5">
                <span className="text-sm text-muted-foreground">AI 大學優惠價</span>
                <span className="text-5xl font-black bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
                  5,980
                </span>
                <span className="text-base text-muted-foreground">TWD</span>
              </div>
              <div className="inline-block mt-2 px-3 py-1 rounded-full bg-red-500/10 text-red-500 text-xs font-bold">
                省 NT$ 30,920
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1.5">姓名</label>
                <input
                  type="text"
                  placeholder="例：王小明"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1.5">Email</label>
                <input
                  type="email"
                  placeholder="例：you@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1.5">手機號碼</label>
                <div className="flex gap-2">
                  <select
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    className="px-3 py-3 rounded-xl border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm shrink-0 w-[110px]"
                  >
                    {COUNTRY_CODES.map((c) => (
                      <option key={c.code} value={c.code}>{c.label}</option>
                    ))}
                  </select>
                  <input
                    type="tel"
                    placeholder="例：912345678"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="flex-1 px-4 py-3 rounded-xl border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1.5">設定登入密碼</label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    placeholder="至少 6 個字元"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm pr-12"
                    required
                    minLength={6}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-xs text-muted-foreground mt-1">付款後將寄送開課通知與課程觀看連結至此 Email</p>
              </div>

              <label className="flex items-start gap-2 cursor-pointer select-none px-3 py-2.5 rounded-xl bg-muted/30">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-border text-primary focus:ring-primary/50 cursor-pointer shrink-0"
                />
                <span className="text-xs text-muted-foreground">
                  我已閱讀並同意
                  <a href="/terms" target="_blank" className="text-primary underline mx-1">服務條款</a>
                  與
                  <a href="/privacy" target="_blank" className="text-primary underline mx-1">隱私政策</a>
                  ，並了解本課程為線上直播，付款後恕不退費。
                </span>
              </label>

              {error && (
                <div className="rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-3 text-sm text-red-600">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-4 rounded-xl font-black text-base bg-gradient-to-r from-primary to-accent text-white shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <>
                    <ShoppingCart className="w-5 h-5" />
                    下一步 · 選擇付款方式
                  </>
                )}
              </button>

              <div className="flex items-center gap-2 text-xs text-muted-foreground justify-center">
                <ShieldCheck className="w-4 h-4 text-primary" />
                Stripe 加密安全付款 · 全球可購買
              </div>
            </form>
          </div>
        </div>
      </section>

      <Footer />

      {/* Payment Modal */}
      <AnimatePresence>
        {showPaymentModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4"
            onClick={() => setShowPaymentModal(false)}
          >
            <motion.div
              initial={{ y: 30, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 30, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-md bg-background rounded-t-3xl sm:rounded-3xl border border-border shadow-2xl max-h-[92vh] overflow-y-auto"
            >
              <div className="sticky top-0 bg-background/95 backdrop-blur border-b border-border px-5 py-4 flex items-center justify-between">
                <h3 className="text-lg font-black">選擇付款方式</h3>
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className="w-8 h-8 rounded-full hover:bg-muted flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-3">
                <button
                  type="button"
                  onClick={handleStripePay}
                  className="w-full flex items-center gap-3 p-4 rounded-2xl bg-gradient-to-r from-primary to-accent text-white font-bold hover:shadow-lg hover:shadow-primary/30 transition-all"
                >
                  <CreditCard className="w-6 h-6 shrink-0" />
                  <div className="flex-1 text-left">
                    <p className="text-base">① Stripe 信用卡一次付清</p>
                    <p className="text-xs text-white/80 font-normal">立即跳轉付款，付款後寄送開課通知</p>
                  </div>
                  <ArrowRight className="w-5 h-5 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={goToLine}
                  className="w-full flex items-center gap-3 p-4 rounded-2xl bg-card border-2 border-border hover:border-primary/40 transition-all"
                >
                  <Banknote className="w-6 h-6 text-primary shrink-0" />
                  <div className="flex-1 text-left">
                    <p className="text-base font-bold">② 和潤現金分期</p>
                    <p className="text-xs text-muted-foreground font-normal">透過 LINE 客服協助申請</p>
                  </div>
                  <MessageCircle className="w-5 h-5 text-[#06C755] shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => handleEcpayInstallmentPay(3)}
                  className="w-full flex items-center gap-3 p-4 rounded-2xl bg-card border-2 border-blue-500/40 hover:border-blue-500 hover:bg-blue-500/5 transition-all"
                >
                  <CreditCard className="w-6 h-6 text-blue-600 shrink-0" />
                  <div className="flex-1 text-left">
                    <p className="text-base font-bold">③ 綠界信用卡分 3 期</p>
                    <p className="text-xs text-muted-foreground font-normal">線上即時刷卡，分 3 期付款</p>
                  </div>
                  <ArrowRight className="w-5 h-5 text-blue-600 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => handleEcpayInstallmentPay(6)}
                  className="w-full flex items-center gap-3 p-4 rounded-2xl bg-card border-2 border-indigo-500/40 hover:border-indigo-500 hover:bg-indigo-500/5 transition-all"
                >
                  <CreditCard className="w-6 h-6 text-indigo-600 shrink-0" />
                  <div className="flex-1 text-left">
                    <p className="text-base font-bold">④ 綠界信用卡分 6 期</p>
                    <p className="text-xs text-muted-foreground font-normal">線上即時刷卡，分 6 期付款</p>
                  </div>
                  <ArrowRight className="w-5 h-5 text-indigo-600 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={goToLine}
                  className="w-full flex items-center gap-3 p-4 rounded-2xl bg-card border-2 border-border hover:border-primary/40 transition-all"
                >
                  <Sparkles className="w-6 h-6 text-primary shrink-0" />
                  <div className="flex-1 text-left">
                    <p className="text-base font-bold">⑤ 其他支付方式</p>
                    <p className="text-xs text-muted-foreground font-normal">微信、支付寶等請洽 LINE 客服</p>
                  </div>
                  <MessageCircle className="w-5 h-5 text-[#06C755] shrink-0" />
                </button>

                <p className="text-xs text-muted-foreground text-center pt-2">
                  Stripe 為即時付款，其他付款方式皆透過 LINE 客服 1 對 1 協助
                </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
