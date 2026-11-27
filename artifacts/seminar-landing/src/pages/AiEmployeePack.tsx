import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import { MotionConfig } from "framer-motion";
import { PACK, PLANS, CHECKOUT_UTM_KEYS, type PlanKey } from "@/config/aiEmployeePack";
import { BlurFade } from "@/components/magicui/blur-fade";
import { MagicCard, MAGIC_CARD_CSS } from "@/components/magicui/magic-card";
import { FlickeringGrid } from "@/components/magicui/flickering-grid";

// 一頁式銷售頁：「Grok Bot 員工包」初階 US$29／進階 US$69（v3：創辦人精華＋工具→改變→商機）。
// 設定與結帳網址見 src/config/aiEmployeePack.ts。追蹤沿用全站已載入的 Meta Pixel 與 GA4，不新增套件、不帶客戶資料。

type Analytics = { fbq?: (...a: unknown[]) => void; gtag?: (...a: unknown[]) => void };
const w = () => window as unknown as Analytics;

function track(fb: { name: string; custom?: boolean; params?: Record<string, unknown> } | null, ga: { name: string; params?: Record<string, unknown> } | null) {
  try { if (fb) w().fbq?.(fb.custom ? "trackCustom" : "track", fb.name, fb.params ?? {}); } catch { /* 追蹤不能影響頁面 */ }
  try { if (ga) w().gtag?.("event", ga.name, ga.params ?? {}); } catch { /* 追蹤不能影響頁面 */ }
}

/** 結帳網址：常數本身＋目前網址上的 utm 參數（用 & 接在網址原有的參數後面），沒有就不加。 */
function checkoutHref(plan: PlanKey): string {
  const base = PLANS[plan].checkout;
  if (typeof window === "undefined") return base;
  try {
    const q = new URLSearchParams(window.location.search);
    const extra = CHECKOUT_UTM_KEYS
      .map(k => [k, q.get(k)] as const)
      .filter((kv): kv is readonly [typeof kv[0], string] => !!kv[1])
      .map(([k, v]) => `${k}=${encodeURIComponent(v.slice(0, 200))}`);
    return extra.length ? `${base}&${extra.join("&")}` : base;
  } catch { return base; }
}

function trackCheckout(plan: PlanKey, position: string) {
  const p = PLANS[plan];
  track(
    { name: "InitiateCheckout", params: { content_name: `${PACK.name} ${p.name}`, content_ids: [p.productId], content_type: "product", value: p.price, currency: PACK.currency, plan, position } },
    { name: "begin_checkout", params: { items: [{ item_id: p.productId, item_name: `${PACK.name} ${p.name}`, price: p.price }], value: p.price, currency: PACK.currency, plan, position } },
  );
}

/** 待老闆補的內容：照原文顯示，黃底標示。 */
function Todo({ children }: { children: ReactNode }) {
  return <span className="aep-todo">{children}</span>;
}

/** 購買按鈕。初階是次要樣式、進階是主要樣式；全部都連到 config 的兩個常數。 */
function BuyButton({ plan, position, label }: { plan: PlanKey; position: string; label?: string }) {
  const p = PLANS[plan];
  const text = label ?? `我要買${plan === "basic" ? "初階" : "進階"}｜US$${p.price}`;
  return (
    <a
      className={`aep-btn ${plan === "advanced" ? "aep-btn-primary aep-btn-lg" : "aep-btn-secondary"}`}
      href={checkoutHref(plan)}
      data-plan={plan}
      data-position={position}
      data-testid={`buy-${plan}-${position}`}
      onClick={(e) => { e.currentTarget.href = checkoutHref(plan); trackCheckout(plan, position); }}
    >{text}</a>
  );
}

function BuyPair({ position }: { position: string }) {
  return (
    <div className="aep-buy-pair">
      <BuyButton plan="basic" position={position} />
      <BuyButton plan="advanced" position={position} />
    </div>
  );
}

function ScrollLink({ to, children, className = "aep-scroll" }: { to: string; children: ReactNode; className?: string }) {
  return (
    <a className={className} href={`#${to}`} onClick={(e) => {
      e.preventDefault();
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      document.getElementById(to)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
      history.replaceState(null, "", `#${to}`);
    }}>{children}</a>
  );
}

function H2({ children, className }: { children: ReactNode; className?: string }) {
  return <BlurFade><h2 className={className}>{children}</h2></BlurFade>;
}

/** 段落標籤：① 你拿到的工具／② 你會有的改變／③ 你能抓住的商機。 */
function PartTag({ children }: { children: ReactNode }) {
  return <span className="aep-part">{children}</span>;
}

/** 待補的圖：灰色框＋說明文字。 */
function Placeholder({ label, className = "", children }: { label: string; className?: string; children?: ReactNode }) {
  return (
    <div className={`aep-ph ${className}`} role="img" aria-label={label}>
      <span>〔圖〕{label}</span>
      {children}
    </div>
  );
}

function TechBackdrop({ opacity = 0.2 }: { opacity?: number }) {
  return (
    <div className="aep-backdrop" aria-hidden="true">
      <FlickeringGrid squareSize={3} gridGap={7} flickerChance={0.12} color="#8B6B4A" maxOpacity={opacity} />
    </div>
  );
}

function Accordion({ items, onOpen }: { items: { title: ReactNode; body: ReactNode }[]; onOpen?: (i: number) => void }) {
  const [open, setOpen] = useState(-1);
  const base = useId();
  return (
    <div className="aep-acc">
      {items.map((it, i) => {
        const isOpen = open === i;
        return (
          <div key={i} className="aep-acc-item">
            <h3 className="aep-acc-h">
              <button
                type="button"
                className="aep-acc-head"
                aria-expanded={isOpen}
                aria-controls={`${base}-${i}`}
                onClick={() => { setOpen(isOpen ? -1 : i); if (!isOpen) onOpen?.(i); }}
              >
                <span>{it.title}</span><span aria-hidden="true">{isOpen ? "－" : "＋"}</span>
              </button>
            </h3>
            <div className="aep-acc-body" id={`${base}-${i}`} hidden={!isOpen}>{it.body}</div>
          </div>
        );
      })}
    </div>
  );
}

function CopyQuote({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="aep-quote">
      <q>{text}</q>
      <button type="button" onClick={() => {
        navigator.clipboard?.writeText(text).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 2000); }).catch(() => {});
      }}>{copied ? "已複製" : "一鍵複製"}</button>
      <span className="aep-sr" aria-live="polite">{copied ? "已複製" : ""}</span>
    </div>
  );
}

// ───────────────────────── 內容資料 ─────────────────────────

const START_LINE = "請讀 AI帶我做.md，一步一步帶我做";

const PAINS = [
  "什麼事都自己扛：寫文、做圖、回訊息、找客戶，一天就沒了。",
  "社群要天天發，一篇就耗掉一個晚上；留言私訊漏回一則，可能就漏掉一個客人。",
  "想用 AI，可是每開一個新對話，就要重講一次品牌和口氣。",
  "聽說可以「建 AI 員工」，一看教學全是程式碼，直接放棄。",
  "想請小編、請業務助理，但現在還請不起。",
];

const TOOL_FILES = [
  { title: "① 先看我（圖文教學）.pdf", body: "給你看的。一步一張圖，每一步都有「做完應該看到什麼」檢查清單。初階 89 頁、進階 178 頁。" },
  { title: "② 交給 AI 帶你做.txt", body: "最省事的用法。複製裡面那一句，貼給你的 Grok Bot，它就從第 0 步開始帶你。" },
  { title: "③ 給 AI 讀的資料", body: "給 AI 讀的，你不用打開。裡面是技能、角色、每一步的提示詞和檢查清單。" },
];

const BASIC_WORK: [string, string][] = [
  ["總經理派工", "你說一句需求 → 派給對的員工 → 每天回報進度"],
  ["社群寫手", "學你以前的貼文 → 用你的口氣寫貼文草稿"],
  ["生圖（Atlas Cloud）", "貼文配圖 → 先報價，你同意才生"],
  ["排程官（Zernio）", "排程發文 → 你核准才發"],
  ["私訊管家（Zernio）", "整理留言和私訊 → 擬好回覆，你核准才送"],
];
const ADVANCED_WORK: [string, string][] = [
  ["業務開發助理", "找名單 → 寫個人化開發信 → 你同意才用 Resend 寄 → 第 3、7 天跟進"],
  ["數據小鎮", "每一步的產出自動登記 → 用網址打開看板"],
  ["生成影片", "配音 → 第一支影片草稿"],
  ["電商詳情頁", "上傳商品照 → 6 張 1:1 詳情頁圖 → 一整頁詳情頁草稿"],
  ["廣告數據分析（Apify）", "收集 Meta 廣告檔案庫和競品廣告 → 投放策略"],
  ["投廣告", "3 張圖＋文案放上廣告管理員 → 先暫停，你按開跑才會花錢"],
];

const BASIC_BATCHES: [string, string][] = [
  ["第 1 批｜公司規矩（7 個）", "建組織、總經理派工規則、需求單分派、成品交件、知識庫先查後寫回、待核准清單、每日回報"],
  ["第 2 批｜社群經營（9 個）", "品牌文案口氣、社群寫手流程、知識型圖文懶人包、Threads 話題文、留言關鍵字導流、發文登記、Zernio 排程發文、Zernio 留言私訊、Zernio 社群數據報告"],
  ["第 3 批｜生圖（1 個）", "Atlas Cloud 貼文圖"],
];
const ADVANCED_BATCHES: [string, string][] = [
  ["第 1 批｜公司規矩（13 個）", "初階的公司規矩，再加聊天接單、公司 OKR、連線檢查清單、Grok Bot 新手引導、數據小鎮建置與登記等"],
  ["第 2 批｜行政與社群（11 個）", "初階的社群技能，再加財務行政、Zernio 投廣告"],
  ["第 3 批｜市場與企劃（5 個）", "市場開發、銷講腳本、專欄寫作、短影音腳本、短影音剪輯流程"],
  ["第 4 批｜影片與設計（11 個）", "短劇導演、角色設定、電商詳情頁六張圖、商品視覺、圖生影片／文生影片／短影音提示詞、影片連貫、編劇、劇本修改、分鏡"],
  ["第 5 批｜生圖與開發客戶（4 個）", "Atlas Cloud 貼文圖、找名單、開發信草稿、跟進序列"],
];
const ROLES_BASIC = "總經理、個人助理、行銷副總、點子王、社群數據分析師、私訊管家、平台寫手（每個平台一位）、平台排程官（每個平台一位）、Meta 發文專員（有 FB／IG 才建）、客服主管";
const ROLES_ADVANCED = "初階的角色，再加治理審查員、市場開發副總、行政副總、廣告投放專員、產品市場分析經理、企劃部主任、短影音腳本寫手、商品腳本寫手、分鏡導演、動態提示詞工程師、平面設計師、電商詳情頁設計師、市場開發專員、業務開發助理、財務行政助理等；另有 2 個選配（產品線組、課程教學設計師）";

