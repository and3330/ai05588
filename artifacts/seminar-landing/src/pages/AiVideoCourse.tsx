import { useEffect, useState } from "react";
import { useLocation } from "wouter";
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
  ShoppingCart,
  ArrowRight,
  Loader2,
  Users,
  GraduationCap,
  BookOpen,
  Clock,
  Flame,
  Check,
  Info,
  X,
  ExternalLink,
  ChevronDown,
  HelpCircle,
} from "lucide-react";
import { Footer } from "../components/Footer";
import { Navbar } from "../components/Navbar";
import testimonialChat1 from "@assets/655862997_27244875598435461_2441728370457969401_n_1779182087221.jpg";

const VIMEO_ID = "1206405553";
const VIDEO_COVER_URL =
  "https://ictapro.b-cdn.net/ChatGPT%20Image%202026%E5%B9%B45%E6%9C%8819%E6%97%A5%20%E4%B8%8B%E5%8D%8804_02_30.png";

const HIGHLIGHTS: {
  icon: typeof Sparkles;
  metric: string;
  metricLabel: string;
  title: string;
  desc: string;
  tag: string;
  gradient: string;
}[] = [
  {
    icon: Zap,
    metric: "30",
    metricLabel: "分鐘",
    tag: "從腳本到成片",
    title: "極簡工作流，速度比同行快 10 倍",
    desc: "拒絕複雜！直接複製老師打磨上百次的「黃金 SOP」，30 分鐘就能產出一支可上架的商用 AI 影片。",
    gradient: "from-orange-500/20 to-yellow-500/10",
  },
  {
    icon: Layers,
    metric: "100%",
    metricLabel: "角色一致",
    tag: "業界最痛的技術門檻",
    title: "獨家黑科技：人物一致性深度綁定",
    desc: "別人做 AI 影片人臉每幀都變？老師教你用獨家綁定法，讓主角從頭到尾都是同一個人，廣告、長片都能用。",
    gradient: "from-primary/20 to-accent/10",
  },
  {
    icon: ImageIcon,
    metric: "8+",
    metricLabel: "影音風格",
    tag: "一套課程吃下所有風格",
    title: "寫實、動漫、電影級分鏡隨心切換",
    desc: "從電影級寫實廣告、日系動漫、3D 動畫到爆款 Shorts，全部都能產，接案範圍直接擴大 8 倍。",
    gradient: "from-purple-500/20 to-pink-500/10",
  },
  {
    icon: Sparkles,
    metric: "NT$ 0",
    metricLabel: "額外成本",
    tag: "馬上能變現的真本事",
    title: "拆解真實商用案例 + 完整變現工作流",
    desc: "老師親自拆解愛奇藝得獎作品與企業內訓案例，包含報價、交付、客戶溝通完整流程，學完即可開單接案。",
    gradient: "from-emerald-500/20 to-teal-500/10",
  },
];

const LESSONS: {
  num: number;
  theme: string;
  title: string;
  desc: string;
  tools: string[];
}[] = [
  {
    num: 1,
    theme: "從零到一",
    title: "環境設定與文字生成影片",
    desc: "一開始就教你用 Claude Code 安裝 Skill，並實際帶著你用 Skill 快速完成提示詞撰寫，進行 Seedance2 的影片生成。",
    tools: ["Claude Code", "Skill", "Seedance2"],
  },
  {
    num: 2,
    theme: "從頭到尾",
    title: "商務廣告影片的基本製作流程",
    desc: "延伸上一單元，同樣用 Claude Code 作為提示詞工具，進一步把 AI 圖片生成放入工作流程，以實際商品生成一段廣告影片。也會介紹 Google AI Studio 和 GPT-image2 的使用方法。",
    tools: ["Claude Code", "Google AI Studio", "GPT-image2"],
  },
  {
    num: 3,
    theme: "從虛到實",
    title: "逼真虛擬模特兒與聲音設計",
    desc: "教你打造一個完整的 AI 模特兒：從五官、髮型、服裝、上妝到聲音的設定。用 GPT-image2 加上 ElevenLabs，讓你的人物有一致性之外還有層次深度。",
    tools: ["GPT-image2", "ElevenLabs"],
  },
  {
    num: 4,
    theme: "從天到地",
    title: "場景設計與虛實混合",
    desc: "把焦點放在空間，不管室內還是室外，了解各種將人物和背景融合生成的實作方法與小技巧。也會教你如何把真實建築物融合到影片之中。",
    tools: ["場景融合", "虛實混合"],
  },
  {
    num: 5,
    theme: "從春到冬",
    title: "節慶行銷與風格轉換",
    desc: "節慶與行銷主題千千百百種，要應對快速多變的世界，靠的是掌握提示詞工具的能力。除了通用的提示詞工具 Skill，更進一步教你設計專用的提示詞工具 Skill，想學 Skill 設計絕對不能錯過。",
    tools: ["提示詞 Skill 設計", "風格轉換"],
  },
  {
    num: 6,
    theme: "從文到武",
    title: "AI 編劇腳本與 AI 分鏡",
    desc: "影像生成 AI 把做影片的門檻降到最低，但影片的天花板是精良打磨的企劃與劇本台詞。教你運用 AI 進行劇本生成與台詞打磨，還有武打戲如何透過圖像分鏡讓動作更流暢。",
    tools: ["AI 編劇", "圖像分鏡"],
  },
  {
    num: 7,
    theme: "從靜到動",
    title: "AI 視覺特效與運鏡模擬",
    desc: "令人驚豔的特效能快速抓住觀眾目光。AI 平台的模板反而會限制你，這堂課教你利用首尾幀功能，自己設計專屬特效與精彩的運鏡效果。",
    tools: ["首尾幀", "特效設計", "運鏡"],
  },
  {
    num: 8,
    theme: "從快到慢",
    title: "AI 歌曲製作與 MV 實踐",
    desc: "專注在 Suno AI 的各種功能，從基本操作到進階功能，一堂課把音樂 AI 玩透。再以此為基礎，搭配影像 AI 呈現出精彩的 MV 畫面。",
    tools: ["Suno AI", "MV 製作"],
  },
  {
    num: 9,
    theme: "從單到多",
    title: "AI 多元視覺風格與複合工具",
    desc: "跳脫真人攝影風格，教你製作受歡迎的特色風格：3D 風、皮克斯風、日本動漫風。也會比較開源與閉源 AI 的優缺點，建立混合模型工作流。內容較深、名詞較多，但會用最簡單的方式說明。",
    tools: ["3D / 動漫風格", "開源 × 閉源", "混合工作流"],
  },
  {
    num: 10,
    theme: "從貧到富",
    title: "AI 影像商業環境與品牌經營",
    desc: "沒有空泛的變現口號，而是就 AI 影像科技的現狀與發展分享觀察與預測：現在該做什麼、如何經營自己的頻道，並分享接案甘苦談，讓你避開老師踩過的坑。",
    tools: ["頻道經營", "接案實務"],
  },
];

const AWARDS = [
  "Bouquet wiz AI MV 冠軍",
  "愛奇藝「與AI共生」短片大賽 三等獎",
  "台北生成藝術節 第三名",
];

const FAQS: { q: string; a: React.ReactNode }[] = [
  {
    q: "哪些人適合這堂課？",
    a: (
      <div className="space-y-3">
        <p>
          <span className="font-bold text-primary">▸ AI 新手（從未接觸過 AI 影音）：</span>
          專為零基礎設計的入門課程。不需要會剪片、不需要懂攝影，從最簡單的工具開始，幾分鐘就能產出第一支 AI 影片。
        </p>
        <p>
          <span className="font-bold text-primary">▸ 想提升商用品質（用過 AI 但成果普通）：</span>
          帶你從「會用」進階到「能變現」，學會品牌一致性、人物綁定、運鏡分鏡，做出真正能放到客戶眼前的商用級影片。
        </p>
        <p>
          <span className="font-bold text-primary">▸ 想加速進階（每天都在生成內容）：</span>
          加入專屬陪跑社群，跟著亞洲 TOP 10 教練與一群實戰夥伴一起共學、共成長，少走一年彎路。
        </p>
      </div>
    ),
  },
  {
    q: "上課前需要準備什麼？",
    a: (
      <div className="space-y-3">
        <p className="font-bold">▸ 需要的裝置與工具</p>
        <ul className="list-disc list-inside space-y-1 text-sm">
          <li>可以上網看影片的裝置（電腦、筆電、手機、平板皆可）</li>
          <li>
            課程中會帶到的主流 AI 影音工具：ChatGPT / Midjourney / Kling / Sora / Runway / Veo 等
          </li>
          <li>多數工具皆有免費版本可以跟著操作；部分進階單元會用到付費工具，學完後再自行評估是否升級即可</li>
        </ul>
        <p className="font-bold mt-3">▸ 需要的背景知識</p>
        <p className="text-sm">
          沒有任何門檻。只要你在工作或生活中有想用 AI 產出影片的需求，無論是行銷、品牌、創業者、自由工作者都很適合，跟著課程一步步操作就會。
        </p>
      </div>
    ),
  },
  {
    q: "這是線上課程嗎？有觀看次數限制嗎？",
    a: (
      <div className="space-y-2">
        <p>
          是 100% 線上課程，提供 <span className="font-bold text-primary">一年觀看期間</span>，期間內可不限次數反覆複習。
        </p>
        <p>
          另外 <span className="font-bold text-primary">國際交流陪跑社群的文字互動服務為永久提供</span>，即使課程觀看期結束，也能持續在群內與老師、同學交流請益。
        </p>
        <p>
          購買後登入 <span className="font-bold">AI大學|AI University「我的課程」</span>，就能隨時開始學習。
        </p>
        <p className="text-sm text-muted-foreground">（預購期間加碼贈送 4 堂直播陪跑課程，名額有限。）</p>
      </div>
    ),
  },
  {
    q: "什麼時候可以開始上課？",
    a: (
      <div className="space-y-2">
        <p>
          錄製課程已陸續上線，<span className="font-bold text-primary">購買完成後即可立即登入觀看</span>。
        </p>
        <p>
          請至網站右上角點擊 <span className="font-bold">「我的課程」</span> → 進入「AI 影音實戰」即可開始學習。
        </p>
        <p className="text-sm text-muted-foreground">
          加碼直播課程與陪跑活動的時間，會在專屬陪跑群中另行公告。
        </p>
      </div>
    ),
  },
  {
    q: "課程內容有問題，該怎麼發問？",
    a: (
      <p>
        歡迎加入 <span className="font-bold text-primary">專屬陪跑群</span>，可以直接向黃宏瑞老師與其他同學提問、討論作品、即時獲得解答，學習效果遠勝獨自摸索。
      </p>
    ),
  },
  {
    q: "如何加入國際交流陪跑群？",
    a: (
      <div className="space-y-2">
        <p>
          完成購買後，<span className="font-bold text-primary">直接登入學員後台</span>即可一鍵加入「國際交流陪跑群」，不需審核、不用額外提供資料。
        </p>
        <p className="text-sm text-muted-foreground">
          路徑：登入學員後台 → 進入「AI 影音實戰」課程頁 → 點擊「加入國際交流陪跑群」按鈕即可。
        </p>
      </div>
    ),
  },
  {
    q: "如何登入學員後台？",
    a: (
      <div className="space-y-2">
        <p>
          完成購買後，系統會<span className="font-bold text-primary">自動以您結帳時填寫的 Email 開通學員後台資格</span>，不需要另外註冊。
        </p>
        <ul className="list-disc list-inside space-y-1 text-sm">
          <li>請至網站右上角點擊「登入」</li>
          <li>輸入購買時使用的 Email 即可登入學員後台，開始觀看課程</li>
        </ul>
        <p className="text-sm text-muted-foreground">如登入遇到問題，可透過 LINE 客服協助。</p>
      </div>
    ),
  },
  {
    q: "退款政策是什麼？",
    a: (
      <div className="space-y-2">
        <p>
          依據數位內容服務性質，本課程屬於<span className="font-bold text-primary">線上數位課程，購買後恕不退款</span>，敬請於下單前確認方案內容與適用對象。
        </p>
        <p className="text-sm text-muted-foreground">
          若對課程內容有任何疑問，歡迎在購買前透過官方 LINE 客服詢問，我們會協助您評估是否適合。
        </p>
      </div>
    ),
  },
  {
    q: "以上都沒解決我的問題怎麼辦？",
    a: (
      <p>
        歡迎透過 <a href="https://lin.ee/xTi1XBz" target="_blank" rel="noopener noreferrer" className="text-primary font-bold underline">官方 LINE 客服</a> 聯繫我們，請務必提供「課程名稱」、「會員帳號 / Email」與「問題詳述」，方便我們快速為您服務。
      </p>
    ),
  },
];

const PLAN_ORDER = ["ai-video-single", "ai-video-bundle", "ai-video-startup"];

const PLAN_OVERRIDES: Record<
  string,
  { title: string; desc: string; badge?: string; vibecoding?: boolean }
> = {
  "ai-video-single": {
    title: "單堂課程",
    desc: "AI 影音實戰課程 10 小時",
    badge: "募資優惠價",
  },
  "ai-video-bundle": {
    title: "加碼優惠包",
    desc: "AI 影音實戰課 ＋ 商用 SKILL 包下載（價值 NT$3,000）",
    badge: "限量加贈",
  },
  "ai-video-startup": {
    title: "AI 創業套餐",
    desc: "AI 影音實戰 ＋ AI 創業家 Vibecoding 雙課程合購",
    badge: "最划算",
    vibecoding: true,
  },
};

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

type Plan = {
  id: number;
  code: string;
  title: string;
  description: string | null;
  price: number;
  originalPrice: number | null;
  badge: string | null;
  features: string[];
};

type Campaign = {
  slug: string;
  title: string;
  subtitle: string | null;
  targetCount: number;
  baseCount: number;
  deadline: string;
  originalPrice: number;
};

type Stats = {
  realCount: number;
  currentCount: number;
  percent: number;
};

function useCountUp(target: number, durationMs = 1500) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (target <= 0) {
      setValue(0);
      return;
    }
    const start = value;
    const delta = target - start;
    if (delta === 0) return;
    const startTs = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - startTs) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(Math.round(start + delta * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, durationMs]);
  return value;
}

function useCountdown(deadlineIso: string | undefined) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  if (!deadlineIso) return { d: 0, h: 0, m: 0, s: 0, ended: true };
  const diff = new Date(deadlineIso).getTime() - now;
  if (diff <= 0) return { d: 0, h: 0, m: 0, s: 0, ended: true };
  const d = Math.floor(diff / 86400000);
  const h = Math.floor((diff % 86400000) / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  const s = Math.floor((diff % 60000) / 1000);
  return { d, h, m, s, ended: false };
}