const DEMOS = [
  { img: "跟總經理說一句「這週幫我排 3 篇 IG」→ 總經理派工給點子王、寫手、排程官。", text: "你只講一句需求，總經理會派給對的員工。" },
  { img: "寫手交出貼文草稿和配圖，放進「待核准清單」。", text: "貼文和圖都先給你看，你說「可以」才排程。" },
  { img: "（進階）業務開發助理交出開發信草稿，等你按同意才寄。", text: "名單和信都先給你看，你同意才寄出。" },
];

const CHANGES: [string, string, string][] = [
  ["早上", "打開手機，先煩今天要發什麼", "總經理已經把今天的待辦和草稿整理好"],
  ["寫文做圖", "自己想題目、寫文案、找圖，一篇一個晚上", "寫手用你的口氣交草稿、配好圖，你看一眼改一改"],
  ["留言私訊", "一則一則回，漏回就漏客人", "私訊管家先擬好回覆，你按同意就送出"],
  ["找客戶（進階）", "一家一家找、一封一封寫，寫完沒空跟進", "業務助理找名單、寫信、提醒跟進，你只負責按同意"],
  ["你的角色", "員工、小編、業務、客服全包", "老闆：看草稿、做決定、按同意"],
];

const OPPORTUNITIES = [
  { tier: "初階", title: "天天有內容，品牌不斷線", before: "忙起來就停更，粉絲忘了你。", now: "AI 小編每週先排好草稿和圖，你核准就發。", can: "多經營一個平台、固定出內容，讓客人一直看得到你。" },
  { tier: "初階", title: "每一則留言，都有人接", before: "私訊回不完，詢問放到冷掉。", now: "私訊管家先擬回覆、留言關鍵字自動導流，你按同意就送。", can: "把詢問接成對話，不再漏掉想買的人。" },
  { tier: "進階", title: "自己的業務助理，主動找客戶", before: "沒時間開發，只能等客人上門。", now: "AI 找公開名單、寫個人化開發信、第 3、7 天提醒跟進，每封你同意才寄。", can: "每週固定接觸一批新的潛在客戶。（Resend 免費方案每天 100 封，足夠起步。）" },
  { tier: "進階", title: "影片和詳情頁，不用外包也能先做草稿", before: "一支影片、一頁詳情頁，要找人做、要等、要錢。", now: "AI 先做出影片草稿、6 張詳情頁圖和整頁草稿。", can: "新品上架、活動宣傳更快，自己決定要不要再找人精修。" },
  { tier: "進階", title: "廣告先研究再投，不再亂花錢", before: "看別人投廣告，不知道從哪開始。", now: "AI 先收集競品廣告做策略，再把廣告建成「暫停」，你按開跑才花錢。", can: "用小預算測試，看清楚數據再加碼。" },
];

const PLAN_ROWS: [string, string, string][] = [
  ["圖文教學 PDF（一步一張圖）", "✓（89 頁）", "✓（178 頁）"],
  ["「交給 AI 帶你做」一句話啟動", "✓", "✓"],
  ["技能數量", "17 個", "44 個"],
  ["角色（AI 員工）數量", "10 個", "27 個（含 2 個選配）"],
  ["00 讀我、註冊平台", "✓", "✓"],
  ["01–03 裝技能、裝角色、綁定", "✓", "✓"],
  ["04 第一次試跑", "✓", "✓"],
  ["05 生圖（Atlas Cloud，先報價才生）", "✓", "✓"],
  ["06 發文回文（Zernio，你核准才發）", "✓", "✓"],
  ["07 自動開發客戶（找名單、開發信、跟進）", "—", "✓"],
  ["08 數據小鎮（你自己的資料庫和看板）", "—", "✓"],
  ["09 生成影片（配音、第一支影片草稿）", "—", "✓"],
  ["10 電商詳情頁（6 張詳情頁圖）", "—", "✓"],
  ["11 廣告數據分析（競品廣告研究）", "—", "✓"],
  ["12 投廣告（Meta，先建成暫停）", "—", "✓"],
  ["其他平台用法（Claude Code／Codex）", "✓", "✓"],
  ["之後的改版", "✓", "✓"],
];

const VALUE_STACK: [string, string][] = [
  ["一整套 AI 公司組織圖和角色說明（初階 10 位／進階 27 位）", "自己摸索怎麼分工、怎麼派工，試錯多久不一定"],
  ["寫好的技能（初階 17 個／進階 44 個），每個都有步驟和檢查清單", "自己一個一個寫、一個一個測"],
  ["「先草稿、你同意才送出」的安全規則，寫進每一步", "自己想護欄，出錯才發現"],
  ["每一步的提示詞，複製貼上就能用", "自己試哪句話 AI 才聽得懂"],
  ["圖文教學 PDF（初階 89 頁／進階 178 頁）", "自己找教學、拼湊資料"],
  ["「交給 AI 帶你做」：AI 一次教你一步", "自己卡關、自己查"],
  ["之後的改版，免費給購買者", "工具一改版就要重來"],
  ["創辦人花 US$20,000 試錯換來的整套流程", "你自己的錢和時間"],
];

const COMPARE: [string, string, string, string][] = [
  ["誰要學", "你", "你（或你請的人）", "你的 AI"],
  ["花多少", "你的時間，試錯多久不一定", "每月薪水或一筆課程費（自己填填看）", "一次 US$29／US$69"],
  ["拿到什麼", "一堆零散的指令", "影片、筆記，或一個人的工時", "一整套技能、角色、步驟，裝在你的 Grok Bot 裡"],
  ["換人、換對話", "從頭再講一次", "人走了，經驗也帶走", "規矩寫在技能裡，AI 每次都照做"],
  ["安全規則", "要自己想", "看人", "發布、花錢、寄信一律等你同意"],
];

const FIT_YES = [
  "是一人公司、小團隊老闆，或自己經營品牌，社群和客人都自己顧",
  "想直接用一套已經在跑的系統，不想再從零摸索",
  "不會寫程式，但願意照著步驟複製、貼上、按確認",
  "已經有，或願意開 Grok Bot 付費方案",
  "想讓 AI 先做草稿，自己只負責看和決定",
  "（進階）想讓 AI 幫忙找客戶、寫開發信、做影片、投廣告",
];
const FIT_NO = [
  "想找一台印鈔機：按一個鍵，AI 就自己全自動賺錢（這一包是幫你建系統，每一步都要你確認）",
  "還不想付 Grok Bot 的月費",
  "人在中國大陸或俄羅斯（用不了 X 和 Grok）",
  "期待看影片課、跟老師互動（這一包是圖文＋AI 帶做，不附影片）",
  "只用手機、沒有電腦（建議用電腦操作；進階第 09 步還要在電腦上裝影片工具）",
];

const COSTS: [string, string, string, string][] = [
  ["員工包", "US$29", "US$69", "一次付清（售價未含稅）"],
  ["Grok Bot", "必要", "必要", "Premium 每月約 US$30 起，付給 X"],
  ["Zernio（排程發文、回留言私訊）", "✓", "✓", "前 2 個連接帳號免費；第 3–10 個每個每月 US$6。每個社群帳號（進階還有廣告帳號）各算一個；X 另外照用量從預付餘額扣"],
  ["Notion", "✓", "✓", "免費方案就能開始"],
  ["Atlas Cloud（生圖）", "✓", "✓", "依用量計費；每次生圖前 AI 會先報價，你同意才生"],
  ["Supabase、Vercel（數據小鎮）", "—", "✓", "免費方案就能開始；Vercel 免費版限個人或非商業用途，正式做生意可能要升級（Pro 每月 US$20）"],
  ["Resend（寄開發信）", "—", "✓", "免費每月 3,000 封、每天 100 封，超過自付；要有自己的網域"],
  ["Apify（找名單、收集廣告資料）", "—", "✓", "依 Apify 官方方案"],
  ["ElevenLabs（影片配音）", "—", "✓", "依 ElevenLabs 官方方案"],
  ["社群平台註冊", "✓", "✓", "免費"],
];

const SAFE_CARDS: [string, string][] = [
  ["發文", "貼文和圖先進「待核准清單」，你說可以才排程。"],
  ["回覆", "留言、私訊先擬草稿，你核准才送出。"],
  ["花錢", "生圖前先報價；任何要付費的動作先問你。"],
  ["寄信／投廣告（進階）", "開發信你同意才寄，每封有退訂連結、只用公開資料；廣告先建成「暫停」，你按開跑才會花錢。"],
];