export default function AiVideoCourse() {
  const [, navigate] = useLocation();
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [selectedCode, setSelectedCode] = useState<string>("");
  const [loadingData, setLoadingData] = useState(true);
  const [videoPlaying, setVideoPlaying] = useState(false);
  const [showVibeModal, setShowVibeModal] = useState(false);

  useEffect(() => {
    if (typeof window.fbq === "function") {
      window.fbq("track", "ViewContent", {
        content_name: "AI 影音實戰直播課",
        currency: "TWD",
        value: 5980,
      });
    }
    let cancelled = false;
    const load = (initial: boolean) =>
      fetch("/api/products/ai-video")
        .then((r) => r.json())
        .then((data) => {
          if (cancelled) return;
          if (initial) {
            setCampaign(data.campaign);
            setPlans(data.plans || []);
            if (data.plans?.[0]) setSelectedCode(data.plans[0].code);
          }
          setStats(data.stats);
        })
        .catch(() => {})
        .finally(() => {
          if (initial && !cancelled) setLoadingData(false);
        });
    load(true);
    const poll = setInterval(() => load(false), 30000);
    return () => {
      cancelled = true;
      clearInterval(poll);
    };
  }, []);

  const countdown = useCountdown(campaign?.deadline);
  const selectedPlan = plans.find((p) => p.code === selectedCode) || plans[0];
  const effectiveOriginal =
    selectedPlan?.originalPrice ?? campaign?.originalPrice ?? 0;
  const savings = selectedPlan ? effectiveOriginal - selectedPlan.price : 0;
  const discountTenths = selectedPlan && effectiveOriginal > 0
    ? Math.round((selectedPlan.price / effectiveOriginal) * 100) / 10
    : 0;
  const percent = stats?.percent ?? 0;
  const progressWidth = Math.min(100, percent);
  const animatedCount = useCountUp(stats?.currentCount ?? 0, 1800);
  const animatedPercent = useCountUp(percent, 1800);

  function goCheckout(planCode?: string) {
    const code = planCode || selectedCode || "ai-video-single";
    navigate(`/course/ai-video/checkout?plan=${encodeURIComponent(code)}`);
  }

  const sidebar = (
    <div className="rounded-2xl border-2 border-primary/30 bg-card overflow-hidden shadow-xl shadow-primary/10">
      {/* Funding progress */}
      <div className="p-5 sm:p-6 bg-gradient-to-br from-primary/10 to-accent/5 border-b border-border">
        <div className="flex items-center justify-between text-sm mb-2">
          <span className="font-bold inline-flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-orange-500" />
            達標人數 <span className="tabular-nums">{animatedCount}</span> <span className="text-muted-foreground font-normal">/ {campaign?.targetCount ?? 100} 人</span>
          </span>
          <span className="font-black text-primary tabular-nums">{animatedPercent}%</span>
        </div>
        <div className="h-2.5 rounded-full bg-muted overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${progressWidth}%` }}
            transition={{ duration: 1.2, ease: "easeOut" }}
            className="h-full bg-gradient-to-r from-primary via-accent to-primary rounded-full"
          />
        </div>
      </div>

      {/* Plans */}
      <div className="p-5 sm:p-6 space-y-2.5 border-b border-border">
        <p className="text-xs font-bold text-muted-foreground mb-1">選擇募資方案</p>
        {[...plans]
          .sort((a, b) => {
            const ai = PLAN_ORDER.indexOf(a.code);
            const bi = PLAN_ORDER.indexOf(b.code);
            return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi);
          })
          .map((p) => {
            const selected = p.code === selectedCode;
            const ov = PLAN_OVERRIDES[p.code];
            const title = p.title || ov?.title || "";
            const desc = (p.description && p.description.trim()) || ov?.desc || "";
            const badge = p.badge || ov?.badge;
            return (
              <button
                key={p.code}
                type="button"
                onClick={() => setSelectedCode(p.code)}
                className={`w-full text-left rounded-xl border-2 p-3 transition-all ${
                  selected ? "border-primary bg-primary/5" : "border-border hover:border-primary/40"
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-1.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-bold text-sm leading-tight">{title}</span>
                      {badge && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-500/10 text-red-500">
                          {badge}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-base font-black text-primary">${p.price.toLocaleString()}</div>
                  </div>
                </div>
                {desc && (
                  <p className="text-[11px] text-muted-foreground leading-snug">{desc}</p>
                )}
                {ov?.vibecoding && (
                  <span
                    role="button"
                    tabIndex={0}
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowVibeModal(true);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        e.stopPropagation();
                        setShowVibeModal(true);
                      }
                    }}
                    className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:underline cursor-pointer"
                  >
                    <Info className="w-3 h-3" />
                    什麼是 AI 創業家 Vibecoding 課程？
                  </span>
                )}
              </button>
            );
          })}
      </div>

      {/* Price summary */}
      {campaign && selectedPlan && (
        <div className="p-5 sm:p-6 border-b border-border">
          <div className="grid grid-cols-2 gap-2 mb-3">
            <div className="rounded-lg bg-muted/40 p-2.5">
              <div className="text-[10px] text-muted-foreground">原價</div>
              <div className="text-sm font-bold line-through text-muted-foreground">
                NT$ {effectiveOriginal.toLocaleString()}
              </div>
            </div>
            <div className="rounded-lg bg-primary/10 p-2.5">
              <div className="text-[10px] text-primary font-bold">募資優惠價</div>
              <div className="text-sm font-black text-primary">
                NT$ {selectedPlan.price.toLocaleString()}
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between text-xs bg-red-500/10 rounded-lg px-3 py-2">
            <span className="text-red-500 font-bold">省 NT$ {savings.toLocaleString()}</span>
            {discountTenths > 0 && (
              <span className="text-red-500 font-bold">約 {discountTenths.toFixed(1)} 折</span>
            )}
          </div>
        </div>
      )}

      {/* Countdown */}
      {campaign && (
        <div className="p-5 sm:p-6 border-b border-border">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-2">
            <Clock className="w-3.5 h-3.5" />
            <span>募資優惠倒數</span>
          </div>
          {countdown.ended ? (
            <div className="text-center font-black text-muted-foreground py-2">已結束</div>
          ) : (
            <div className="grid grid-cols-4 gap-2 text-center">
              {[
                { v: countdown.d, l: "天" },
                { v: countdown.h, l: "時" },
                { v: countdown.m, l: "分" },
                { v: countdown.s, l: "秒" },
              ].map((u, i) => (
                <div key={i} className="rounded-lg bg-gradient-to-b from-primary/15 to-accent/10 py-2">
                  <div className="text-xl sm:text-2xl font-black text-primary tabular-nums">
                    {String(u.v).padStart(2, "0")}
                  </div>
                  <div className="text-[10px] text-muted-foreground">{u.l}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Buttons */}
      <div className="p-5 sm:p-6 space-y-2.5">
        <button
          type="button"
          disabled={loadingData || !selectedPlan}
          onClick={() => goCheckout()}
          className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl font-black text-base bg-gradient-to-r from-primary to-accent text-white shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 transition-all disabled:opacity-50"
        >
          {loadingData ? <Loader2 className="w-5 h-5 animate-spin" /> : (
            <>
              <ShoppingCart className="w-5 h-5" />
              直接購買
              <ArrowRight className="w-5 h-5" />
            </>
          )}
        </button>
        <button
          type="button"
          onClick={() => goCheckout()}
          className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-sm border-2 border-border hover:border-primary/40 transition-all"
        >
          加入購物車
        </button>

        {selectedPlan && selectedPlan.features.length > 0 && (
          <ul className="space-y-1.5 pt-3 mt-2 border-t border-border">
            {selectedPlan.features.map((f) => (
              <li key={f} className="flex gap-1.5 text-xs text-muted-foreground">
                <Check className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
                <span>{f}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );

  const vibePlan = plans.find((p) => PLAN_OVERRIDES[p.code]?.vibecoding);
  const vibeFeatures =
    vibePlan && vibePlan.features.length > 0
      ? vibePlan.features
      : [
          "從零到上線：用 AI 完整打造一個商業系統",
          "Vibecoding 工作流：自然語言 + AI 工具的開發模式",
          "無代碼建站、金流、客服、行銷一條龍",
          "AI 創業家完整課程內容，搭配影音實戰一次到位",
        ];
  const vibeDesc =
    (vibePlan?.description && vibePlan.description.trim()) ||
    "用 AI 打造你的第一個賺錢系統。從產品發想、無代碼建站、自動化行銷到金流串接，完整教你如何把一個想法，用 AI 變成可以實際營運、產生收入的事業。";

  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/30 relative">
      {/* Background gradient + blur for the whole hero+content area */}
      <div className="absolute inset-x-0 top-0 h-[900px] bg-gradient-to-b from-primary/5 via-background to-background pointer-events-none" />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-[700px] bg-primary/10 rounded-full blur-[150px] pointer-events-none" />
      <Navbar />
      <div className="pt-[84px] relative">
        <div data-testid="ai-video-top-banner" className="w-full overflow-hidden bg-[#0e0a22] aspect-video max-h-[560px]">
          <img src={VIDEO_COVER_URL} alt="AI 影音實戰課程主視覺" decoding="async" className="w-full h-full object-contain" />
        </div>
      </div>
      <div className="container mx-auto px-3 sm:px-6 lg:px-8 max-w-[1400px] relative">
        <div className="grid lg:grid-cols-[1fr_380px] gap-6 lg:gap-10 items-start pt-5 sm:pt-10 pb-14">
          {/* Left column: hero + all main content */}
          <main className="min-w-0">
            {/* Hero */}
            <section className="pb-6 sm:pb-8">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6 }}
                className="mb-6"
              >
                <div className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-1 sm:py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-[11px] sm:text-xs font-bold mb-3 sm:mb-4">
                  <Play className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                  AI大學|AI University｜募資限定 · 10 堂完整課程
                </div>
                <h1 className="text-[26px] leading-[1.15] sm:text-3xl md:text-5xl font-black mb-3 sm:leading-tight">
                  AI 影音實戰：
                  <br className="md:hidden" />
                  <span className="bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-transparent">
                    從零打造高質感商業影片
                  </span>
                </h1>
                <p className="text-sm sm:text-lg text-muted-foreground leading-relaxed">
                  AI 產圖已經不夠看，如何讓人物「聽話」動起來，甚至保持長相一致？業界最高效的商用 AI 影音工作流，一次學會。
                </p>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.15 }}
                className="rounded-2xl overflow-hidden shadow-2xl shadow-primary/20 border-4 border-primary/40 ring-4 ring-primary/10 bg-black"
              >
                <div style={{ padding: "56.25% 0 0 0", position: "relative" }}>
                  {VIMEO_ID && videoPlaying ? (
                    <iframe
                      src={`https://player.vimeo.com/video/${VIMEO_ID}?badge=0&autopause=0&playsinline=1&dnt=1&autoplay=1`}
                      allow="autoplay; fullscreen; picture-in-picture; encrypted-media; clipboard-write"
                      allowFullScreen
                      style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%" }}
                      title="AI 影音實戰課程預告"
                    />
                  ) : VIMEO_ID ? (
                    <button
                      type="button"
                      onClick={() => setVideoPlaying(true)}
                      aria-label="播放課程預告影片"
                      className="group absolute inset-0 w-full h-full cursor-pointer focus-visible:outline focus-visible:outline-4 focus-visible:outline-primary"
                      style={{ position: "absolute", top: 0, left: 0 }}
                    >
                      <img
                        src={VIDEO_COVER_URL}
                        alt="AI 影音實戰課程預告"
                        loading="lazy"
                        decoding="async"
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-black/30 group-hover:bg-black/40 transition-colors" />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="flex items-center justify-center w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-primary/90 group-hover:bg-primary group-hover:scale-110 transition-all shadow-2xl shadow-black/40">
                          <Play className="w-7 h-7 sm:w-9 sm:h-9 text-white translate-x-0.5" fill="currentColor" />
                        </span>
                      </div>
                      <span className="absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-black/60 backdrop-blur text-white text-[11px] sm:text-xs font-bold">
                        點擊播放課程預告
                      </span>
                    </button>
                  ) : (
                    <img
                      src={VIDEO_COVER_URL}
                      alt="AI 影音實戰課程預告"
                      loading="lazy"
                      decoding="async"
                      style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%" }}
                      className="object-cover"
                    />
                  )}
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.25 }}
                className="mt-4 sm:mt-5 grid grid-cols-2 gap-2 sm:gap-3"
              >
                <div className="flex items-center gap-2 sm:gap-3 px-3 sm:px-4 py-2.5 sm:py-3 rounded-xl bg-card border-2 border-primary/30">
                  <BookOpen className="w-4 h-4 sm:w-5 sm:h-5 text-primary shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[10px] sm:text-xs text-muted-foreground">課程形式</p>
                    <p className="text-xs sm:text-sm font-bold truncate">10 堂完整課程</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 sm:gap-3 px-3 sm:px-4 py-2.5 sm:py-3 rounded-xl bg-card border-2 border-accent/30">
                  <Globe className="w-4 h-4 sm:w-5 sm:h-5 text-accent shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[10px] sm:text-xs text-muted-foreground">上課方式</p>
                    <p className="text-xs sm:text-sm font-bold truncate">線上直播 + 錄播</p>
                  </div>
                </div>
              </motion.div>

              {/* Mobile-only compact pricing & countdown card */}
              {!import.meta.env.SSR && <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.3 }}
                className="lg:hidden mt-4 rounded-2xl border-2 border-primary/40 bg-gradient-to-br from-primary/10 via-card to-accent/10 p-4 shadow-xl shadow-primary/10"
              >
                <div className="flex items-end justify-between gap-3 mb-3">
                  <div>
                    <p className="text-[10px] font-bold text-muted-foreground">募資優惠價</p>
                    <div className="flex items-baseline gap-1.5 mt-0.5">
                      <span className="text-2xl font-black text-primary leading-none">
                        NT$ {selectedPlan ? selectedPlan.price.toLocaleString() : "—"}
                      </span>
                      {effectiveOriginal > 0 && selectedPlan && (
                        <span className="text-xs line-through text-muted-foreground">
                          {effectiveOriginal.toLocaleString()}
                        </span>
                      )}
                    </div>
                  </div>
                  {savings > 0 && (
                    <span className="px-2 py-1 rounded-md bg-red-500/15 text-red-500 text-[11px] font-black whitespace-nowrap">
                      省 NT$ {savings.toLocaleString()}
                    </span>
                  )}
                </div>
                {campaign && !countdown.ended && (
                  <div className="grid grid-cols-4 gap-1.5 mb-3">
                    {[
                      { v: countdown.d, l: "天" },
                      { v: countdown.h, l: "時" },
                      { v: countdown.m, l: "分" },
                      { v: countdown.s, l: "秒" },
                    ].map((u, i) => (
                      <div key={i} className="rounded-lg bg-background/60 backdrop-blur py-1.5 text-center">
                        <div className="text-base font-black text-primary tabular-nums leading-none">
                          {String(u.v).padStart(2, "0")}
                        </div>
                        <div className="text-[9px] text-muted-foreground mt-0.5">{u.l}</div>
                      </div>
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  disabled={loadingData || !selectedPlan}
                  onClick={() => goCheckout()}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl font-black text-sm bg-gradient-to-r from-primary to-accent text-white shadow-lg shadow-primary/25 disabled:opacity-50"
                >
                  <ShoppingCart className="w-4 h-4" />
                  立即查看方案 / 結帳
                  <ArrowRight className="w-4 h-4" />
                </button>
              </motion.div>}
            </section>

            {/* Highlights — 4 大殺手級價值主張 */}
            <section className="py-7 sm:py-10">
              <div className="mb-5 sm:mb-7 text-center sm:text-left">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-orange-500/15 via-red-500/15 to-orange-500/15 border border-orange-500/40 text-orange-700 dark:text-orange-300 text-[11px] sm:text-xs font-black mb-3">
                  <Flame className="w-3.5 h-3.5" />
                  別人不會教你的 4 大殺手級技術
                </div>
                <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black leading-tight">
                  上完這堂課，你能做到
                  <br className="sm:hidden" />
                  <span className="bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-transparent">
                    {" "}市面 90% 創作者做不到的事
                  </span>
                </h2>
                <p className="text-sm sm:text-base text-muted-foreground mt-2 leading-relaxed">
                  不教你「會用 AI」，而是教你「靠 AI 賺錢」—— 每個技術都對應一個立即能變現的真實商業場景
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
                {HIGHLIGHTS.map((h, i) => (
                  <motion.div
                    key={h.title}
                    initial={{ opacity: 0, y: 24 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: "-50px" }}
                    transition={{ duration: 0.5, delay: i * 0.08 }}
                    className={`group relative p-5 sm:p-6 rounded-2xl bg-gradient-to-br ${h.gradient} via-card border-2 border-border hover:border-primary/50 hover:shadow-2xl hover:shadow-primary/10 hover:-translate-y-1 transition-all overflow-hidden`}
                  >
                    {/* Number badge */}
                    <div className="absolute top-3 right-3 w-8 h-8 rounded-full bg-card border-2 border-primary/30 flex items-center justify-center text-xs font-black text-primary opacity-60 group-hover:opacity-100 transition-opacity">
                      0{i + 1}
                    </div>

                    {/* Icon + big metric */}
                    <div className="flex items-end gap-3 mb-4">
                      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center shadow-lg shadow-primary/20 shrink-0">
                        <h.icon className="w-6 h-6 text-white" />
                      </div>
                      <div className="leading-none">
                        <div className="text-3xl sm:text-4xl font-black bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
                          {h.metric}
                        </div>
                        <div className="text-[11px] font-bold text-muted-foreground mt-1">
                          {h.metricLabel}
                        </div>
                      </div>
                    </div>

                    {/* Tag */}
                    <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-primary/10 border border-primary/20 text-[10px] font-black text-primary mb-2">
                      <CheckCircle className="w-2.5 h-2.5" />
                      {h.tag}
                    </div>

                    <h3 className="text-base sm:text-lg font-black leading-snug mb-2">
                      {h.title}
                    </h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {h.desc}
                    </p>
                  </motion.div>
                ))}
              </div>

              {/* Bottom CTA strip */}
              <div className="mt-6 rounded-2xl bg-gradient-to-r from-primary/10 via-accent/10 to-primary/10 border-2 border-primary/30 p-4 sm:p-5 flex flex-col sm:flex-row items-center gap-3 sm:gap-4">
                <div className="flex-1 text-center sm:text-left">
                  <p className="text-sm sm:text-base font-black">
                    這 4 大技術，市面隨便一堂單獨開都要 <span className="text-primary">$10,000+</span>
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">募資期間一次打包，加贈陪跑社群 + 老師親評</p>
                </div>
                <button
                  type="button"
                  onClick={() => goCheckout()}
                  className="shrink-0 px-5 py-2.5 rounded-xl font-black text-sm bg-gradient-to-r from-primary to-accent text-white shadow-lg shadow-primary/20 hover:shadow-xl hover:scale-[1.02] transition-all inline-flex items-center gap-1.5"
                >
                  <ShoppingCart className="w-4 h-4" />
                  立即鎖定優惠
                </button>
              </div>
            </section>

            {/* Curriculum */}
            <section className="py-7 sm:py-10">
              <div className="mb-6">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-bold mb-2">
                  <BookOpen className="w-3.5 h-3.5" /> 10 堂課完整大綱
                </div>
                <h2 className="text-2xl sm:text-3xl font-black">
                  從工具入門到<span className="text-primary">商業變現</span>
                </h2>
                <p className="text-sm text-muted-foreground mt-1">每堂課都對應一個可實際商用的場景</p>
              </div>

              <div className="space-y-3 sm:space-y-4">
                {LESSONS.map((l, i) => (
                  <motion.div
                    key={l.num}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: "-40px" }}
                    transition={{ duration: 0.4, delay: Math.min(i * 0.04, 0.2) }}
                    className="rounded-2xl border-2 border-border bg-card shadow-md hover:border-primary/40 hover:shadow-lg transition-all overflow-hidden"
                  >
                    <div className="flex items-stretch">
                      {/* Left number rail */}
                      <div className="shrink-0 w-14 sm:w-20 bg-gradient-to-b from-primary/15 to-accent/10 border-r border-border flex flex-col items-center justify-center py-4">
                        <span className="text-[10px] sm:text-xs font-black text-primary/70 leading-none">L</span>
                        <span className="text-2xl sm:text-3xl font-black text-primary leading-none mt-0.5">
                          {l.num}
                        </span>
                      </div>

                      {/* Content */}
                      <div className="flex-1 p-4 sm:p-5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-1.5">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-primary/10 border border-primary/30 text-primary text-[10px] sm:text-[11px] font-black">
                            {l.theme}
                          </span>
                        </div>
                        <h3 className="text-base sm:text-lg font-black leading-snug">
                          {l.title}
                        </h3>
                        <p className="mt-1.5 text-xs sm:text-sm text-muted-foreground leading-relaxed">
                          {l.desc}
                        </p>
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {l.tools.map((t) => (
                            <span
                              key={t}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-muted/60 border border-border text-[10px] sm:text-[11px] font-bold text-foreground/80"
                            >
                              <CheckCircle className="w-3 h-3 text-primary" />
                              {t}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </section>

            {/* Instructor */}
            <section className="py-7 sm:py-10">
              <div className="mb-6 text-center sm:text-left">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-yellow-500/20 to-orange-500/20 border border-yellow-500/40 text-yellow-700 dark:text-yellow-300 text-xs font-black mb-3">
                  <Sparkles className="w-3.5 h-3.5" />
                  講師介紹
                </div>
                <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black leading-tight">
                  <span className="bg-gradient-to-r from-yellow-500 via-orange-500 to-red-500 bg-clip-text text-transparent">
                    萬中選一
                  </span>
                  <br className="sm:hidden" />
                  <span className="sm:ml-2">亞洲區最強</span>
                  <br />
                  <span className="text-primary">AI 影音實戰教練</span>
                </h2>
              </div>

              <div className="relative rounded-3xl bg-gradient-to-br from-primary/10 via-card to-accent/10 border-2 border-primary/30 p-5 sm:p-8 shadow-2xl shadow-primary/10 overflow-hidden">
                {/* Decorative glow */}
                <div className="absolute -top-20 -right-20 w-60 h-60 rounded-full bg-gradient-to-br from-yellow-500/20 to-orange-500/10 blur-3xl pointer-events-none" />
                <div className="absolute -bottom-20 -left-20 w-60 h-60 rounded-full bg-gradient-to-br from-primary/20 to-accent/10 blur-3xl pointer-events-none" />

                <div className="relative grid grid-cols-1 sm:grid-cols-[260px_1fr] lg:grid-cols-[300px_1fr] gap-6 sm:gap-8 items-start">
                  {/* Portrait card — full image visible */}
                  <div className="mx-auto sm:mx-0 w-full max-w-[300px]">
                    <div className="relative rounded-2xl bg-gradient-to-br from-primary/20 via-accent/10 to-primary/10 border-2 border-primary/30 shadow-xl overflow-hidden aspect-[3/4]">
                      <img
                        src="https://ictapro.b-cdn.net/2024_01%20(1).jpg"
                        alt="黃宏瑞 老師"
                        className="absolute inset-0 w-full h-full object-contain"
                      />
                      {/* Floating award badge */}
                      <div className="absolute top-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-yellow-500 text-white text-[11px] font-black shadow-lg">
                        <Award className="w-3.5 h-3.5" />
                        亞洲 TOP 10
                      </div>
                    </div>
                    <div className="mt-3 text-center">
                      <h3 className="text-2xl font-black">黃宏瑞</h3>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Hong-Rui Huang
                      </p>
                      <a
                        href="https://www.facebook.com/huang.hong.rui.310916"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1877F2] text-white text-xs font-bold hover:bg-[#1877F2]/90 transition-colors shadow-md"
                      >
                        <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                        </svg>
                        Facebook 個人資料
                        <ExternalLink className="w-3 h-3" />
                      </a>
                      <div className="mt-3">
                        <a
                          href="https://studio.hallucination28.com/works/"
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="更多作品集（另開分頁）"
                          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground shadow-md transition-colors hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
                        >
                          更多作品集
                          <ExternalLink className="h-4 w-4" aria-hidden="true" />
                        </a>
                      </div>
                    </div>
                  </div>

                  {/* Right side — credentials & achievements */}
                  <div className="flex-1 text-center sm:text-left">
                    {/* Top honor card */}
                    <div className="mb-5 rounded-2xl bg-gradient-to-br from-yellow-500/15 via-orange-500/15 to-red-500/10 border-2 border-yellow-500/50 p-5 shadow-lg shadow-yellow-500/10 text-left">
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-yellow-500 to-orange-500 text-white text-[11px] font-black mb-3 shadow-md">
                        <Award className="w-3.5 h-3.5" />
                        最高榮譽
                      </div>
                      <p className="text-base sm:text-lg font-black leading-snug mb-1">
                        愛奇藝萬人 AI 影音生成大賽
                      </p>
                      <p className="text-lg sm:text-xl font-black leading-snug bg-gradient-to-r from-yellow-600 via-orange-600 to-red-600 bg-clip-text text-transparent">評選為亞洲區前十強商用影音選手
</p>
                      <p className="text-xs text-muted-foreground mt-2 leading-relaxed">全亞洲萬名參賽者中脫穎而出，被亞洲區眾多企業邀請擔任商用影音教練</p>

                      {/* Award certificate proof */}
                      <a
                        href="https://ictapro.b-cdn.net/2025%20IQIYI.png"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-4 group block rounded-xl overflow-hidden border-2 border-yellow-500/40 bg-white shadow-md hover:shadow-xl hover:border-yellow-500/70 transition-all relative"
                      >
                        <img
                          src="https://ictapro.b-cdn.net/2025%20IQIYI.png"
                          alt="2025 愛奇藝 AI 影音生成大賽 得獎證明"
                          className="w-full h-auto block group-hover:scale-[1.02] transition-transform duration-300"
                          loading="lazy"
                        />
                        <div className="absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-1 rounded-full bg-black/70 backdrop-blur text-white text-[10px] font-bold">
                          <ExternalLink className="w-3 h-3" />
                          官方證明
                        </div>
                      </a>
                    </div>

                    {/* Stats / quick credentials */}
                    <div className="grid grid-cols-3 gap-2 sm:gap-3 mb-5">
                      <div className="rounded-xl bg-card border-2 border-primary/20 p-3 text-center">
                        <div className="text-xl sm:text-2xl font-black text-primary leading-none">TOP 10</div>
                        <div className="text-[10px] sm:text-xs text-muted-foreground mt-1 font-bold">亞洲區排名</div>
                      </div>
                      <div className="rounded-xl bg-card border-2 border-primary/20 p-3 text-center">
                        <div className="text-xl sm:text-2xl font-black text-primary leading-none">4+</div>
                        <div className="text-[10px] sm:text-xs text-muted-foreground mt-1 font-bold">AI 影音大獎</div>
                      </div>
                      <div className="rounded-xl bg-card border-2 border-primary/20 p-3 text-center">
                        <div className="text-xl sm:text-2xl font-black text-primary leading-none">東大</div>
                        <div className="text-[10px] sm:text-xs text-muted-foreground mt-1 font-bold">日本碩士</div>
                      </div>
                    </div>

                    {/* Credentials tags */}
                    <div className="flex flex-wrap gap-2 mb-5 justify-center sm:justify-start">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary/10 border border-primary/30 text-xs font-bold text-primary">
                        <CheckCircle className="w-3 h-3" />
                        日本東京大學碩士
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary/10 border border-primary/30 text-xs font-bold text-primary">
                        <CheckCircle className="w-3 h-3" />
                        幻詠資訊 AI 內容負責人
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary/10 border border-primary/30 text-xs font-bold text-primary">
                        <CheckCircle className="w-3 h-3" />
                        資深 AI 導入顧問
                      </span>
                    </div>

                    {/* Other awards */}
                    <div className="rounded-xl bg-muted/40 border border-border p-4 text-left">
                      <p className="text-sm font-black flex items-center gap-2 mb-3">
                        <Award className="w-4 h-4 text-yellow-500" />
                        其他獲獎紀錄
                      </p>
                      <ul className="space-y-2">
                        {AWARDS.map((a) => (
                          <li key={a} className="flex items-start gap-2 text-sm">
                            <CheckCircle className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                            <span className="font-medium">{a}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Instructor portfolio */}
            <section className="py-7 sm:py-10">
              <div className="mb-6 text-center sm:text-left">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-primary/15 to-accent/15 border border-primary/30 text-primary text-xs font-black mb-3">
                  <Play className="w-3.5 h-3.5" />
                  老師實戰作品集
                </div>
                <h2 className="text-2xl sm:text-3xl font-black leading-tight">
                  AI 一鍵生成<span className="text-primary">大型分鏡</span>
                  <br className="sm:hidden" />
                  <span className="sm:ml-2">快速產出高品質商戰影片</span>
                </h2>
                <p className="text-sm text-muted-foreground mt-2">
                  以下作品 100% 由 AI 影音工作流產出，從分鏡、運鏡到後製一氣呵成
                </p>
              </div>

              {/* Category 1: 商戰廣告（MP4） */}
              <div className="mb-4 flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary/10 border border-primary/30 text-primary text-[11px] font-black">
                  <Sparkles className="w-3 h-3" />
                  商戰廣告 · 商用短片
                </span>
                <div className="flex-1 h-px bg-gradient-to-r from-primary/30 to-transparent" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5 mb-8">
                {[
                  {
                    src: "https://ictapro.b-cdn.net/demo%20.mp4",
                    title: "商戰廣告作品 ①",
                    desc: "AI 自動生成大型分鏡，電影級運鏡與光影",
                  },
                  {
                    src: "https://ictapro.b-cdn.net/demo2.mp4",
                    title: "商戰廣告作品 ②",
                    desc: "人物動態一致、敘事節奏完整的商用短片",
                  },
                ].map((v) => (
                  <motion.div
                    key={v.src}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: "-50px" }}
                    transition={{ duration: 0.5 }}
                    className="rounded-2xl overflow-hidden border-2 border-primary/20 bg-black shadow-xl shadow-primary/10 hover:border-primary/40 transition-colors"
                  >
                    <div className="relative aspect-video bg-black">
                      <video
                        src={v.src}
                        controls
                        playsInline
                        preload="metadata"
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-4 bg-card">
                      <h3 className="text-sm font-black mb-1 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-primary" />
                        {v.title}
                      </h3>
                      <p className="text-xs text-muted-foreground leading-relaxed">{v.desc}</p>
                    </div>
                  </motion.div>
                ))}
              </div>

              {/* Category 2: 長動畫 / 電影級作品（YouTube 橫式） */}
              <div className="mb-4 flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-yellow-500/15 border border-yellow-500/40 text-yellow-700 dark:text-yellow-300 text-[11px] font-black">
                  <Award className="w-3 h-3" />
                  比賽得獎作品 · 長動畫電影
                </span>
                <div className="flex-1 h-px bg-gradient-to-r from-yellow-500/30 to-transparent" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5 mb-8">
                {[
                  {
                    id: "uY5PunTzxqg",
                    title: "AI 長動畫作品 ①",
                    desc: "完整劇情、角色一致、電影級分鏡的長篇 AI 動畫",
                  },
                  {
                    id: "RDgZTObYW78",
                    title: "AI 長動畫作品 ②",
                    desc: "從腳本到成片全 AI 工作流產出的動畫電影",
                  },
                ].map((v) => (
                  <motion.div
                    key={v.id}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: "-50px" }}
                    transition={{ duration: 0.5 }}
                    className="rounded-2xl overflow-hidden border-2 border-yellow-500/30 bg-black shadow-xl shadow-yellow-500/10 hover:border-yellow-500/60 transition-colors"
                  >
                    <div className="relative aspect-video bg-black">
                      <iframe
                        src={`https://www.youtube.com/embed/${v.id}?rel=0`}
                        title={v.title}
                        loading="lazy"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowFullScreen
                        className="absolute inset-0 w-full h-full"
                      />
                    </div>
                    <div className="p-4 bg-card">
                      <h3 className="text-sm font-black mb-1 flex items-center gap-1.5">
                        <Award className="w-3.5 h-3.5 text-yellow-500" />
                        {v.title}
                      </h3>
                      <p className="text-xs text-muted-foreground leading-relaxed">{v.desc}</p>
                    </div>
                  </motion.div>
                ))}
              </div>

              {/* Category 3: 短影音 / Shorts（YouTube 直式 9:16） */}
              <div className="mb-4 flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-accent/15 border border-accent/40 text-accent text-[11px] font-black">
                  <Play className="w-3 h-3" />
                  AI 短影音 · Shorts 直式
                </span>
                <div className="flex-1 h-px bg-gradient-to-r from-accent/30 to-transparent" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-[280px_1fr] gap-4 sm:gap-6 items-start">
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-50px" }}
                  transition={{ duration: 0.5 }}
                  className="rounded-2xl overflow-hidden border-2 border-accent/30 bg-black shadow-xl shadow-accent/10 hover:border-accent/60 transition-colors mx-auto sm:mx-0 w-full max-w-[280px]"
                >
                  <div className="relative aspect-[9/16] bg-black">
                    <iframe
                      src="https://www.youtube.com/embed/7pVE42ylSLo?rel=0"
                      title="AI 短影音作品"
                      loading="lazy"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                      className="absolute inset-0 w-full h-full"
                    />
                  </div>
                </motion.div>

                <div className="rounded-2xl bg-gradient-to-br from-accent/10 via-card to-primary/10 border-2 border-accent/20 p-5 sm:p-6">
                  <h3 className="text-base sm:text-lg font-black mb-2 flex items-center gap-2">
                    <Play className="w-4 h-4 text-accent" />
                    AI 直式短影音作品
                  </h3>
                  <p className="text-sm text-muted-foreground leading-relaxed mb-3">
                    主打 IG Reels / TikTok / YouTube Shorts 等直式平台。學會這套工作流，你能用 AI 一天產出十則以上的高品質短影音，是電商、自媒體、品牌經營者的最強武器。
                  </p>
                  <ul className="space-y-2 text-sm">
                    {[
                      "9:16 直式構圖，平台演算法最愛",
                      "節奏、字卡、音效全 AI 自動生成",
                      "從腳本到成片只需 30 分鐘",
                    ].map((t) => (
                      <li key={t} className="flex items-start gap-2">
                        <CheckCircle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                        <span className="font-medium">{t}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>

            {/* Bonus image */}
            <section className="py-6">
              <div className="rounded-2xl overflow-hidden border border-border shadow-lg">
                <img
                  src="https://ictapro.b-cdn.net/ChatGPT%20Image%202026%E5%B9%B45%E6%9C%8819%E6%97%A5%20%E4%B8%8B%E5%8D%8803_57_46.png"
                  alt="AI 影音實戰課程說明"
                  className="w-full h-auto block"
                />
              </div>
            </section>

            {/* Comparison table — 為什麼選擇我們 */}
            <section className="py-7 sm:py-10">
              <div className="mb-7 text-center sm:text-left">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-primary/15 to-accent/15 border border-primary/30 text-primary text-xs font-black mb-3">
                  <CheckCircle className="w-3.5 h-3.5" />
                  三種學習方式深度比較
                </div>
                <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black leading-tight">
                  為什麼<span className="text-primary">不該自學</span>，<br className="sm:hidden" />
                  也<span className="text-primary">不該買一般網路課</span>？
                </h2>
                <p className="text-sm sm:text-base text-muted-foreground mt-2 leading-relaxed">
                  花 5 分鐘看完這張表，你會明白省下的時間與走過的彎路有多值錢
                </p>
              </div>

              {/* Desktop table */}
              <div className="hidden md:block rounded-2xl overflow-hidden border-2 border-primary/30 shadow-2xl shadow-primary/10 bg-card">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-muted/40">
                      <th className="text-left p-4 font-bold text-muted-foreground w-[26%]">比較項目</th>
                      <th className="p-4 font-bold text-center text-muted-foreground w-[24%]">
                        <div className="text-xs opacity-70 mb-1">方案一</div>
                        自學 / YouTube
                      </th>
                      <th className="p-4 font-bold text-center text-muted-foreground w-[24%]">
                        <div className="text-xs opacity-70 mb-1">方案二</div>
                        一般網路課程
                      </th>
                      <th className="p-4 text-center bg-gradient-to-br from-primary to-accent text-white relative w-[26%]">
                        <div className="inline-block px-2 py-0.5 mb-1.5 rounded-full bg-yellow-400 text-black text-[10px] font-black shadow-md whitespace-nowrap">
                          ★ 最推薦
                        </div>
                        <div className="text-xs opacity-90 mb-1 font-bold">方案三</div>
                        <div className="font-black">AI 影音實戰直播課</div>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {(
                      [
                        {
                          label: "教學內容深度",
                          a: { text: "片段、零散、不成系統", kind: "bad" },
                          b: { text: "基礎工具操作為主", kind: "neutral" },
                          c: { text: "10 堂完整商用實戰系統", kind: "good" },
                        },
                        {
                          label: "人物一致性技術",
                          a: { text: "無法解決", kind: "bad" },
                          b: { text: "鮮少有人教", kind: "bad" },
                          c: { text: "獨家深度綁定黑科技", kind: "good" },
                        },
                        {
                          label: "講師等級",
                          a: { text: "資訊來源不明", kind: "bad" },
                          b: { text: "多為入門 KOL", kind: "neutral" },
                          c: { text: "亞洲 TOP 10 + 東大碩士", kind: "good" },
                        },
                        {
                          label: "商業變現指導",
                          a: { text: "完全沒有", kind: "bad" },
                          b: { text: "教做不教賣", kind: "neutral" },
                          c: { text: "報價、交付、接案完整 SOP", kind: "good" },
                        },
                        {
                          label: "即時答疑",
                          a: { text: "靠自己 Google", kind: "bad" },
                          b: { text: "錄播無互動", kind: "bad" },
                          c: { text: "直播 + 專屬陪跑社群", kind: "good" },
                        },
                        {
                          label: "工具更新",
                          a: { text: "資訊嚴重落後", kind: "bad" },
                          b: { text: "錄完就過時", kind: "bad" },
                          c: { text: "直播課同步最新工具", kind: "good" },
                        },
                        {
                          label: "學會時間",
                          a: { text: "6-12 個月（多數放棄）", kind: "bad" },
                          b: { text: "2-3 個月（卡關常見）", kind: "neutral" },
                          c: { text: "10 堂課 · 邊上邊變現", kind: "good" },
                        },
                        {
                          label: "綜合成本",
                          a: { text: "時間成本 > $50,000", kind: "bad" },
                          b: { text: "課程 + 試錯 > $30,000", kind: "neutral" },
                          c: { text: "募資價一次解決所有問題", kind: "good" },
                        },
                      ] as {
                        label: string;
                        a: { text: string; kind: "good" | "bad" | "neutral" };
                        b: { text: string; kind: "good" | "bad" | "neutral" };
                        c: { text: string; kind: "good" | "bad" | "neutral" };
                      }[]
                    ).map((row, i) => (
                      <tr key={row.label} className={i % 2 === 0 ? "bg-card" : "bg-muted/20"}>
                        <td className="p-4 font-black text-sm border-t border-border">
                          {row.label}
                        </td>
                        {(["a", "b", "c"] as const).map((col) => {
                          const cell = row[col];
                          const isHighlight = col === "c";
                          return (
                            <td
                              key={col}
                              className={`p-4 text-center align-middle border-t border-border ${
                                isHighlight ? "bg-primary/5" : ""
                              }`}
                            >
                              <div className="flex flex-col items-center gap-1.5">
                                {cell.kind === "good" ? (
                                  <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                                ) : cell.kind === "bad" ? (
                                  <X className="w-5 h-5 text-red-400 shrink-0" />
                                ) : (
                                  <Info className="w-5 h-5 text-orange-400 shrink-0" />
                                )}
                                <span
                                  className={`text-xs leading-snug ${
                                    isHighlight
                                      ? "font-black text-foreground"
                                      : "text-muted-foreground"
                                  }`}
                                >
                                  {cell.text}
                                </span>
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile — stacked cards */}
              <div className="md:hidden space-y-4">
                {[
                  {
                    name: "自學 / YouTube",
                    badge: "方案一",
                    style: "border-red-400/30 bg-red-500/5",
                    headerColor: "text-red-600 dark:text-red-400",
                    items: [
                      { ok: false, text: "片段、零散、不成系統" },
                      { ok: false, text: "無法解決人物一致性" },
                      { ok: false, text: "完全沒有商業指導" },
                      { ok: false, text: "時間成本 > $50,000" },
                    ],
                  },
                  {
                    name: "一般網路課程",
                    badge: "方案二",
                    style: "border-orange-400/30 bg-orange-500/5",
                    headerColor: "text-orange-600 dark:text-orange-400",
                    items: [
                      { ok: false, text: "基礎工具操作為主" },
                      { ok: false, text: "錄播課無法互動答疑" },
                      { ok: false, text: "教做不教賣" },
                      { ok: false, text: "錄完就過時" },
                    ],
                  },
                  {
                    name: "AI 影音實戰直播課",
                    badge: "★ 最推薦",
                    style: "border-primary/50 bg-gradient-to-br from-primary/10 to-accent/10 shadow-lg shadow-primary/10",
                    headerColor: "text-primary",
                    items: [
                      { ok: true, text: "10 堂完整商用實戰系統" },
                      { ok: true, text: "獨家人物一致性黑科技" },
                      { ok: true, text: "亞洲 TOP 10 + 東大碩士親授" },
                      { ok: true, text: "報價、交付、接案完整 SOP" },
                      { ok: true, text: "直播 + 專屬陪跑社群" },
                      { ok: true, text: "邊上邊變現，10 堂課搞定" },
                    ],
                  },
                ].map((col) => (
                  <div
                    key={col.name}
                    className={`rounded-2xl border-2 ${col.style} p-4`}
                  >
                    <div className="flex items-center justify-between mb-3">
                      <h3 className={`text-base font-black ${col.headerColor}`}>
                        {col.name}
                      </h3>
                      <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-background/60 border border-border">
                        {col.badge}
                      </span>
                    </div>
                    <ul className="space-y-2">
                      {col.items.map((item) => (
                        <li key={item.text} className="flex items-start gap-2 text-sm">
                          {item.ok ? (
                            <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                          ) : (
                            <X className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                          )}
                          <span className={item.ok ? "font-bold" : "text-muted-foreground"}>
                            {item.text}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              {/* Bottom CTA */}
              <div className="mt-6 rounded-2xl bg-gradient-to-r from-primary/10 via-accent/10 to-primary/10 border-2 border-primary/30 p-4 sm:p-5 flex flex-col sm:flex-row items-center gap-3 sm:gap-4">
                <div className="flex-1 text-center sm:text-left">
                  <p className="text-sm sm:text-base font-black">
                    與其花半年時間自己摸索，不如<span className="text-primary">花一杯咖啡的錢</span>跟亞洲 TOP 10 直接學
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => goCheckout()}
                  className="shrink-0 px-5 py-2.5 rounded-xl font-black text-sm bg-gradient-to-r from-primary to-accent text-white shadow-lg shadow-primary/20 hover:shadow-xl hover:scale-[1.02] transition-all inline-flex items-center gap-1.5"
                >
                  <ShoppingCart className="w-4 h-4" />
                  立即加入
                </button>
              </div>
            </section>

            {/* Testimonials — 學員真實見證 */}
            <section className="py-7 sm:py-10">
              <div className="mb-6 text-center sm:text-left">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-emerald-500/15 to-teal-500/15 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 text-xs font-black mb-3">
                  <Sparkles className="w-3.5 h-3.5" />
                  學員真實見證
                </div>
                <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black leading-tight">
                  學完之後，他們的<span className="text-primary">人生開始不一樣</span>
                </h2>
                <p className="text-sm sm:text-base text-muted-foreground mt-2 leading-relaxed">
                  以下為學員實際傳來的訊息與回饋（部分文字經學員同意去識別化處理）
                </p>
              </div>

              {/* Horizontal scroll rail */}
              <div className="relative -mx-4 sm:-mx-6 lg:mx-0">
                <div
                  className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-4 px-4 sm:px-6 lg:px-1 [scrollbar-width:thin] scroll-smooth"
                  style={{ scrollbarColor: "hsl(var(--primary) / 0.4) transparent" }}
                >
                  {/* Card 1 — Real LINE chat screenshot (featured) */}
                  <div className="shrink-0 snap-start w-[280px] sm:w-[320px] rounded-2xl overflow-hidden border-2 border-primary/50 bg-gradient-to-br from-primary/10 to-accent/10 shadow-2xl shadow-primary/20 relative">
                    <div className="absolute top-3 left-3 z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-yellow-400 text-black text-[10px] font-black shadow-md">
                      <Flame className="w-3 h-3" />
                      真實對話
                    </div>
                    <div className="aspect-[9/16] bg-muted overflow-hidden">
                      <img
                        src={testimonialChat1}
                        alt="學員接到第一個案子的 LINE 對話"
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                    </div>
                    <div className="p-4 bg-card/80 backdrop-blur">
                      <p className="text-sm font-black mb-1">「接到第一個案子！」</p>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        學員上完課後實際開單接案，從學習到變現只花了幾週時間
                      </p>
                    </div>
                  </div>

                  {/* Text testimonials — quote style cards */}
                  {[
                    {
                      quote: "原本完全沒有影音背景，跟著老師的 SOP 走，第三週就做出可以給客戶看的成品。",
                      name: "陳同學",
                      role: "行銷企劃 · 30+",
                      result: "3 週內產出第一支商用影片",
                      gradient: "from-orange-500/15 to-yellow-500/10",
                      avatar: "from-orange-400 to-red-500",
                    },
                    {
                      quote: "人物一致性那一段太神，以前用 AI 做廣告主角一直換臉，現在客戶直接讚到不行。",
                      name: "Lin 設計師",
                      role: "自由接案設計師",
                      result: "客戶滿意度大幅提升",
                      gradient: "from-primary/15 to-accent/10",
                      avatar: "from-purple-400 to-pink-500",
                    },
                    {
                      quote: "陪跑社群超有用，遇到問題隨時問，老師跟學員都會幫忙，少走超多彎路。",
                      name: "Wang 創業家",
                      role: "電商品牌主理人",
                      result: "省下半年自學時間",
                      gradient: "from-emerald-500/15 to-teal-500/10",
                      avatar: "from-emerald-400 to-teal-500",
                    },
                    {
                      quote: "課程把報價、交付流程都拆得很細，我終於敢開口跟客戶談 AI 影片的價錢了。",
                      name: "Huang 自由工作者",
                      role: "斜槓副業中",
                      result: "成功接到首筆 5 位數訂單",
                      gradient: "from-blue-500/15 to-cyan-500/10",
                      avatar: "from-blue-400 to-cyan-500",
                    },
                    {
                      quote: "10 堂課的份量很扎實，每一堂都直接給工作流，回家當天就能複製操作。",
                      name: "Tsai 影像工作者",
                      role: "傳統影視轉型中",
                      result: "工作效率提升 5 倍",
                      gradient: "from-rose-500/15 to-pink-500/10",
                      avatar: "from-rose-400 to-pink-500",
                    },
                  ].map((t, i) => (
                    <div
                      key={i}
                      className={`shrink-0 snap-start w-[280px] sm:w-[320px] rounded-2xl border-2 border-border bg-gradient-to-br ${t.gradient} via-card p-5 flex flex-col hover:border-primary/40 transition-all`}
                    >
                      {/* Stars */}
                      <div className="flex gap-0.5 mb-3">
                        {[...Array(5)].map((_, s) => (
                          <svg key={s} className="w-4 h-4 fill-yellow-400" viewBox="0 0 20 20">
                            <path d="M10 1l2.7 5.5 6 .9-4.3 4.2 1 6L10 14.8 4.6 17.6l1-6L1.3 7.4l6-.9z" />
                          </svg>
                        ))}
                      </div>
                      {/* Quote */}
                      <p className="text-sm leading-relaxed mb-4 flex-1 font-medium">
                        「{t.quote}」
                      </p>
                      {/* Result badge */}
                      <div className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-primary/10 border border-primary/20 text-[11px] font-black text-primary mb-3 self-start">
                        <CheckCircle className="w-3 h-3" />
                        {t.result}
                      </div>
                      {/* Author */}
                      <div className="flex items-center gap-3 pt-3 border-t border-border">
                        <div
                          className={`w-10 h-10 rounded-full bg-gradient-to-br ${t.avatar} flex items-center justify-center text-white font-black text-sm shadow-md`}
                        >
                          {t.name[0]}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-black truncate">{t.name}</div>
                          <div className="text-xs text-muted-foreground truncate">{t.role}</div>
                        </div>
                      </div>
                    </div>
                  ))}

                  {/* Tail CTA card */}
                  <div className="shrink-0 snap-start w-[280px] sm:w-[320px] rounded-2xl border-2 border-dashed border-primary/40 bg-gradient-to-br from-primary/5 to-accent/5 p-5 flex flex-col items-center justify-center text-center">
                    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center mb-3 shadow-lg">
                      <ArrowRight className="w-6 h-6 text-white" />
                    </div>
                    <p className="text-base font-black mb-2">下一位<br />會不會就是你？</p>
                    <p className="text-xs text-muted-foreground mb-4 leading-relaxed">
                      加入後也可以分享你的成果，讓更多人看見
                    </p>
                    <button
                      type="button"
                      onClick={() => goCheckout()}
                      className="px-4 py-2 rounded-xl font-black text-xs bg-gradient-to-r from-primary to-accent text-white shadow-lg inline-flex items-center gap-1.5"
                    >
                      <ShoppingCart className="w-3.5 h-3.5" />
                      立即加入
                    </button>
                  </div>
                </div>

                {/* Scroll hint */}
                <div className="flex items-center justify-center gap-1.5 mt-2 text-xs text-muted-foreground">
                  <ArrowRight className="w-3 h-3" />
                  <span>左右滑動看更多學員見證</span>
                </div>
              </div>
            </section>

            {/* FAQ */}
            <section className="py-7 sm:py-10">
              <div className="mb-6 text-center sm:text-left">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 border border-primary/30 text-primary text-xs font-black mb-3">
                  <HelpCircle className="w-3.5 h-3.5" />
                  常見問題
                </div>
                <h2 className="text-2xl sm:text-3xl font-black">
                  購買前的<span className="text-primary">常見疑問</span>
                </h2>
                <p className="text-sm text-muted-foreground mt-1">沒看到你的問題？歡迎透過 LINE 客服直接詢問</p>
              </div>

              <div className="space-y-2.5">
                {FAQS.map((f, i) => (
                  <details
                    key={f.q}
                    className="group rounded-2xl bg-card border-2 border-border hover:border-primary/40 transition-all overflow-hidden"
                  >
                    <summary className="cursor-pointer list-none flex items-start gap-3 p-4 sm:p-5 select-none">
                      <span className="shrink-0 w-7 h-7 rounded-lg bg-gradient-to-br from-primary to-accent text-white text-xs font-black flex items-center justify-center mt-0.5">
                        {i + 1}
                      </span>
                      <span className="flex-1 text-sm sm:text-base font-bold leading-snug pt-1">{f.q}</span>
                      <ChevronDown className="w-5 h-5 text-muted-foreground shrink-0 mt-1 transition-transform group-open:rotate-180" />
                    </summary>
                    <div className="px-4 sm:px-5 pb-5 pl-14 sm:pl-[60px] text-sm leading-relaxed text-muted-foreground">
                      {f.a}
                    </div>
                  </details>
                ))}
              </div>
            </section>

            {/* Funding banner */}
            <section className="py-6">
              <div className="rounded-2xl bg-gradient-to-r from-orange-500/10 via-red-500/10 to-orange-500/10 border-2 border-orange-500/40 p-5 text-center">
                <div className="inline-flex items-center gap-2 mb-2">
                  <Users className="w-5 h-5 text-orange-600" />
                  <p className="text-sm font-bold text-orange-700 dark:text-orange-400">募資已突破目標！感謝支持</p>
                </div>
                <p className="text-sm sm:text-base font-bold">
                  截止前下單享募資優惠價，結束後恢復原價
                </p>
              </div>
            </section>
          </main>

          <aside className="hidden lg:block lg:sticky lg:top-24 lg:self-start lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:[scrollbar-width:thin]">{sidebar}</aside>
        </div>
      </div>
      <Footer />
      {/* Mobile bottom buy bar */}
      <div
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-background/95 backdrop-blur border-t border-border px-3 pt-3 flex items-center gap-3"
        style={{ paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}
      >
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between text-[11px] mb-1">
            <span className="font-bold inline-flex items-center gap-1 truncate">
              <Flame className="w-3 h-3 text-orange-500 shrink-0" />
              <span className="tabular-nums">{animatedCount}</span>
              <span className="text-muted-foreground font-normal">/ {campaign?.targetCount ?? 100} 人</span>
            </span>
            <span className="font-black text-primary tabular-nums shrink-0 ml-2">{animatedPercent}%</span>
          </div>
          <div className="h-1.5 rounded-full bg-muted overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${progressWidth}%` }}
              transition={{ duration: 1.2, ease: "easeOut" }}
              className="h-full bg-gradient-to-r from-primary via-accent to-primary rounded-full"
            />
          </div>
        </div>
        <button
          type="button"
          onClick={() => goCheckout()}
          disabled={loadingData}
          className="px-5 py-3 rounded-xl font-black text-sm bg-gradient-to-r from-primary to-accent text-white shadow-lg disabled:opacity-50 inline-flex items-center gap-1.5"
        >
          <ShoppingCart className="w-4 h-4" />
          選擇方案
        </button>
      </div>
      <div className="lg:hidden h-24" style={{ height: "calc(5rem + env(safe-area-inset-bottom))" }} />
      {/* Vibecoding info modal */}
      <AnimatePresence>
        {showVibeModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            onClick={() => setShowVibeModal(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-lg rounded-2xl bg-card border-2 border-primary/30 shadow-2xl shadow-primary/20 overflow-hidden"
            >
              <button
                type="button"
                onClick={() => setShowVibeModal(false)}
                className="absolute top-3 right-3 w-8 h-8 rounded-full bg-muted/60 hover:bg-muted flex items-center justify-center transition-colors z-10"
                aria-label="關閉"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="p-6 sm:p-8">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-bold mb-3">
                  <Sparkles className="w-3.5 h-3.5" />
                  加碼贈送
                </div>
                <h3 className="text-xl sm:text-2xl font-black mb-3">
                  AI 創業家 Vibecoding 課程
                </h3>
                <p className="text-sm text-muted-foreground leading-relaxed mb-4">
                  {vibeDesc}
                </p>
                <ul className="space-y-2 mb-5">
                  {vibeFeatures.map((t) => (
                    <li key={t} className="flex gap-2 text-sm">
                      <Check className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
                <a
                  href="/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-bold text-primary hover:underline"
                >
                  了解更多 AI 創業家課程
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
              <div className="p-4 sm:p-5 border-t border-border bg-muted/20 flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={() => setShowVibeModal(false)}
                  className="flex-1 px-4 py-2.5 rounded-xl font-bold text-sm border-2 border-border hover:border-primary/40 transition-all"
                >
                  關閉
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCode("ai-video-startup");
                    setShowVibeModal(false);
                    goCheckout("ai-video-startup");
                  }}
                  className="flex-1 px-4 py-2.5 rounded-xl font-black text-sm bg-gradient-to-r from-primary to-accent text-white shadow-lg inline-flex items-center justify-center gap-1.5"
                >
                  <ShoppingCart className="w-4 h-4" />
                  選擇此方案
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