/** FAQ：answer 是畫面上的內容；ld 是給 FAQPage 結構化資料的純文字（不含待確認文字；整題待確認就是 null，不放進結構化資料）。 */
const FAQ: { q: string; a: ReactNode; ld: string | null }[] = [
  {
    q: "Q1：我不會寫程式，可以用嗎？",
    a: <p>可以。這一包就是寫給不會寫程式的人。每一步都是複製、貼上、按確認，而且有圖文 PDF，一步一張圖。最省事的方式是貼一句話給 Grok Bot，讓它一步一步帶你。（進階第 09 步要在電腦上裝影片工具，AI 一樣會帶你裝。）</p>,
    ld: "可以。這一包就是寫給不會寫程式的人。每一步都是複製、貼上、按確認，而且有圖文 PDF，一步一張圖。最省事的方式是貼一句話給 Grok Bot，讓它一步一步帶你。（進階第 09 步要在電腦上裝影片工具，AI 一樣會帶你裝。）",
  },
  {
    q: "Q2：這真的是創辦人自己在用的嗎？",
    a: <p>是。員工包裡的組織、技能和流程，來自 AI大學 自己每天在跑的 AI 公司，再整理成新手也能照做的版本。你的品牌資料、帳號、名單都用你自己的；我們的帳號和客戶資料不在裡面。</p>,
    ld: "是。員工包裡的組織、技能和流程，來自 AI大學 自己每天在跑的 AI 公司，再整理成新手也能照做的版本。你的品牌資料、帳號、名單都用你自己的；我們的帳號和客戶資料不在裡面。",
  },
  {
    q: "Q3：一定要有 Grok Bot 嗎？",
    a: <p>要。整包是照 Grok Bot 寫的，需要含 Grok Bot 的付費方案（X Premium 每月約 US$30 起，Free 和 Plus 不含）。月費付給 X，不含在員工包裡。<Todo>【待確認：是否補一句「技能檔是通用格式，Claude Code／Codex 也有附用法，但不保證每一步都能照做」】</Todo></p>,
    ld: "要。整包是照 Grok Bot 寫的，需要含 Grok Bot 的付費方案（X Premium 每月約 US$30 起，Free 和 Plus 不含）。月費付給 X，不含在員工包裡。",
  },
  {
    q: "Q4：買了之後，就能賺到跟你一樣多嗎？",
    a: <p>沒有人能保證。員工包給你的是我現在在用的系統，讓你不用從零摸索；但成果跟你的產品、市場和你怎麼用有關。AI 員工會寫草稿、做圖、整理回覆、找名單，要不要發、要不要寄、要不要花錢，都是你決定。</p>,
    ld: "沒有人能保證。員工包給你的是我現在在用的系統，讓你不用從零摸索；但成果跟你的產品、市場和你怎麼用有關。AI 員工會寫草稿、做圖、整理回覆、找名單，要不要發、要不要寄、要不要花錢，都是你決定。",
  },
  {
    q: "Q5：初階和進階差在哪？要買哪一個？",
    a: <p>初階 US$29 是社群經營：寫貼文、做圖、排程、回留言和私訊（第 00–06 步）。進階 US$69 包含初階全部，再加開發客戶、數據小鎮、影片、電商詳情頁、廣告數據分析和投廣告（第 00–12 步）。只想先把社群顧好，選初階；想讓 AI 也幫你找客戶、做影片、投廣告，選進階。</p>,
    ld: "初階 US$29 是社群經營：寫貼文、做圖、排程、回留言和私訊（第 00–06 步）。進階 US$69 包含初階全部，再加開發客戶、數據小鎮、影片、電商詳情頁、廣告數據分析和投廣告（第 00–12 步）。只想先把社群顧好，選初階；想讓 AI 也幫你找客戶、做影片、投廣告，選進階。",
  },
  {
    q: "Q6：除了員工包，還要花什麼錢？",
    a: <p>必要的是 Grok Bot 付費方案。其他工具大多有免費額度：Zernio 前 2 個帳號免費，Notion 用免費方案就行，Atlas Cloud 生圖依用量、每次先報價。進階還會用到 Supabase、Vercel、Resend、Apify、ElevenLabs，詳見上面「<ScrollLink to="check" className="aep-inline-link">會花多少錢</ScrollLink>」。AI 只要碰到要付錢的事，一定先問你。</p>,
    ld: "必要的是 Grok Bot 付費方案。其他工具大多有免費額度：Zernio 前 2 個帳號免費，Notion 用免費方案就行，Atlas Cloud 生圖依用量、每次先報價。進階還會用到 Supabase、Vercel、Resend、Apify、ElevenLabs，詳見上面「會花多少錢」。AI 只要碰到要付錢的事，一定先問你。",
  },
  {
    q: "Q7：AI 會不會亂發文、亂花錢、亂寄信？",
    a: <p>不會自己做。員工包規定：花錢、發布、寄信，都要等你按同意。貼文先進待核准清單，廣告先建成暫停，開發信你同意才寄。</p>,
    ld: "不會自己做。員工包規定：花錢、發布、寄信，都要等你按同意。貼文先進待核准清單，廣告先建成暫停，開發信你同意才寄。",
  },
  {
    q: "Q8：我在哪些地區不能用？",
    a: <p>中國大陸和俄羅斯用不了（連不到 X 和 Grok）。帳號登記在歐盟、英國、澳洲、冰島、列支敦士登、挪威的話，不能在 X 上「@bot」，但 Grok Bot App 照樣能用，員工包的步驟都在 App 裡做。</p>,
    ld: "中國大陸和俄羅斯用不了（連不到 X 和 Grok）。帳號登記在歐盟、英國、澳洲、冰島、列支敦士登、挪威的話，不能在 X 上「@bot」，但 Grok Bot App 照樣能用，員工包的步驟都在 App 裡做。",
  },
  {
    q: "Q9：有附教學影片嗎？",
    a: <p>沒有。員工包是圖文教學 PDF，加上 AI 一步一步帶你做。想看真人示範、從零帶你建一整個 AI 團隊，可以參考頁面最下方的課程。</p>,
    ld: "沒有。員工包是圖文教學 PDF，加上 AI 一步一步帶你做。想看真人示範、從零帶你建一整個 AI 團隊，可以參考頁面最下方的課程。",
  },
  {
    q: "Q10：怎麼收到檔案？",
    a: <p><Todo>【待確認：交付方式。建議寫「付款完成後，到 AI 大學會員後台下載」】</Todo></p>,
    ld: null,
  },
  {
    q: "Q11：可以分享給朋友，或拿去賣嗎？",
    a: <p>不行。授權限購買者本人或其公司內部使用（可以給你的同事和你的 AI 員工用），也可以自己修改內容；但不可以轉售、轉傳給沒有購買的人、公開分享，或重新包裝拿去賣。每一頁都有 AI大學 浮水印。</p>,
    ld: "不行。授權限購買者本人或其公司內部使用（可以給你的同事和你的 AI 員工用），也可以自己修改內容；但不可以轉售、轉傳給沒有購買的人、公開分享，或重新包裝拿去賣。每一頁都有 AI大學 浮水印。",
  },
  {
    q: "Q12：之後會更新嗎？",
    a: <p>會。之後有新版本，會提供給購買者。<Todo>【待確認：新版本怎麼通知、去哪裡下載】</Todo></p>,
    ld: "會。之後有新版本，會提供給購買者。",
  },
  {
    q: "Q13：已經買了初階，可以升級進階嗎？",
    a: <p><Todo>【待確認：是否提供補差價升級（策略建議補 US$40）、怎麼操作】</Todo></p>,
    ld: null,
  },
  {
    q: "Q14：可以退款嗎？",
    a: <p><Todo>【待老闆確認：退款政策。未確認前不寫任何承諾】</Todo></p>,
    ld: null,
  },
  {
    q: "Q15：卡關了怎麼辦？",
    a: <p>先把卡住的畫面和那一步的檢查清單一起丟給你的 Grok Bot，它會照檢查清單幫你找問題。<Todo>【待確認：是否提供客服信箱（舊技能包用的是 service@cms-edu.com）】</Todo></p>,
    ld: "先把卡住的畫面和那一步的檢查清單一起丟給你的 Grok Bot，它會照檢查清單幫你找問題。",
  },
  {
    q: "Q16：用的是美金還是台幣？要付稅嗎？",
    a: <p><Todo>【待確認：中文頁價格幣別與台幣換算；發票／稅務說明】</Todo></p>,
    ld: null,
  },
];

const SECTION_IDS = ["hero", "story", "pain", "tools", "demo", "change", "opportunity", "calc", "plans", "value", "steps", "fit", "check", "safe", "faq", "final-cta", "course"];

// ───────────────────────── 試算小卡（只在瀏覽器算，不送出、不存） ─────────────────────────

function toNum(s: string): number | null {
  const t = s.replace(/[,\s，]/g, "");
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : null;
}
const fmt = (n: number) => Math.round(n).toLocaleString("zh-TW");
const show = (s: string) => (toNum(s) === null ? "___" : fmt(toNum(s) as number));

function CalcField({ label, unit, value, onChange, hint }: { label: string; unit: string; value: string; onChange: (v: string) => void; hint?: string }) {
  const id = useId();
  return (
    <div className="aep-field">
      <label htmlFor={id}>{label}</label>
      <div className="aep-field-row">
        <input id={id} type="text" inputMode="decimal" autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} />
        <span>{unit}</span>
      </div>
      {hint && <p className="aep-field-hint">{hint}</p>}
    </div>
  );
}

function Calculator() {
  const [hours, setHours] = useState("");
  const [rate, setRate] = useState("");
  const [partTime, setPartTime] = useState("");
  const [mails, setMails] = useState("");
  const [reply, setReply] = useState("");
  const [close, setClose] = useState("");
  const [ticket, setTicket] = useState("");

  const h = toNum(hours), r = toNum(rate);
  const resultA = h !== null && r !== null ? fmt(h * 4 * r) : "___";
  const m = toNum(mails), rp = toNum(reply), c = toNum(close), t = toNum(ticket);
  const resultB = m !== null && rp !== null && c !== null && t !== null ? fmt(m * 4 * (rp / 100) * (c / 100) * t) : "___";

  return (
    <form className="aep-calc" onSubmit={(e) => e.preventDefault()} aria-label="商機試算（只在你的瀏覽器計算，不會送出）">
      <div className="aep-calc-card">
        <h3>試算小卡 A：省下的人力 <span className="aep-tier">初階、進階都適用</span></h3>
        <CalcField label="你每週花在社群（想題目、寫文、做圖、回留言）的時間" unit="小時" value={hours} onChange={setHours} />
        <CalcField label="你覺得自己一小時值多少" unit="元" value={rate} onChange={setRate} />
        <CalcField label="或者，請一位兼職小編每月要多少" unit="元" value={partTime} onChange={setPartTime} hint="自己問行情填" />
        <div className="aep-calc-result" aria-live="polite">
          <p>一個月的時間成本 = 每週時數 × 4 × 時薪</p>
          <p><strong>= {show(hours)} × 4 × {show(rate)} = {resultA} 元</strong></p>
          {toNum(partTime) !== null && <p>你填的兼職小編月費：{fmt(toNum(partTime) as number)} 元</p>}
        </div>
      </div>
      <div className="aep-calc-card">
        <h3>試算小卡 B：多出來的生意機會 <span className="aep-tier aep-tier-adv">進階</span></h3>
        <CalcField label="每週讓 AI 寄出的開發信" unit="封" value={mails} onChange={setMails} hint="Resend 免費方案每天最多 100 封" />
        <CalcField label="你覺得會有幾 % 回覆" unit="%" value={reply} onChange={setReply} />
        <CalcField label="回覆的人裡，你平常能成交幾 %" unit="%" value={close} onChange={setClose} />
        <CalcField label="你的平均客單價" unit="元" value={ticket} onChange={setTicket} />
        <div className="aep-calc-result" aria-live="polite">
          <p>每月可能多出的營收 = 每週封數 × 4 × 回覆率 × 成交率 × 客單價</p>
          <p><strong>= {show(mails)} × 4 × {show(reply)}% × {show(close)}% × {show(ticket)} = {resultB} 元</strong></p>
        </div>
      </div>
      <p className="aep-note aep-calc-note">這是用你自己填的數字算出來的估算，不是保證。員工包一次付清：初階 US$29、進階 US$69，另外要付 Grok Bot 月費和各平台用量費（見「<ScrollLink to="check" className="aep-inline-link">先確認你能用</ScrollLink>」）。值不值得，你自己最清楚。</p>
    </form>
  );
}

// ───────────────────────── 底部懸浮購買列（只用在這一頁） ─────────────────────────

function StickyBuyBar({ hidden, barRef }: { hidden: boolean; barRef: RefObject<HTMLElement | null> }) {
  return (
    <nav ref={barRef} className={`aep-sticky ${hidden ? "aep-sticky-off" : ""}`} aria-label="購買方案" aria-hidden={hidden || undefined}>
      <div className="aep-sticky-inner">
        <span className="aep-sticky-note">需要 Grok Bot 付費方案｜一次付清</span>
        <a
          className="aep-sbtn aep-sbtn-basic"
          href={checkoutHref("basic")}
          data-plan="basic"
          data-position="sticky"
          aria-label="購買初階版 US$29"
          tabIndex={hidden ? -1 : undefined}
          onClick={(e) => { e.currentTarget.href = checkoutHref("basic"); trackCheckout("basic", "sticky"); }}
        >
          <span className="aep-sbtn-main">我要買初階</span>
          <span className="aep-sbtn-sub">US${PLANS.basic.price}</span>
        </a>
        <a
          className="aep-sbtn aep-sbtn-adv"
          href={checkoutHref("advanced")}
          data-plan="advanced"
          data-position="sticky"
          aria-label="購買進階版 US$69"
          tabIndex={hidden ? -1 : undefined}
          onClick={(e) => { e.currentTarget.href = checkoutHref("advanced"); trackCheckout("advanced", "sticky"); }}
        >
          <span className="aep-sbtn-main">我要買進階</span>
          <span className="aep-sbtn-sub">US${PLANS.advanced.price}</span>
          <span className="aep-sbtn-badge" aria-hidden="true">最多人選</span>
        </a>
      </div>
    </nav>
  );
}

// ───────────────────────── 頁面 ─────────────────────────

export default function AiEmployeePack() {
  const rootRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLElement | null>(null);
  const [typing, setTyping] = useState(false);
  const [showTop, setShowTop] = useState(false);

  // 懸浮列高度實際量測，帶進 CSS 變數 --sticky-cta-h（含 iPhone 安全區）。
  useEffect(() => {
    const bar = barRef.current, root = rootRef.current;
    if (!bar || !root) return;
    // 錨點跳轉避開頂部選單與懸浮列，靠的是 CSS 的 scroll-margin-top／scroll-margin-bottom（都讀這個變數）。
    const apply = () => {
      const h = Math.ceil(bar.getBoundingClientRect().height);
      root.style.setProperty("--sticky-cta-h", `${h}px`);
    };
    apply();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(apply) : null;
    ro?.observe(bar);
    window.addEventListener("resize", apply);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", apply);
    };
  }, []);

  // 手機在試算欄位輸入時（鍵盤打開），暫時收起懸浮列，失焦再出現。
  useEffect(() => {
    const isCalcInput = (t: EventTarget | null) => t instanceof HTMLInputElement && !!t.closest(".aep-calc");
    const small = () => window.matchMedia("(max-width: 767px)").matches;
    const onIn = (e: FocusEvent) => { if (isCalcInput(e.target) && small()) setTyping(true); };
    const onOut = (e: FocusEvent) => { if (isCalcInput(e.target)) setTyping(isCalcInput(e.relatedTarget) && small()); };
    document.addEventListener("focusin", onIn);
    document.addEventListener("focusout", onOut);
    return () => { document.removeEventListener("focusin", onIn); document.removeEventListener("focusout", onOut); };
  }, []);

  useEffect(() => {
    const prevTitle = document.title;
    const title = `${PACK.name}｜${PACK.brand}`;
    const desc = "寫貼文、做圖、排程、回留言私訊（進階還會找客戶、做影片、投廣告），都交給你自己的 Grok Bot 員工。";
    document.title = title;
    const metas: HTMLElement[] = [];
    const restore: (() => void)[] = [];
    // 全站 index.html 已有這些 meta：有就改內容、離開時改回，沒有才新增。
    const setMeta = (attr: "name" | "property", key: string, content: string) => {
      const existing = document.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
      if (existing) {
        const prev = existing.content;
        existing.content = content;
        restore.push(() => { existing.content = prev; });
      } else {
        const m = document.createElement("meta"); m.setAttribute(attr, key); m.content = content; document.head.appendChild(m); metas.push(m);
      }
    };
    setMeta("name", "description", desc);
    setMeta("property", "og:title", title);
    setMeta("property", "og:description", desc);
    if (PACK.preview) setMeta("name", "robots", "noindex, nofollow");

    // FAQPage 結構化資料：只放已定案的問答，不放待確認文字。
    const ld = document.createElement("script");
    ld.type = "application/ld+json";
    ld.text = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: FAQ.filter(f => f.ld).map(f => ({
        "@type": "Question",
        name: f.q.replace(/^Q\d+：/, ""),
        acceptedAnswer: { "@type": "Answer", text: f.ld },
      })),
    });
    document.head.appendChild(ld);

    const font = document.createElement("link");
    font.rel = "stylesheet";
    font.href = "https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;700&family=Noto+Serif+TC:wght@600&display=swap";
    document.head.appendChild(font);

    const viewParams = { content_name: PACK.name, content_ids: [PLANS.basic.productId, PLANS.advanced.productId], content_type: "product", currency: PACK.currency };
    let viewed = false;
    const sendView = () => {
      if (viewed) return; viewed = true;
      track({ name: "ViewContent", params: viewParams }, { name: "view_item", params: { items: [PLANS.basic, PLANS.advanced].map(p => ({ item_id: p.productId, item_name: `${PACK.name} ${p.name}`, price: p.price })), currency: PACK.currency } });
    };
    const timer = window.setTimeout(sendView, 3000);

    const depths = new Set<number>();
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const pct = max > 0 ? (window.scrollY / max) * 100 : 0;
      for (const d of [25, 50, 75, 90]) if (pct >= d && !depths.has(d)) { depths.add(d); track(null, { name: "scroll", params: { percent_scrolled: d } }); }
      const hero = document.getElementById("hero");
      if (hero && window.scrollY > hero.offsetHeight) sendView();
      setShowTop(window.scrollY > window.innerHeight);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    const seen = new Set<string>();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const id = e.target.id;
        if (e.isIntersecting && !seen.has(id)) {
          seen.add(id);
          track(null, { name: "section_view", params: { section_id: id } });
          if (id === "plans") track({ name: "ViewPrice", custom: true, params: viewParams }, null);
        }
      }
    }, { rootMargin: "-40% 0px -40% 0px" });
    for (const id of SECTION_IDS) { const el = document.getElementById(id); if (el) io.observe(el); }

    // 從外部帶錨點進來（例如 /ai-employee-pack#plans），等內容出來再跳一次。
    let hashTimer = 0;
    if (window.location.hash) {
      const id = decodeURIComponent(window.location.hash.slice(1));
      hashTimer = window.setTimeout(() => document.getElementById(id)?.scrollIntoView(), 50);
    }

    return () => {
      document.title = prevTitle;
      metas.forEach(m => m.remove());
      restore.forEach(fn => fn());
      ld.remove();
      font.remove();
      window.clearTimeout(timer);
      window.clearTimeout(hashTimer);
      window.removeEventListener("scroll", onScroll);
      io.disconnect();
    };
  }, []);

  return (
    <MotionConfig reducedMotion="user">
    <div className="aep" ref={rootRef}>
      <style>{CSS + MAGIC_CARD_CSS}</style>
      {PACK.preview && (
        <div className="aep-preview-bar">
          預覽版：黃底是還沒定的內容，灰色框是待補的圖。購買按鈕連到數位商品結帳頁
          <Todo>【待確認：老闆在後台「數位商品／電子書」上傳檔案並上架後才買得到】</Todo>
        </div>
      )}

      <header className="aep-nav">
        <span className="aep-brand">{PACK.brand}</span>
        <ScrollLink to="plans" className="aep-nav-link">看方案</ScrollLink>
      </header>

      <main>
        {/* 1 首屏 */}
        <section id="hero" className="aep-sec aep-hero">
          <TechBackdrop />
          <div className="aep-wide aep-hero-grid">
            <div>
              <BlurFade delay={0.05}><span className="aep-eyebrow">AI大學｜Grok Bot 員工包</span></BlurFade>
              <BlurFade delay={0.15}>
                <h1>我花了 US$20,000 試錯的 AI 公司，<br />整套放進來，送給你。</h1>
              </BlurFade>
              <BlurFade delay={0.3}>
                <p className="aep-lead">寫貼文、做圖、排程、回留言私訊（進階還會找客戶、做影片、投廣告），<br className="aep-br-wide" />都交給你自己的 Grok Bot 員工。<br />它一步一步帶你建好，每一件事都等你按同意。</p>
                <p className="aep-gate"><span className="aep-gate-i" aria-hidden="true">ⓘ</span><span>需要 Grok Bot 付費方案才能用（X Premium 每月約 US$30 起，費用付給 X）。<ScrollLink to="check" className="aep-inline-link">先確認你能用 ↓</ScrollLink></span></p>
              </BlurFade>
              <BlurFade delay={0.4}>
                <BuyPair position="hero" />
                <p className="aep-small aep-buy-note">一次付清，數位檔案，之後改版免費給購買者。<Todo>【待確認：中文頁價格顯示美金或台幣（台幣換算多少）】</Todo></p>
                <ul className="aep-points">
                  <li>創辦人每天在跑的整套系統</li>
                  <li>一句話，讓 AI 帶你做</li>
                  <li>花錢、發布、寄信都先問你</li>
                </ul>
              </BlurFade>
            </div>
            <Placeholder label="老闆自己那一份 Grok Bot 的真實畫面，看得到總經理派工、AI 員工交出草稿、「待你核准」清單。" className="aep-ph-hero">
              <Todo>【待確認：示範截圖由老闆提供，用老闆自己的真實畫面（遮掉客戶資料和額度）；沒有真實截圖前用佔位框，不要用 AI 生成假截圖】</Todo>
            </Placeholder>
          </div>
        </section>

        {/* 2 創辦人 */}
        <section id="story" className="aep-sec">
          <div className="aep-wide aep-story-grid">
            <Placeholder label="創辦人照片或工作畫面。署名：「安廷（Andy）｜AI 大學創辦人」" className="aep-portrait">
              <Todo>【待老闆確認：要不要放照片、提供哪一張；署名寫法】</Todo>
            </Placeholder>
            <div className="aep-story">
              <H2>我把花大錢換來的整套系統，全部放進這一包。</H2>
              <p>我是安廷。這幾年，我花了 US$20,000 在 AI 工具、系統和試錯上，<br />用 AI 做了 50 個專案，而且每一個現在都在運作，<br />靠的就是這一組 AI 員工。</p>
              <p>一開始，我也是一個指令、一個指令下。<br />每換一個對話，就重講一次品牌、口氣、哪些話不能說。<br />AI 寫出來一股 AI 味，還會自己編數字。</p>
              <p>錢花了，時間也花了，我才想通一件事：<br /><strong>AI 不缺聰明，缺的是一套公司規矩。</strong></p>
              <p>所以我把公司拆成一個一個職位：<br />總經理負責派工，小編寫文、做圖，私訊管家回訊息，業務助理找客戶。<br />每一位都有寫好的技能和檢查清單，<br />花錢、發布、寄信，一定要等我按同意。</p>
              <p>現在，這套 AI 公司每天都在幫我上班。</p>
            </div>
          </div>
          <div className="aep-inner">
            <BlurFade><p className="aep-big aep-center">這一包，就是我每天在跑的那一套。<br />組織、技能、流程、檢查清單，原封不動放進來。</p></BlurFade>
            <p>你不用再花一樣的錢、繞一樣的路。<br />直接從我現在的系統開始，<br />用你的產品、你的堅持，往你要的高度走。</p>
            <p>我創辦 AI 大學，就是希望幫助更多人做到這件事。</p>
            <p className="aep-sign">——安廷，AI 大學創辦人</p>
          </div>
          <div className="aep-wide">
            <ul className="aep-statline">
              <li><strong>US$20,000</strong><span>投入 AI 系統與試錯</span></li>
              <li><strong>50 個</strong><span>用 AI 做出、正在運作的專案</span></li>
              <li><strong>1,000+</strong><span>位學員</span></li>
            </ul>
            <blockquote className="aep-pull">你買的不是一堂課，也不是理論。<br />是一間正在運作的 AI 公司，每天在用的工作手冊。</blockquote>
          </div>
        </section>

        {/* 3 痛點 */}
        <section id="pain" className="aep-sec aep-alt">
          <div className="aep-inner">
            <H2>你是不是也卡在這裡？</H2>
            <ul className="aep-cards">
              {PAINS.map(t => <MagicCard as="li" key={t}><span className="aep-x" aria-hidden="true">✕</span>{t}</MagicCard>)}
            </ul>
            <BlurFade>
              <p className="aep-big aep-center">你不是不努力，也不是不會用 AI。<br />你只是少了一套「讓 AI 照你的規矩上班」的系統。<br /><span className="aep-underline">這套系統，我已經幫你做好了。</span></p>
            </BlurFade>
          </div>
        </section>

        {/* 4 ① 工具 */}
        <section id="tools" className="aep-sec">
          <div className="aep-inner">
            <PartTag>① 你拿到的工具</PartTag>
            <H2>打開資料夾，就是一整間 AI 公司</H2>
            <ol className="aep-files">
              {TOOL_FILES.map(f => (
                <MagicCard as="li" key={f.title}>
                  <span className="aep-file-icon" aria-hidden="true">📁</span>
                  <h3>{f.title}</h3>
                  <p>{f.body}</p>
                </MagicCard>
              ))}
            </ol>
            <p className="aep-label">一句話啟動</p>
            <CopyQuote text={START_LINE} />

            <h3 className="aep-h3-gap">你的 AI 員工會做什麼</h3>
            <div className="aep-work">
              <div>
                <p className="aep-work-title"><span className="aep-tier">初階</span>第 00–06 步</p>
                <ul className="aep-work-list">
                  {BASIC_WORK.map(([who, what]) => <li key={who}><strong>{who}</strong><span>{what}</span></li>)}
                </ul>
              </div>
              <div>
                <p className="aep-work-title"><span className="aep-tier aep-tier-adv">進階再加</span>第 07–12 步</p>
                <ul className="aep-work-list">
                  {ADVANCED_WORK.map(([who, what]) => <li key={who}><strong>{who}</strong><span>{what}</span></li>)}
                </ul>
              </div>
            </div>

            <details className="aep-details" onToggle={(e) => { if ((e.currentTarget as HTMLDetailsElement).open) track(null, { name: "select_content", params: { content_type: "skill_list", item_id: "all" } }); }}>
              <summary>看全部技能和角色清單</summary>
              <div className="aep-details-body">
                <h4>初階版 17 個技能，分 3 批安裝</h4>
                <dl className="aep-batches">{BASIC_BATCHES.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
                <h4>進階版 44 個技能，分 5 批安裝</h4>
                <dl className="aep-batches">{ADVANCED_BATCHES.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
                <h4>角色</h4>
                <dl className="aep-batches">
                  <div><dt>初階 10 個</dt><dd>{ROLES_BASIC}</dd></div>
                  <div><dt>進階 27 個</dt><dd>{ROLES_ADVANCED}</dd></div>
                </dl>
              </div>
            </details>
            <p className="aep-small">每一頁都有 AI大學 浮水印。員工包不附教學影片。</p>
          </div>
        </section>

        {/* 5 示範畫面 */}
        <section id="demo" className="aep-sec aep-alt">
          <div className="aep-wide">
            <H2 className="aep-center">這是我自己的 AI 公司，每天實際在跑的畫面</H2>
            <ol className="aep-demo">
              {DEMOS.map((d, i) => (
                <li key={d.img}>
                  <Placeholder label={d.img} className="aep-ph-demo" />
                  <p><span className="aep-num">{i + 1}</span>{d.text}</p>
                </li>
              ))}
            </ol>
            <p className="aep-small aep-center">畫面來自創辦人的帳號，已遮掉客戶資料；實際內容依你的品牌而定。<Todo>【待確認：三張示範截圖由老闆提供，用老闆自己的真實畫面；或從 v1.4 圖文 PDF 挑】</Todo></p>
            <BuyPair position="tools" />
          </div>
        </section>

        {/* 6 ② 改變 */}
        <section id="change" className="aep-sec">
          <div className="aep-inner">
            <PartTag>② 你會有的改變</PartTag>
            <H2>裝好之後，你的一天會變這樣</H2>
            <div className="aep-table-wrap">
              <table className="aep-table aep-stack aep-change">
                <thead>
                  <tr><th scope="col"><span className="aep-sr">時段</span></th><th scope="col" className="aep-before">之前：什麼都自己來</th><th scope="col" className="aep-after">之後：你有一組 AI 員工</th></tr>
                </thead>
                <tbody>
                  {CHANGES.map(([k, a, b]) => (
                    <tr key={k}>
                      <th scope="row">{k}</th>
                      <td className="aep-before" data-label="之前">{a}</td>
                      <td className="aep-after" data-label="之後">{b}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="aep-big aep-center">你做的事，只剩下判斷和按同意。<br />省下來的時間，拿去做只有你能做的事，或早一點回家。</p>
          </div>
        </section>

        {/* 7 ③ 商機 */}
        <section id="opportunity" className="aep-sec aep-alt">
          <div className="aep-wide">
            <div className="aep-inner aep-inner-flush">
              <PartTag>③ 你能抓住的商機</PartTag>
              <H2>一個人，也能像一間公司在經營</H2>
              <p>以前要一個團隊才做得完的事，現在你可以交給 AI 員工先做好草稿。<br />你多出來的，不只是時間，還有原本沒力氣去接的生意。</p>
            </div>
            <ul className="aep-opps">
              {OPPORTUNITIES.map(o => (
                <MagicCard as="li" key={o.title}>
                  <span className={`aep-tier ${o.tier === "進階" ? "aep-tier-adv" : ""}`}>{o.tier}</span>
                  <h3>{o.title}</h3>
                  <dl>
                    <div><dt>以前</dt><dd>{o.before}</dd></div>
                    <div><dt>現在</dt><dd>{o.now}</dd></div>
                    <div><dt>你可以</dt><dd>{o.can}</dd></div>
                  </dl>
                </MagicCard>
              ))}
            </ul>
            <p className="aep-note">AI 員工幫你把事情做起來，但生意的成果還是看你的產品、市場和你怎麼用。我們不保證收入，也不保證成效。</p>
          </div>
        </section>

        {/* 8 試算 */}
        <section id="calc" className="aep-sec">
          <div className="aep-wide">
            <div className="aep-inner aep-inner-flush">
              <H2>自己算算看，這一包對你值多少？</H2>
              <p>每個人的生意不一樣，所以我們不幫你填數字。用你自己的數字算一次就知道。</p>
            </div>
            <Calculator />
            <BuyPair position="value" />
          </div>
        </section>

        {/* 9 方案比較 */}
        <section id="plans" className="aep-sec aep-alt">
          <div className="aep-wide">
            <H2 className="aep-center">選一個開始</H2>
            <p className="aep-center aep-sub">兩個方案都是一次付清。初階先讓 AI 幫你顧社群；進階再幫你找客戶、做影片、投廣告。</p>
            <div className="aep-plans">
              <div className="aep-plan aep-plan-adv">
                <span className="aep-badge">最多人選</span>
                <p className="aep-badge-todo"><Todo>【待確認：上市初期沒有銷售數據，建議先改成「最完整」或「推薦」，有數據再換回「最多人選」】</Todo></p>
                <h3>{PLANS.advanced.title}</h3>
                <p className="aep-price">US$69<span>（一次付清）</span></p>
                <p>社群顧好之後，再幫你開發客戶、做影片、做詳情頁、投廣告。</p>
                <ul className="aep-checks">
                  <li>44 個技能、27 個角色（其中 2 個為選配）</li>
                  <li>第 00–12 步，含初階版全部內容</li>
                  <li>自動開發客戶：找名單 → 寫開發信 → 你同意才寄 → 第 3、7 天跟進</li>
                  <li>數據小鎮、生成影片、電商詳情頁、廣告數據分析、投廣告</li>
                  <li>圖文教學 PDF 178 頁</li>
                </ul>
                <BuyButton plan="advanced" position="plans" label="我要買進階" />
              </div>
              <div className="aep-plan">
                <h3>{PLANS.basic.title}</h3>
                <p className="aep-price">US$29<span>（一次付清）</span></p>
                <p>先讓總經理帶著社群小編團隊，幫你寫文、做圖、發文、回留言和私訊。</p>
                <ul className="aep-checks">
                  <li>17 個技能、10 個角色</li>
                  <li>第 00–06 步</li>
                  <li>社群經營：寫貼文、做貼文圖、排程、回留言和私訊</li>
                  <li>圖文教學 PDF 89 頁</li>
                </ul>
                <BuyButton plan="basic" position="plans" label="我要買初階" />
              </div>
            </div>

            <div className="aep-table-scroll" tabIndex={0} role="region" aria-label="初階與進階比較表（可左右滑動）">
              <table className="aep-table aep-plan-table">
                <thead>
                  <tr><th scope="col">你會拿到</th><th scope="col">初階 US$29</th><th scope="col" className="aep-ours">進階 US$69</th></tr>
                </thead>
                <tbody>
                  {PLAN_ROWS.map(([k, a, b]) => (
                    <tr key={k}><th scope="row">{k}</th><td>{a}</td><td className="aep-ours">{b}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="aep-fine">
              <li>兩個方案都需要 Grok Bot 付費方案（X Premium 每月約 US$30 起），費用付給 X，不含在員工包裡。</li>
              <li>各平台的工具費另計，詳見下方「<ScrollLink to="check" className="aep-inline-link">先確認你能用</ScrollLink>」。</li>
              <li>已買初階、想升級進階：<Todo>【待確認：是否提供補差價升級（建議補 US$40），怎麼操作】</Todo></li>
            </ul>
            <p className="aep-small"><Todo>【待確認：要不要設「原價／上市價」。參考研究裡多數賣家用原價劃線，但原價必須是真的會恢復的價格、期限也要真的；老闆沒給原價和期限前，不顯示劃線價】</Todo></p>
          </div>
        </section>

        {/* 10 價值堆疊 */}
        <section id="value" className="aep-sec">
          <div className="aep-inner">
            <H2>如果全部自己來，你要花多少？</H2>
            <div className="aep-table-wrap">
              <table className="aep-table aep-stack aep-value">
                <thead><tr><th scope="col">這一包裡有</th><th scope="col">自己來要付出的</th></tr></thead>
                <tbody>
                  {VALUE_STACK.map(([a, b]) => (
                    <tr key={a}><th scope="row">{a}</th><td data-label="自己來要付出的">{b}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="aep-reveal">
              <p>這些，全部一次付清：</p>
              <p className="aep-reveal-price">初階 <strong>US$29</strong>｜進階 <strong>US$69</strong></p>
            </div>

            <div className="aep-table-wrap">
              <table className="aep-table aep-stack aep-compare">
                <thead>
                  <tr><th scope="col"><span className="aep-sr">項目</span></th><th scope="col">自己從零摸索</th><th scope="col">請人或上課</th><th scope="col" className="aep-ours">Grok Bot 員工包</th></tr>
                </thead>
                <tbody>
                  {COMPARE.map(([k, a, b, c]) => (
                    <tr key={k}>
                      <th scope="row">{k}</th>
                      <td data-label="自己從零摸索">{a}</td>
                      <td data-label="請人或上課">{b}</td>
                      <td data-label="Grok Bot 員工包" className="aep-ours">✓ {c}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="aep-note aep-risk">
              退款與保證：<Todo>【待老闆確認：退款政策與保證用字。未確認前不寫任何承諾。參考：舊技能包 11/26 定案用字為「數位商品一經售出，恕不退款。」；研究裡也有賣家用「30 天退款保證」，要不要用由老闆決定】</Todo>
            </div>
            <BuyPair position="value" />
          </div>
        </section>

        {/* 11 三步驟 */}
        <section id="steps" className="aep-sec aep-alt">
          <div className="aep-wide">
            <H2 className="aep-center">買完之後，三步就開始</H2>
            <ol className="aep-steps">
              <MagicCard as="li"><span className="aep-step-no">1</span><h3>下載</h3><p>付款後到 AI 大學下載員工包。<Todo>【待確認：交付方式（建議：付款後到 AI 大學會員後台下載）】</Todo></p></MagicCard>
              <MagicCard as="li"><span className="aep-step-no">2</span><h3>交給 Grok Bot</h3><p>把整個 zip 拖進 Grok Bot 的聊天視窗，貼上那一句：「{START_LINE}」。</p></MagicCard>
              <MagicCard as="li"><span className="aep-step-no">3</span><h3>照著回「好了」</h3><p>AI 一次教一步。你做完回「好了」，它再往下。要花錢、要發布的地方，它會停下來等你。</p></MagicCard>
            </ol>
            <p className="aep-center aep-small">建議用電腦操作，手機看結果。開始前先準備：一個公司用的 Email、你的品牌名和產品名、1–3 篇你以前寫的貼文。</p>
          </div>
        </section>

        {/* 12 適合誰 */}
        <section id="fit" className="aep-sec">
          <div className="aep-inner">
            <H2 className="aep-center">老實說，這一包不是每個人都需要</H2>
            <div className="aep-fit">
              <div className="aep-fit-yes">
                <h3>適合你，如果你：</h3>
                <ul className="aep-checks">{FIT_YES.map(t => <li key={t}>{t}</li>)}</ul>
              </div>
              <div className="aep-fit-no">
                <h3>先不要買，如果你：</h3>
                <ul className="aep-crosses">{FIT_NO.map(t => <li key={t}>{t}</li>)}</ul>
              </div>
            </div>
          </div>
        </section>

        {/* 13 先確認你能用 */}
        <section id="check" className="aep-sec aep-alt">
          <div className="aep-inner">
            <H2>買之前，先確認這 4 件事</H2>
            <ol className="aep-checklist">
              <li><span className="aep-box" aria-hidden="true">☐</span><div><strong>要有 Grok Bot 付費方案</strong><p>X 訂閱的 Premium（每月約 US$30 起）、Super、Ultra 都含 Grok Bot；Free 和 Plus 不含。也可以連結 SuperGrok 等官方列出的方案。價格以官網為準：x.ai/pricing</p></div></li>
              <li><span className="aep-box" aria-hidden="true">☐</span><div><strong>中國大陸、俄羅斯用不了</strong><p>這兩個地方連不到 X 和 grok.com，App Store 也沒有 Grok。</p></div></li>
              <li><span className="aep-box" aria-hidden="true">☐</span><div><strong>部分地區不能在 X 上「@bot」</strong><p>X 帳號登記在歐盟、英國、澳洲、冰島、列支敦士登、挪威的話，現在還不能在 X 上用「@bot」叫 Grok Bot。Grok Bot App 本身照樣能用，員工包的步驟都在 App 裡做。</p></div></li>
              <li><span className="aep-box" aria-hidden="true">☐</span><div><strong>知道還有哪些費用</strong><p>見下表。</p></div></li>
            </ol>
            <h3 className="aep-h3-gap">會花多少錢</h3>
          </div>
          <div className="aep-wide">
            <div className="aep-table-scroll" tabIndex={0} role="region" aria-label="費用表（可左右滑動）">
              <table className="aep-table aep-cost-table">
                <thead><tr><th scope="col">項目</th><th scope="col">初階</th><th scope="col">進階</th><th scope="col">費用</th></tr></thead>
                <tbody>
                  {COSTS.map(([k, a, b, c]) => <tr key={k}><th scope="row">{k}</th><td>{a}</td><td>{b}</td><td>{c}</td></tr>)}
                </tbody>
              </table>
            </div>
          </div>
          <div className="aep-inner">
            <p className="aep-small">各平台價格以官方公告為準，可能會調整（資料整理於 2026-11）。任何平台跳出「升級」「輸入信用卡」，先停下來想清楚再按；你的 Grok Bot 也被規定：要花錢的事一定先問你。</p>
            <p className="aep-small"><strong>沒有 Grok Bot 可以嗎？</strong>技能檔是通用格式，員工包也附了 Claude Code、Codex 的用法。不過整包是照 Grok Bot 寫、也是在 Grok Bot 上走過的，其他平台不保證每一步都能照做。<Todo>【待確認：對外要不要寫「其他平台也能用」，或一律寫「需要 Grok Bot」（策略 D2）】</Todo></p>
          </div>
        </section>

        {/* 14 安全 */}
        <section id="safe" className="aep-sec">
          <div className="aep-inner">
            <H2>AI 做事，你做決定</H2>
            <p>很多人不敢讓 AI 碰社群帳號，怕它亂發文、亂花錢、亂寄信。<br />我自己也怕，所以這套系統從第一步就寫死了一條規矩：</p>
            <blockquote className="aep-pull aep-pull-strong">花錢、發布、寄信，沒有你按同意，一件都不會做。</blockquote>
            <ul className="aep-safe">
              {SAFE_CARDS.map(([k, v]) => <MagicCard as="li" key={k}><h3>{k}</h3><p>{v}</p></MagicCard>)}
            </ul>
            <p className="aep-small">金鑰、密碼不要貼在聊天裡。需要登入、付款的地方，AI 會停下來讓你自己做。</p>
          </div>
        </section>

        {/* 15 FAQ */}
        <section id="faq" className="aep-sec aep-alt">
          <div className="aep-inner">
            <H2 className="aep-center">常見問答</H2>
            <Accordion
              onOpen={(i) => track(null, { name: "select_content", params: { content_type: "faq", item_id: `Q${i + 1}` } })}
              items={FAQ.map(f => ({ title: f.q, body: f.a }))}
            />
          </div>
        </section>

        {/* 16 最後行動呼籲＋課程導流 */}
        <section id="final-cta" className="aep-sec aep-final">
          <TechBackdrop opacity={0.16} />
          <div className="aep-wide aep-final-inner">
            <H2 className="aep-center">你有兩條路。</H2>
            <div className="aep-paths">
              <div className="aep-path-a"><h3>繼續自己來</h3><p>每天想題目、寫文案、回私訊、找客戶，一個人扛一間公司。</p></div>
              <div className="aep-path-b"><h3>從我的系統開始</h3><p>今天就讓 Grok Bot 帶你，把 AI 員工一位一位建起來，你只負責看和按同意。</p></div>
            </div>
            <p className="aep-big aep-center">我花了 US$20,000 才走到這裡。你不用。</p>
            <div className="aep-mini-plans">
              <div className="aep-mini aep-mini-adv">
                <h3>進階版 US$69</h3>
                <p>整間 AI 公司｜44 個技能、27 個角色｜社群＋開發客戶＋影片＋詳情頁＋廣告</p>
                <BuyButton plan="advanced" position="final" label="我要買進階" />
              </div>
              <div className="aep-mini">
                <h3>初階版 US$29</h3>
                <p>AI 社群小編團隊｜17 個技能、10 個角色｜寫文、做圖、發文、回留言私訊</p>
                <BuyButton plan="basic" position="final" label="我要買初階" />
              </div>
            </div>
            <ul className="aep-fine aep-center-list">
              <li>需要 Grok Bot 付費方案（X Premium 每月約 US$30 起）。</li>
              <li>限購買者本人或其公司內部使用，不可轉售。</li>
              <li>退款：<Todo>【待老闆確認】</Todo></li>
            </ul>
            <p className="aep-small aep-center">你剛剛讀完的這一頁，是 AI 員工寫的草稿，我們看過、按了同意才上線。<Todo>【待老闆確認：要不要保留這句】</Todo></p>
          </div>

          <div id="course" className="aep-inner aep-course">
            <h3>想要真人帶你，從零建一整個 AI 團隊？</h3>
            <p>員工包是工具，讓 AI 帶你一步一步做。<br />如果你想看我現場示範，從零把一整個 AI 團隊建起來、串起來、驗收，<br />可以先來聽一場免費線上說明會，再看看<Todo>【待確認：課名（《AI 超級主理人》或「GrokBOT AI 員工實戰班」）】</Todo>適不適合你。</p>
            {PACK.seminarUrl
              ? <a className="aep-btn aep-btn-ghost" href={PACK.seminarUrl} target="_blank" rel="noopener noreferrer" onClick={() => track({ name: "Lead", params: { content_name: "免費線上說明會" } }, { name: "generate_lead", params: { content_name: "免費線上說明會" } })}>報名免費線上說明會 →</a>
              : <span className="aep-btn aep-btn-ghost aep-btn-off" aria-disabled="true">報名免費線上說明會 →</span>}
            <p className="aep-small">連結：<Todo>【待確認：說明會連結】</Todo></p>
            <p className="aep-small">買過員工包的人報名課程，<Todo>【待確認：有沒有折抵、折多少】</Todo></p>
          </div>
        </section>
      </main>

      <footer className="aep-footer">
        <p className="aep-footer-brand">AI大學 <a href="https://noncodingai.com">https://noncodingai.com</a></p>
        <p><a href="/terms">服務條款</a>　<a href="/privacy">隱私權政策（含 Cookie 告知）</a></p>
        <p>本頁使用 Cookie 與分析工具（Meta Pixel、Google Analytics）。</p>
      </footer>

      <button
        type="button"
        className={`aep-top ${showTop && !typing ? "aep-top-on" : ""}`}
        aria-label="回到頁面頂端"
        tabIndex={showTop ? 0 : -1}
        onClick={() => {
          const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
        }}
      >↑</button>

      <StickyBuyBar hidden={typing} barRef={barRef} />
    </div>
    </MotionConfig>
  );
}

const CSS = `
.aep{--bg:#F7F3EC;--alt:#EDE6DA;--oak:#D8C3A5;--walnut:#8B6B4A;--ink:#2E2A26;--green:#3F5A4A;--green-h:#344B3D;--todo:#FFF3C4;--card:#FBF8F3;--shadow:0 4px 16px rgba(46,42,38,.08);--sticky-cta-h:68px;
  background:var(--bg);color:var(--ink);font-family:"Noto Sans TC",system-ui,sans-serif;font-size:17px;line-height:1.8;min-height:100vh;
  padding-bottom:calc(var(--sticky-cta-h) + 16px)}
.aep h1,.aep h2,.aep h3,.aep-price,.aep-statline strong,.aep-big,.aep-brand,.aep-step-no,.aep-pull,.aep-reveal-price{font-family:"Noto Serif TC",serif;font-weight:600}
.aep h1{font-size:30px;line-height:1.4;margin:0 0 20px}
.aep h2{font-size:25px;line-height:1.4;margin:0 0 24px}
.aep h3{font-size:18px;line-height:1.5;margin:0 0 10px}
.aep h4{font-size:16px;margin:16px 0 8px}
.aep p{margin:0 0 16px}
.aep a{color:var(--green)}
.aep :focus-visible{outline:3px solid var(--green);outline-offset:2px}
.aep-center{text-align:center}
.aep-small{font-size:14px;line-height:1.7;color:#6c5a46}
.aep-note{font-size:14px;line-height:1.7;color:#5e574f;background:#e6e1d9;border-radius:10px;padding:12px 16px;margin:24px 0 0}
.aep-todo{display:inline;background:var(--todo);color:#6b5200;padding:1px 6px;border-radius:4px;font-size:13px;line-height:1.9;border:1px solid #f1dc8a;font-family:"Noto Sans TC",system-ui,sans-serif;font-weight:400}
.aep-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.aep-preview-bar{background:var(--todo);color:#6b5200;font-size:13px;line-height:1.7;text-align:center;padding:6px 16px}
.aep-nav{position:sticky;top:0;z-index:20;min-height:56px;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 16px;background:rgba(247,243,236,.9);backdrop-filter:blur(6px);border-bottom:1px solid rgba(139,107,74,.15)}
.aep-brand{font-size:18px}
.aep-nav-link{font-size:15px;font-weight:700;text-decoration:none;padding:8px 4px}
.aep-sec{padding:64px 16px;position:relative;scroll-margin-top:72px;scroll-margin-bottom:calc(var(--sticky-cta-h) + 16px)}
.aep [id]{scroll-margin-top:72px;scroll-margin-bottom:calc(var(--sticky-cta-h) + 16px)}
.aep-alt{background:var(--alt)}
.aep-inner{max-width:680px;margin:0 auto}
.aep-inner-flush{margin-left:auto;margin-right:auto}
.aep-wide{max-width:1040px;margin:0 auto}
.aep-backdrop{position:absolute;inset:0;z-index:0;pointer-events:none;overflow:hidden;-webkit-mask-image:radial-gradient(ellipse 75% 70% at 50% 40%,#000 25%,transparent 80%);mask-image:radial-gradient(ellipse 75% 70% at 50% 40%,#000 25%,transparent 80%)}
.aep-hero>.aep-wide,.aep-final>div{position:relative;z-index:1}
.aep-hero{background:radial-gradient(ellipse 60% 50% at 20% 20%,rgba(216,195,165,.35),transparent 70%),var(--bg)}
.aep-eyebrow,.aep-part{display:inline-block;margin-bottom:16px;padding:4px 14px;border:1px solid rgba(139,107,74,.35);border-radius:999px;font-size:13px;letter-spacing:.06em;color:var(--walnut);background:rgba(251,248,243,.75)}
.aep-part{background:var(--green);color:#fff;border-color:var(--green);font-weight:700}
.aep-lead{font-size:17px}
.aep-br-wide{display:none}
.aep-gate{display:flex;gap:8px;align-items:flex-start;font-size:15px;line-height:1.7;background:rgba(251,248,243,.85);border:1px solid rgba(139,107,74,.3);border-radius:10px;padding:10px 12px}
.aep-gate-i{flex:none;font-weight:700;color:var(--green)}
.aep-inline-link{font-weight:700;white-space:nowrap}
.aep-scroll{display:inline-block;margin-top:8px;color:var(--green);text-decoration:none;font-weight:700}
.aep-buy-note{margin-top:10px}
.aep-points{list-style:none;padding:0;margin:8px 0 0;display:grid;gap:6px;font-size:15px;font-weight:700}
.aep-points li::before{content:"✓ ";color:var(--green)}
.aep-hero-grid,.aep-story-grid{display:grid;gap:32px;align-items:center}
/* 佔位圖 */
.aep-ph{display:flex;flex-direction:column;gap:10px;align-items:center;justify-content:center;text-align:center;padding:16px;border-radius:12px;background:#ddd6cb;color:#5e574f;font-size:13px;line-height:1.6;min-height:160px;box-sizing:border-box;border:1px dashed #b5aa99}
.aep-ph-hero{min-height:260px}
.aep-ph-demo{min-height:180px}
.aep-portrait{min-height:280px}
/* 按鈕 */
.aep-btn{display:inline-flex;align-items:center;justify-content:center;text-align:center;width:100%;min-height:52px;padding:6px 22px;border-radius:12px;font-weight:700;font-size:17px;line-height:1.4;text-decoration:none;cursor:pointer;border:2px solid var(--green);box-sizing:border-box}
.aep-btn-primary{background:var(--green);color:#fff !important}
.aep-btn-primary:hover{background:var(--green-h)}
.aep-btn-lg{min-height:58px;font-size:18px}
.aep-btn-secondary{background:#fff;color:var(--green) !important}
.aep-btn-secondary:hover{background:#f1f5f2}
.aep-btn-ghost{background:transparent;color:var(--walnut) !important;border:1px solid var(--walnut);font-size:15px;min-height:44px;width:auto}
.aep-btn-off{opacity:.6;cursor:not-allowed}
.aep-buy-pair{display:grid;gap:10px;margin-top:24px}
.aep-buy-pair .aep-btn-primary{order:-1}
/* 創辦人 */
.aep-story p{font-size:16px}
.aep-big{font-size:21px;line-height:1.6;margin:32px 0 24px !important}
.aep-sign{font-family:"Noto Serif TC",serif;text-align:right}
.aep-statline{list-style:none;padding:0;margin:32px 0;display:grid;grid-template-columns:repeat(3,1fr);border-top:1px solid rgba(139,107,74,.3);border-bottom:1px solid rgba(139,107,74,.3)}
.aep-statline li{padding:16px 4px;text-align:center;display:flex;flex-direction:column}
.aep-statline strong{font-size:20px}
.aep-statline span{font-size:12px;color:var(--walnut);line-height:1.5}
.aep-pull{margin:0 auto;max-width:680px;border-left:4px solid var(--walnut);background:var(--card);padding:16px 20px;border-radius:0 12px 12px 0;font-size:18px;line-height:1.7}
.aep-pull-strong{border-left-color:var(--green);font-size:20px;margin:16px 0 24px}
.aep-underline{border-bottom:2px solid var(--oak)}
/* 痛點 */
.aep-cards,.aep-files,.aep-safe{list-style:none;padding:0;margin:0 0 24px;display:grid;gap:12px}
.aep-cards li,.aep-files li,.aep-safe li{border-radius:12px;padding:14px 16px;box-shadow:var(--shadow);font-size:16px}
.aep-x{color:#a0522d;font-weight:700;margin-right:8px}
/* 工具 */
.aep-files h3{font-size:17px;margin:4px 0 6px}
.aep-files p,.aep-safe p{margin:0;font-size:15px}
.aep-file-icon{font-size:20px}
.aep-label{font-weight:700;margin:8px 0 6px}
.aep-quote{display:flex;flex-wrap:wrap;gap:10px;align-items:center;background:var(--card);border-left:4px solid var(--green);border-radius:0 10px 10px 0;padding:12px 14px}
.aep-quote q{flex:1 1 220px;font-size:17px;font-weight:700;quotes:"「" "」"}
.aep-quote button{min-height:44px;padding:0 16px;border-radius:8px;border:1px solid var(--green);background:#fff;color:var(--green);font:inherit;font-size:15px;font-weight:700;cursor:pointer}
.aep-h3-gap{margin-top:32px !important}
.aep-work{display:grid;gap:16px}
.aep-work-title{font-weight:700;margin-bottom:8px !important}
.aep-work-title .aep-tier{margin-right:8px}
.aep-work-list{list-style:none;padding:0;margin:0;display:grid;gap:8px}
.aep-work-list li{display:grid;gap:2px;background:var(--card);border-radius:10px;padding:10px 14px;font-size:15px;line-height:1.6}
.aep-work-list strong{font-size:15px}
.aep-tier{display:inline-block;font-size:12px;font-weight:700;line-height:1.6;padding:1px 10px;border-radius:999px;background:#e3ece6;color:var(--green);font-family:"Noto Sans TC",system-ui,sans-serif;vertical-align:middle}
.aep-tier-adv{background:var(--green);color:#fff}
.aep-details{margin:24px 0 12px;background:var(--card);border-radius:12px;box-shadow:var(--shadow)}
.aep-details summary{min-height:48px;display:flex;align-items:center;padding:10px 16px;font-weight:700;cursor:pointer}
.aep-details summary::after{content:"＋";margin-left:auto}
.aep-details[open] summary::after{content:"－"}
.aep-details-body{padding:0 16px 16px}
.aep-batches{margin:0}
.aep-batches div{border-top:1px solid rgba(139,107,74,.15);padding:8px 0;display:grid;gap:2px}
.aep-batches dt{font-weight:700;font-size:15px}
.aep-batches dd{margin:0;font-size:15px}
/* 示範 */
.aep-demo{list-style:none;padding:0;margin:0 0 16px;display:grid;gap:20px}
.aep-demo p{display:flex;gap:10px;align-items:flex-start;margin:10px 0 0;font-size:16px}
.aep-num{flex:none;width:28px;height:28px;border-radius:50%;background:var(--green);color:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:14px;font-weight:700}
/* 表格 */
.aep-table-wrap{margin:0 0 8px}
.aep-table{width:100%;border-collapse:collapse;font-size:15px;line-height:1.6}
.aep-table th,.aep-table td{padding:12px 10px;text-align:left;border-bottom:1px solid rgba(139,107,74,.2);vertical-align:top}
.aep-table thead th{font-weight:700}
.aep-table .aep-ours{background:#e4d2b6;font-weight:700}
.aep-before{color:#6f6860}
.aep-after{color:var(--green);font-weight:700}
.aep-change thead .aep-before{color:#6f6860}
.aep-table-scroll{overflow-x:auto;margin:24px 0 12px;border-radius:12px;background:var(--card);box-shadow:var(--shadow);-webkit-overflow-scrolling:touch}
.aep-plan-table,.aep-cost-table{min-width:520px}
.aep-cost-table{min-width:640px}
.aep-plan-table th:first-child,.aep-plan-table td:first-child,.aep-cost-table th:first-child{position:sticky;left:0;background:var(--card);z-index:1;box-shadow:1px 0 0 rgba(139,107,74,.2)}
.aep-plan-table td,.aep-plan-table thead th:not(:first-child){text-align:center}
.aep-cost-table td:nth-child(2),.aep-cost-table td:nth-child(3){text-align:center;white-space:nowrap}
@media (max-width:767px){
  .aep-stack thead{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
  .aep-stack,.aep-stack tbody{display:block}
  .aep-stack tr{display:block;background:var(--card);border-radius:12px;box-shadow:var(--shadow);margin-bottom:12px;overflow:hidden}
  .aep-stack th,.aep-stack td{display:block;border:0;padding:6px 14px}
  .aep-stack tbody th{padding-top:12px;font-size:16px}
  .aep-stack td::before{content:attr(data-label)"：";color:var(--walnut);font-weight:400}
  .aep-stack td:last-child{padding-bottom:12px}
  .aep-change td.aep-before{background:#ece9e4}
  .aep-change td.aep-after{background:#e3ece6}
}
/* 商機 */
.aep-opps{list-style:none;padding:0;margin:24px 0 0;display:grid;gap:14px}
.aep-opps li{border-radius:12px;padding:18px;box-shadow:var(--shadow)}
.aep-opps h3{margin:8px 0 10px}
.aep-opps dl{margin:0;display:grid;gap:6px}
.aep-opps dl div{display:grid;grid-template-columns:56px 1fr;gap:8px;font-size:15px;line-height:1.6}
.aep-opps dt{font-weight:700;color:var(--walnut)}
.aep-opps dd{margin:0}
/* 試算 */
.aep-calc{display:grid;gap:16px;margin-top:8px}
.aep-calc-card{background:var(--card);border-radius:12px;box-shadow:var(--shadow);padding:18px}
.aep-calc-card h3 .aep-tier{margin-left:6px}
.aep-field{margin-bottom:12px}
.aep-field label{display:block;font-size:15px;line-height:1.6;margin-bottom:4px}
.aep-field-row{display:flex;gap:8px;align-items:center}
.aep-field-row input{flex:1;min-width:0;min-height:48px;font:inherit;font-size:17px;padding:8px 12px;border:1px solid #b5aa99;border-radius:8px;background:#fff;color:var(--ink)}
.aep-field-row input:focus{outline:3px solid var(--green);outline-offset:1px;border-color:var(--green)}
.aep-field-row span{flex:none;font-size:15px;min-width:2.5em}
.aep-field-hint{font-size:13px;color:#6c5a46;margin:4px 0 0 !important}
.aep-calc-result{background:#e3ece6;border-radius:10px;padding:12px 14px;font-size:15px;line-height:1.7;word-break:break-word}
.aep-calc-result p{margin:0 0 4px}
.aep-calc-note{margin-top:0}
/* 方案 */
.aep-sub{max-width:640px;margin-left:auto !important;margin-right:auto !important}
.aep-plans{display:grid;gap:16px;margin-top:24px}
.aep-plan{position:relative;background:var(--card);border-radius:14px;padding:22px 20px;box-shadow:var(--shadow);display:flex;flex-direction:column}
.aep-plan p{font-size:15px}
.aep-plan .aep-checks{flex:1}
.aep-plan-adv{outline:3px solid var(--green);outline-offset:-3px}
.aep-badge{position:absolute;top:-12px;right:16px;background:#b0472e;color:#fff;font-size:13px;font-weight:700;padding:2px 12px;border-radius:999px}
.aep-badge-todo{margin:0 0 8px !important}
.aep-price{font-size:40px;line-height:1.2;margin:4px 0 12px !important}
.aep-price span{font-size:14px;font-family:"Noto Sans TC",system-ui,sans-serif;font-weight:400;color:#6c5a46;margin-left:4px}
.aep-checks,.aep-crosses{list-style:none;padding:0;margin:0 0 16px}
.aep-checks li,.aep-crosses li{position:relative;padding-left:26px;margin-bottom:8px;font-size:15px;line-height:1.7}
.aep-checks li::before{content:"✓";position:absolute;left:0;color:var(--green);font-weight:700}
.aep-crosses li::before{content:"✕";position:absolute;left:0;color:#9a948c;font-weight:700}
.aep-fine{list-style:none;padding:0;margin:12px 0;display:grid;gap:4px;font-size:14px;line-height:1.7;color:#5e574f}
.aep-fine li::before{content:"・"}
.aep-center-list{text-align:center}
/* 價值 */
.aep-value th{font-weight:400}
.aep-reveal{text-align:center;margin:32px 0}
.aep-reveal p{margin:0 0 6px}
.aep-reveal-price{font-size:26px}
.aep-reveal-price strong{color:var(--green);font-size:34px}
.aep-compare{margin-top:16px}
.aep-risk{margin-bottom:8px}
/* 三步 */
.aep-steps{list-style:none;padding:0;margin:0 0 20px;display:grid;gap:12px}
.aep-steps li{border-radius:12px;padding:20px;box-shadow:var(--shadow);font-size:16px}
.aep-steps p{margin:0;font-size:15px}
.aep-step-no{display:inline-flex;width:48px;height:48px;border-radius:50%;background:var(--green);color:#fff;align-items:center;justify-content:center;font-size:24px;margin-bottom:10px}
/* 適合誰 */
.aep-fit{display:grid;gap:16px}
.aep-fit-yes,.aep-fit-no{border-radius:12px;padding:20px}
.aep-fit-yes{background:var(--card);box-shadow:var(--shadow);border-top:4px solid var(--green)}
.aep-fit-no{background:#ece7df;color:#5e574f;border-top:4px solid #b5aa99}
.aep-fit h3{font-size:17px}
/* 先確認 */
.aep-checklist{list-style:none;padding:0;margin:0;display:grid;gap:12px}
.aep-checklist li{display:flex;gap:10px;background:var(--card);border-radius:12px;padding:14px 16px;box-shadow:var(--shadow)}
.aep-checklist p{margin:4px 0 0;font-size:15px;line-height:1.7}
.aep-box{flex:none;font-size:20px;line-height:1.4;color:var(--green)}
/* 安全 */
.aep-safe h3{font-size:17px;margin-bottom:4px}
/* FAQ */
.aep-acc{display:grid;gap:0}
.aep-acc-item{border-bottom:1px solid rgba(139,107,74,.25)}
.aep-acc-h{margin:0 !important;font-size:16px !important;font-family:"Noto Sans TC",system-ui,sans-serif !important}
.aep-acc-head{width:100%;min-height:52px;display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px 4px;background:none;border:0;font:inherit;font-weight:700;font-size:16px;text-align:left;color:var(--ink);cursor:pointer}
.aep-acc-body{padding:0 4px 14px}
.aep-acc-body p{font-size:15px;margin:0}
/* 最後 */
.aep-final{background:linear-gradient(180deg,#d9c3a2,var(--oak))}
.aep-paths{display:grid;gap:12px;margin-bottom:8px}
.aep-paths>div{border-radius:12px;padding:18px}
.aep-paths p{margin:0;font-size:15px}
.aep-path-a{background:#e6e1d9;color:#5e574f}
.aep-path-b{background:var(--green);color:#fff}
.aep-path-b h3{color:#fff}
.aep-mini-plans{display:grid;gap:12px;max-width:760px;margin:0 auto}
.aep-mini{background:var(--card);border-radius:12px;padding:18px;box-shadow:var(--shadow);display:flex;flex-direction:column}
.aep-mini p{font-size:15px;flex:1}
.aep-mini-adv{outline:3px solid var(--green);outline-offset:-3px}
.aep-course{margin-top:48px !important;padding-top:32px;border-top:1px solid rgba(46,42,38,.2)}
.aep-course p{font-size:15px}
.aep-course .aep-btn{margin-bottom:8px}
.aep-footer{background:#2E2A26;color:#d9cfc2;padding:28px 16px;font-size:13px;line-height:2}
.aep-footer a{color:#f2e7d6}
.aep-footer p{max-width:1040px;margin:0 auto 6px}
.aep-footer-brand{font-size:15px;font-weight:700}
/* 返回頂部：在懸浮列上方 */
.aep-top{position:fixed;right:12px;bottom:calc(var(--sticky-cta-h) + 16px);z-index:39;width:44px;height:44px;border-radius:50%;border:1px solid rgba(139,107,74,.4);background:#fff;color:var(--ink);font-size:20px;font-weight:700;box-shadow:var(--shadow);cursor:pointer;opacity:0;visibility:hidden;transition:opacity .2s}
.aep-top-on{opacity:1;visibility:visible}
/* 底部懸浮購買列：低於全站彈窗（z-50）與通知 */
.aep-sticky{position:fixed;left:0;right:0;bottom:0;z-index:40;background:#fff;box-shadow:0 -4px 16px rgba(46,42,38,.12);padding:10px 12px calc(10px + env(safe-area-inset-bottom));transition:transform .2s ease}
.aep-sticky-off{transform:translateY(110%)}
.aep-sticky-inner{display:grid;grid-template-columns:1fr 1fr;gap:8px;max-width:720px;margin:0 auto;align-items:center}
.aep-sticky-note{display:none}
.aep-sbtn{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:48px;padding:4px 6px;border-radius:10px;text-decoration:none;box-sizing:border-box;border:2px solid var(--green);white-space:nowrap;line-height:1.25}
.aep-sbtn-main{font-size:16px;font-weight:700}
.aep-sbtn-sub{font-size:12px}
.aep-sbtn-basic{background:#fff;color:var(--green) !important}
.aep-sbtn-adv{background:var(--green);color:#fff !important}
.aep-sbtn-adv:hover{background:var(--green-h)}
.aep-sbtn:focus-visible{outline:3px solid #b0472e;outline-offset:2px}
.aep-sbtn-badge{position:absolute;top:-9px;right:6px;background:#FFF3C4;color:#6b5200;border:1px solid #f1dc8a;font-size:10px;font-weight:700;line-height:1.5;padding:0 6px;border-radius:999px}
@media (min-width:768px){
  .aep{font-size:18px}
  .aep h1{font-size:44px}.aep h2{font-size:32px}.aep h3{font-size:20px}
  .aep-sec{padding:104px 32px}
  .aep-br-wide{display:inline}
  .aep-hero-grid{grid-template-columns:1.1fr 1fr}
  .aep-story-grid{grid-template-columns:300px 1fr;align-items:start}
  .aep-buy-pair{grid-template-columns:auto auto;justify-content:start;align-items:center}
  .aep-buy-pair .aep-btn-primary{order:0}
  .aep-buy-pair .aep-btn{width:auto;min-width:220px}
  .aep-demo+p+.aep-buy-pair,.aep-calc+.aep-buy-pair,.aep-risk+.aep-buy-pair{justify-content:center}
  .aep-cards{grid-template-columns:1fr 1fr}
  .aep-statline strong{font-size:30px}
  .aep-statline span{font-size:13px}
  .aep-work{grid-template-columns:1fr 1fr}
  .aep-demo{grid-template-columns:repeat(3,1fr)}
  .aep-opps{grid-template-columns:repeat(2,1fr)}
  .aep-calc{grid-template-columns:1fr 1fr}
  .aep-calc-note{grid-column:1/-1}
  .aep-plans{grid-template-columns:1fr 1fr;align-items:stretch}
  .aep-plan-adv{order:2}
  .aep-steps{grid-template-columns:repeat(3,1fr)}
  .aep-fit{grid-template-columns:1fr 1fr}
  .aep-safe{grid-template-columns:1fr 1fr}
  .aep-paths{grid-template-columns:1fr 1fr}
  .aep-mini-plans{grid-template-columns:1fr 1fr}
  .aep-mini-adv{order:2}
  .aep-top{right:24px}
  .aep-sticky{padding:12px 24px calc(12px + env(safe-area-inset-bottom))}
  .aep-sticky-inner{grid-template-columns:minmax(260px,300px) minmax(260px,300px);justify-content:center;gap:16px}
  .aep-sbtn{min-height:52px}
  .aep-sbtn-badge{font-size:11px;top:-10px}
}
@media (min-width:1100px){
  .aep-sticky-inner{max-width:1000px;grid-template-columns:auto minmax(260px,300px) minmax(260px,300px)}
  .aep-sticky-note{display:block;font-size:14px;color:#5e574f;white-space:nowrap;padding-right:8px}
}
@media (prefers-reduced-motion:reduce){
  .aep *{animation:none !important;transition:none !important}
}
`;
