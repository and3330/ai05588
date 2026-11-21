import { useEffect, useId, useState, type ReactNode } from "react";
import { MotionConfig } from "framer-motion";
import { PACK, ROLE_CARDS, SKILL_COUNT, visibleSkillGroups } from "@/config/aiEmployeePack";
import { TextAnimate } from "@/components/magicui/text-animate";
import { BlurFade } from "@/components/magicui/blur-fade";
import { MagicCard, MAGIC_CARD_CSS } from "@/components/magicui/magic-card";
import { FlickeringGrid } from "@/components/magicui/flickering-grid";

/** 區塊標題：捲到時由模糊淡入（Magic UI Blur Fade）。 */
function H2({ children, className }: { children: ReactNode; className?: string }) {
  return <BlurFade><h2 className={className}>{children}</h2></BlurFade>;
}

/** 低調科技感背景：暖胡桃色閃爍格點，四周淡出（Magic UI Flickering Grid）。 */
function TechBackdrop({ opacity = 0.22 }: { opacity?: number }) {
  return (
    <div className="aep-backdrop" aria-hidden="true">
      <FlickeringGrid squareSize={3} gridGap={7} flickerChance={0.12} color="#8B6B4A" maxOpacity={opacity} />
    </div>
  );
}

// 一頁式銷售頁：「一包帶走的 AI 員工」(US$29)。規格見 src/config/aiEmployeePack.ts 開頭說明。
// 追蹤沿用全站已載入的 Meta Pixel 與 GA4；不帶任何客戶資料。

type Analytics = { fbq?: (...a: unknown[]) => void; gtag?: (...a: unknown[]) => void };
const w = () => window as unknown as Analytics;
const productParams = { content_name: PACK.name, content_ids: [PACK.productId], content_type: "product", value: PACK.price, currency: PACK.currency };
const gaItem = { items: [{ item_id: PACK.productId, item_name: PACK.name, price: PACK.price }], value: PACK.price, currency: PACK.currency };

function track(fb: { name: string; custom?: boolean; params?: Record<string, unknown> } | null, ga: { name: string; params?: Record<string, unknown> } | null) {
  try { if (fb) w().fbq?.(fb.custom ? "trackCustom" : "track", fb.name, fb.params ?? {}); } catch { /* 追蹤不能影響頁面 */ }
  try { if (ga) w().gtag?.("event", ga.name, ga.params ?? {}); } catch { /* 追蹤不能影響頁面 */ }
}

const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid"];
function rememberUtm() {
  try {
    const q = new URLSearchParams(window.location.search);
    const kept: Record<string, string> = {};
    for (const k of UTM_KEYS) { const v = q.get(k); if (v) kept[k] = v.slice(0, 200); }
    if (Object.keys(kept).length) sessionStorage.setItem("aep-utm", JSON.stringify(kept));
  } catch { /* storage optional */ }
}
function checkoutHref(): string {
  if (!PACK.checkoutUrl) return "";
  try {
    const url = new URL(PACK.checkoutUrl, window.location.origin);
    const kept = JSON.parse(sessionStorage.getItem("aep-utm") || "{}") as Record<string, string>;
    for (const [k, v] of Object.entries(kept)) if (!url.searchParams.has(k)) url.searchParams.set(k, v);
    return url.toString();
  } catch { return PACK.checkoutUrl; }
}

/** 老闆確認前的黃底佔位。正式版（preview=false）不顯示。 */
function Todo({ children }: { children: ReactNode }) {
  if (!PACK.preview) return null;
  return <span className="aep-todo">【待確認：{children}】</span>;
}

function BuyButton({ position, label }: { position: string; label: string }) {
  const href = checkoutHref();
  if (!href) {
    return (
      <div className="aep-buy-wrap">
        <button type="button" className="aep-btn aep-btn-primary" disabled aria-disabled="true">{label}</button>
        <p className="aep-small">結帳尚未開放<Todo>金流平台與結帳連結</Todo></p>
      </div>
    );
  }
  return (
    <a
      className="aep-btn aep-btn-primary"
      href={href}
      data-testid={`buy-${position}`}
      onClick={() => track(
        { name: "InitiateCheckout", params: { ...productParams, button_position: position } },
        { name: "begin_checkout", params: { ...gaItem, button_position: position } },
      )}
    >{label}</a>
  );
}

function SeminarLink({ variant, label }: { variant: "button" | "text"; label: string }) {
  if (!PACK.seminarUrl) return <p className="aep-small">{label}<Todo>說明會連結</Todo></p>;
  return (
    <a
      className={variant === "button" ? "aep-btn aep-btn-secondary" : "aep-text-link"}
      href={PACK.seminarUrl}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => track({ name: "Lead", params: { content_name: "免費線上說明會" } }, { name: "generate_lead", params: { content_name: "免費線上說明會" } })}
    >{label}</a>
  );
}

function ScrollLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <a className="aep-scroll" href={`#${to}`} onClick={(e) => {
      e.preventDefault();
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      document.getElementById(to)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
    }}>{children}</a>
  );
}

function Accordion({ items, defaultOpen = -1, onOpen, variant = "cards" }: { items: { title: ReactNode; body: ReactNode }[]; defaultOpen?: number; onOpen?: (i: number) => void; variant?: "cards" | "lines" }) {
  const [open, setOpen] = useState(defaultOpen);
  const base = useId();
  return (
    <div className={`aep-acc ${variant === "lines" ? "aep-acc-lines" : ""}`}>
      {items.map((it, i) => {
        const isOpen = open === i;
        return (
          <div key={i} className="aep-acc-item">
            <button
              type="button"
              className="aep-acc-head"
              aria-expanded={isOpen}
              aria-controls={`${base}-${i}`}
              onClick={() => { setOpen(isOpen ? -1 : i); if (!isOpen) onOpen?.(i); }}
            >
              <span>{it.title}</span><span aria-hidden="true">{isOpen ? "－" : "＋"}</span>
            </button>
            {isOpen && <div className="aep-acc-body" id={`${base}-${i}`}>{it.body}</div>}
          </div>
        );
      })}
    </div>
  );
}

/** 待補的圖：預覽版顯示灰框與說明，正式版只留灰框。 */
function Placeholder({ label, className = "" }: { label: string; className?: string }) {
  return <div className={`aep-ph ${className}`} role="img" aria-label={label}>{PACK.preview ? label : null}</div>;
}

const SECTION_IDS = ["hero", "day", "pain", "story", "what", "inside", "yours", "howto", "compare", "fit", "proof", "price", "refund", "faq", "next", "final"];

export default function AiEmployeePack() {
  const [showSticky, setShowSticky] = useState(false);

  useEffect(() => {
    rememberUtm();
    const prevTitle = document.title;
    document.title = `${PACK.name}｜小安老師的 ${SKILL_COUNT} 份 AI 員工上班手冊`;
    const metas: HTMLElement[] = [];
    // 全站 index.html 已有這些 meta：有就改內容、離開時改回，沒有才新增，避免同名 meta 互相矛盾。
    const restore: (() => void)[] = [];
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
    const desc = `我公司每天在用的 AI 員工工作流程，整理成 ${SKILL_COUNT} 個技能＋20 張角色卡，讓你直接教給你的 AI。US$${PACK.price}。`;
    setMeta("name", "description", desc);
    setMeta("property", "og:title", PACK.name);
    setMeta("property", "og:description", desc);
    if (PACK.preview) setMeta("name", "robots", "noindex, nofollow");
    const font = document.createElement("link");
    font.rel = "stylesheet";
    font.href = "https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;700&family=Noto+Serif+TC:wght@600&display=swap";
    document.head.appendChild(font);

    // ViewContent：進頁 3 秒或捲過 Hero，只送一次。
    let viewed = false;
    const sendView = () => {
      if (viewed) return; viewed = true;
      track({ name: "ViewContent", params: productParams }, { name: "view_item", params: gaItem });
    };
    const timer = window.setTimeout(sendView, 3000);

    const seen = new Set<string>();
    const depths = new Set<number>();
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const pct = max > 0 ? (window.scrollY / max) * 100 : 0;
      for (const d of [25, 50, 75, 90]) if (pct >= d && !depths.has(d)) { depths.add(d); track(null, { name: "scroll", params: { percent_scrolled: d } }); }
      const hero = document.getElementById("hero");
      if (hero && window.scrollY > hero.offsetHeight) sendView();
      // 價格區、最後 CTA 比一個畫面高，用位置判斷是否在畫面上，不靠 IntersectionObserver 比例。
      const onScreen = (id: string) => {
        const r = document.getElementById(id)?.getBoundingClientRect();
        return !!r && r.top < window.innerHeight && r.bottom > 0;
      };
      const story = document.getElementById("story");
      const pastStory = !!story && story.getBoundingClientRect().bottom < 0;
      setShowSticky(pastStory && !onScreen("price") && !onScreen("final"));
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const id = e.target.id;
        if (e.isIntersecting && !seen.has(id)) {
          seen.add(id);
          track(null, { name: "section_view", params: { section_id: id } });
          if (id === "price") track({ name: "ViewPrice", custom: true, params: productParams }, null);
        }
      }
      // 區塊進入畫面中間一帶才算「看到」，長區塊也一定觸發得到。
    }, { rootMargin: "-40% 0px -40% 0px" });
    for (const id of SECTION_IDS) { const el = document.getElementById(id); if (el) io.observe(el); }

    return () => {
      document.title = prevTitle;
      metas.forEach(m => m.remove());
      restore.forEach(fn => fn());
      font.remove();
      window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
      io.disconnect();
    };
  }, []);

  const groups = visibleSkillGroups();
  const aiWrote = PACK.showAiWrote;

  return (
    <MotionConfig reducedMotion="user">
    <div className="aep">
      <style>{CSS + MAGIC_CARD_CSS}</style>
      {PACK.preview && <div className="aep-preview-bar">預覽版：黃底【待確認】是還沒定的內容，灰色框是待補的圖。老闆核准前不上正式網址、不開金流。</div>}

      <header className="aep-nav">
        <span className="aep-brand">小安老師｜AI員工的起源</span>
        <Todo>品牌名與 logo</Todo>
      </header>

      <main>
        {/* 1 Hero */}
        <section id="hero" className="aep-sec aep-hero">
          <TechBackdrop />
          <div className="aep-wide aep-hero-grid">
            <div>
              <BlurFade delay={0.05}><span className="aep-eyebrow">AI 員工上班手冊｜{SKILL_COUNT} 個技能＋20 張角色卡</span></BlurFade>
              {aiWrote ? (
                <>
                  <TextAnimate as="h1" by="character" duration={1.2} startOnView={false}>{"這一頁銷售文案，不是我寫的。\n是我的 AI 行銷副總，凌晨兩點寫的。"}</TextAnimate>
                  <BlurFade delay={0.9}><p className="aep-lead">我公司的行銷、腳本、分鏡、客服，每天都是 AI 員工在做。我把它們的 {SKILL_COUNT} 份「上班手冊」整理成一包，你可以直接交給你的 AI。</p></BlurFade>
                </>
              ) : (
                <>
                  <TextAnimate as="h1" by="character" duration={1.2} startOnView={false}>我的公司，行銷、寫腳本、拆分鏡、回客服，每天都是 AI 員工在做。</TextAnimate>
                  <BlurFade delay={0.9}><p className="aep-lead">今天，我把它們的「上班手冊」交給你。</p></BlurFade>
                </>
              )}
              <BlurFade delay={1.1}>
                <p className="aep-small">這不是給你上的課，是給你的 AI 上的課。｜AI員工的起源</p>
                <ScrollLink to="day">看看我的 AI 員工怎麼上班 ↓</ScrollLink>
              </BlurFade>
            </div>
            <div className="aep-desk" role="img" aria-label="深夜暖燈下的木書桌，筆電上一份文件正在自己寫出來，椅子是空的">
              {PACK.preview && <span className="aep-chip">示意插畫｜正式主視覺另做（AI 生成要標註）</span>}
              <div className="aep-laptop" aria-hidden="true">
                <div className="aep-screen">
                  <span className="aep-line aep-line-1" /><span className="aep-line aep-line-2" /><span className="aep-line aep-line-3" /><span className="aep-line aep-line-4" />
                </div>
              </div>
              <div className="aep-chair" aria-hidden="true" />
            </div>
          </div>
        </section>

        {/* 2 我公司的一天 */}
        <section id="day" className="aep-sec">
          <div className="aep-inner">
            <H2>不是概念，是我公司每天真的在發生的事。</H2>
            <ol className="aep-timeline">
              {[
                ["我", "老闆", "我丟一句：「這週要推說明會。」"],
                ["點子王", "點子王", "AI 員工先查公司的知識庫，開好需求單，分給寫手和設計。"],
                ["平台寫手", "平台寫手", "寫手 AI 寫好社群文，先自己查證、自己審一遍，才送到我面前。"],
                ["腳本", "腳本＋分鏡", "腳本 AI 寫好短影音口播，分鏡 AI 拆成一格一格的畫面。"],
                ["私訊管家", "私訊管家", "有人在留言打關鍵字，系統先公開回覆，再私訊把資料送過去。"],
              ].map(([badge, who, text], i) => (
                <li key={text}>
                  <BlurFade className="aep-tl-row" delay={i * 0.08} direction="left">
                    <span className="aep-who"><span className="aep-avatar">{badge}</span><span className="aep-who-name">{who}</span></span>
                    <MagicCard className="aep-step">{text}</MagicCard>
                  </BlurFade>
                </li>
              ))}
              <li className="aep-timeline-last">
                <Placeholder label="老闆按下「確認」的手部特寫（真實照片）" className="aep-hand" />
                <span className="aep-step">我做的事只有兩件：<strong>看一眼，按確認。</strong><br />花錢、發布、寄信，沒有我按確認，它們一件都不會做。</span>
              </li>
            </ol>
          </div>
        </section>

        {/* 3 痛點 */}
        <section id="pain" className="aep-sec aep-alt">
          <div className="aep-inner">
            <H2>你的 AI 很聰明，但它不知道在你公司要怎麼做事。</H2>
            <Placeholder label="同一張書桌：冷色調、桌面凌亂、家人的椅子空著（與第 1 屏暖色對比）" className="aep-cold" />
            <ul className="aep-cards">
              {[
                "每開一個新對話，就要重講一次：我的品牌是什麼、口氣怎樣、哪些話不能說。",
                "叫它寫文案，寫出來一股 AI 味，還會自己編數字。",
                "短影音、懶人包、銷講稿，每一樣都要自己從頭想。",
                "一天到晚回訊息、改稿、追進度，晚上回到家，孩子已經睡了。",
              ].map(t => <MagicCard as="li" key={t}>{t}</MagicCard>)}
            </ul>
            <BlurFade>
              <p className="aep-big aep-center">問題不是 AI 不夠強。<br /><span className="aep-underline">是從來沒有人給它上過課。</span></p>
            </BlurFade>
            <p className="aep-center"><ScrollLink to="story">那要怎麼教它？↓</ScrollLink></p>
          </div>
        </section>

        {/* 4 轉折 */}
        <section id="story" className="aep-sec">
          <div className="aep-wide aep-story-grid">
            <Placeholder label="小安老師本人照片｜溫和、自然光" className="aep-portrait" />
            <div>
              <H2>我花了超過 US$20,000，才想通一件事。</H2>
              <p>我是小安老師。</p>
              <p>這幾年我自己做了大約 50 個 Replit 專案，花在 AI 系統上的錢超過 US$20,000。</p>
              <p>一開始我也是一個指令、一個指令下。<br />每換一個對話，就重講一次。</p>
              <p>後來我想通了：<br /><strong>我不應該每天上課給 AI 聽，我應該寫一份教材給它，讓它自己記住。</strong></p>
              <p>所以我把每一個工作寫成流程：<br />寫社群文，要先查證、再自審，審過才能發；<br />剪影片，要先出分鏡、做故事板，自己檢查完才交；<br />任何花錢、發布、寄信的事，一定要等我按確認。</p>
              <p>慢慢地，我的 AI 員工開始自己接需求、自己交件。<br />省下來的時間，我拿去陪家人。</p>
            </div>
          </div>
          <div className="aep-wide">
            <p className="aep-motto">做生意，上游是注意力，再來是判斷力，最後是原創。<br />注意力要你自己去爭取；判斷和原創，我把它寫成了流程。</p>
            <ul className="aep-statline">
              <li><strong>約 50 個</strong><span>Replit 專案</span></li>
              <li><strong>US$20,000+</strong><span>AI 系統花費</span></li>
              <li><strong>1,000+</strong><span>《AI 創業家》學員</span></li>
            </ul>
          </div>
        </section>

        {/* 5 這是什麼 */}
        <section id="what" className="aep-sec aep-alt">
          <div className="aep-wide aep-what-grid">
            <div>
              <H2>「{PACK.name}」是什麼？</H2>
              <p>它不是影片課，也不是一本電子書。</p>
              <p><strong>它是一包給 AI 讀的工作流程，我們叫它「技能」。</strong><br />每個技能是一個資料夾，裡面有一份說明文件，寫清楚：什麼時候用、需要什麼資料、步驟、怎麼檢查、要交出什麼、哪些事要先問你。</p>
              <p>你把它交給你的 AI，再把裡面標【】的地方換成你自己的生意，它就會照著你的規矩做事。</p>
              <ul className="aep-checks">
                <li>{SKILL_COUNT} 個技能（每個一個資料夾，部分附參考檔）</li>
                <li>20 張角色底層邏輯卡（文字卡＋圖卡）</li>
                <li>一份目錄、一份「建議先裝的 5 個」新手順序</li>
              </ul>
              <Todo>教學影片，確認要附才顯示這一行</Todo>
            </div>
            <div className="aep-folder" role="img" aria-label="攤開的牛皮紙資料夾，露出技能卡片的邊角">
              <span className="aep-folder-card aep-fc-1">短影音口播腳本</span>
              <span className="aep-folder-card aep-fc-2">社群寫手通用流程</span>
              <span className="aep-folder-card aep-fc-3">知識庫先查後寫回</span>
              <span className="aep-folder-body" />
            </div>
          </div>
        </section>

        {/* 6 裡面有什麼 */}
        <section id="inside" className="aep-sec">
          <div className="aep-inner">
            <H2>{SKILL_COUNT} 個技能，{groups.length + 1} 組工作，一位一位 AI 員工裝起來。</H2>
            <Accordion
              defaultOpen={0}
              onOpen={(i) => track(null, { name: "select_content", params: { content_type: "skill_group", item_id: String(i + 1) } })}
              items={[
                ...groups.map(g => ({
                  title: g.title,
                  body: (
                    <dl className="aep-skills">
                      {g.skills.map(s => (
                        <div key={s.name}>
                          <dt>{s.name}</dt>
                          <dd>{s.what}{s.unconfirmed && <> <Todo>來源授權</Todo></>}</dd>
                        </div>
                      ))}
                    </dl>
                  ),
                })),
              ]}
            />
            <div className="aep-roles-box">
              <h3>{["①", "②", "③", "④", "⑤"][groups.length] ?? "＋"} 加碼：20 張角色底層邏輯卡</h3>
              <p>每張卡寫好：一句話定位、向誰報告、唯一的工作、輸入、產出、流程、鐵則、交接給誰。<br />貼給你的 AI，它就知道自己是哪一位員工。</p>
              <ul className="aep-wall">
                {ROLE_CARDS.map(r => (
                  <li key={r}><span className="aep-card-img" aria-hidden="true">圖卡</span><span>{r}</span></li>
                ))}
              </ul>
              {PACK.preview && (
                <p className="aep-small">縮圖位置換成「角色底層邏輯卡／圖卡」真實檔案，上線前原尺寸逐張檢查。<Todo>圖卡是否 AI 生成（是就在牆右下角標「圖卡為 AI 生成」）</Todo></p>
              )}
            </div>
            <div className="aep-cta-block">
              <BuyButton position="section6" label={`我要這 ${SKILL_COUNT} 個技能｜US$${PACK.price}`} />
              <p className="aep-small">數位檔案｜交付方式：<Todo>交付方式</Todo></p>
            </div>
          </div>
        </section>

        {/* 7 換成你的公司 */}
        <section id="yours" className="aep-sec aep-alt">
          <div className="aep-inner">
            <H2>第 2 屏那一天，換成你的生意也可以。</H2>
            <p>你不用先有一個團隊。</p>
            <ol className="aep-hire">
              {[
                "先裝一位：讓它開工前先查你的資料，不再亂猜。",
                "再裝一位：讓它用你的口氣寫社群文，寫完先自己審。",
                "再裝一位：讓它把你的一句想法，寫成 60 秒的口播稿。",
              ].map((t, i) => <MagicCard as="li" key={t}><span className="aep-hire-row"><span className="aep-num">{i + 1}</span>{t}</span></MagicCard>)}
            </ol>
            <p>一位一位加，加到有一天你發現：<br />你做的事，只剩下判斷和按確認。</p>
            <p>會碰到發布、排程、私訊的技能，都寫好了：<strong>要先問你，你核准才做。</strong></p>
            <Placeholder label="插畫：老闆和家人在餐桌旁（建議插畫；用真實照片要家人同意）" className="aep-family" />
          </div>
        </section>

        {/* 8 怎麼開始用 */}
        <section id="howto" className="aep-sec">
          <div className="aep-wide">
            <H2 className="aep-center">裝一個、試一個，三步就能上手。</H2>
            <ol className="aep-steps">
              <MagicCard as="li"><span className="aep-step-no">1</span>打開你要的技能資料夾，把說明文件整份複製。</MagicCard>
              <MagicCard as="li">
                <span className="aep-step-no">2</span>貼給你的 AI，說：
                <CopyQuote text="請把這份存成技能。我的生意是【一句話】，請把標【】的地方改成我的版本，不確定的先問我。" />
              </MagicCard>
              <MagicCard as="li"><span className="aep-step-no">3</span>給它一個小任務試跑一次，順了再裝下一個。</MagicCard>
            </ol>
            <p className="aep-center">新手建議從「知識庫先查後寫回」開始，照附的「建議先裝的 5 個」一個一個來。</p>
            <p className="aep-center aep-small">檔案裡寫好、也實際示範過的是 Grok Bot。<Todo>其他 AI 工具是否實測</Todo></p>
          </div>
        </section>

        {/* 9 比較 */}
        <section id="compare" className="aep-sec aep-alt">
          <div className="aep-inner">
            <H2 className="aep-center">你可以自己摸，也可以直接帶走我們摸好的。</H2>
            <div className="aep-table-wrap">
              <table className="aep-table">
                <thead>
                  <tr><th scope="col"><span className="aep-sr">項目</span></th><th scope="col">自己從零寫</th><th scope="col">買一般 AI 課</th><th scope="col" className="aep-ours">{PACK.name}</th></tr>
                </thead>
                <tbody>
                  {[
                    ["誰要學", "你", "你", "你的 AI"],
                    ["拿到什麼", "一堆零散的指令", "影片和筆記", `${SKILL_COUNT} 個技能＋20 張角色卡`],
                    ["來源", "試錯", "講師示範", "公司每天在跑的流程"],
                    ["安全規則", "要自己想", "看課程", "會碰到發布、私訊的技能都寫好「要先問你」"],
                  ].map(([k, a, b, c]) => (
                    <tr key={k}><th scope="row">{k}</th><td data-label="自己從零寫">{a}</td><td data-label="買一般 AI 課">{b}</td><td data-label={PACK.name} className="aep-ours">✓ {c}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* 10 適合誰 */}
        <section id="fit" className="aep-sec">
          <div className="aep-inner">
            <H2 className="aep-center">這包是給想自己當老闆的人。</H2>
            <div className="aep-fit">
              <MagicCard className="aep-fit-yes">
                <h3>適合你，如果你：</h3>
                <ul className="aep-checks">
                  <li>正在做或想做一人公司、小團隊，什麼事都自己扛</li>
                  <li>已經在用 AI，但覺得它不夠「懂你的生意」</li>
                  <li>想把時間花在判斷和創作上，而不是一直重複交代</li>
                  <li>願意花一點時間，把【】換成你自己的內容</li>
                </ul>
              </MagicCard>
              <div className="aep-fit-no">
                <h3>可能不適合你，如果你：</h3>
                <ul className="aep-circles">
                  <li>期待買了就自動賺錢（這包不會自己跑，也不保證收入）</li>
                  <li>完全不打算打開檔案試一次</li>
                  <li>想找一步一步帶你操作的完整課程（那可以看下面的實戰班）</li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* 11 信任 */}
        <section id="proof" className="aep-sec aep-alt">
          <div className="aep-inner">
            <H2 className="aep-center">我們自己用，也教了很多人用。</H2>
            <ul className="aep-wood">
              {[["《AI 創業家》累積", "1,000+ 學員"], ["自己開發約", "50 個 Replit 專案"], ["AI 系統累計花費", "超過 US$20,000"]].map(([a, b]) => (
                <MagicCard as="li" key={b} background="#d6bf9c" gradientColor="rgba(255,244,222,.55)" gradientFrom="#F2E3C8" gradientTo="#8B6B4A">
                  <span className="aep-wood-row"><span>{a}</span><strong>{b}</strong></span>
                </MagicCard>
              ))}
            </ul>
            {PACK.preview && <p className="aep-center"><Todo>學員見證、廣告成效、認證履歷都先隱藏，真實佐證＋本人同意到位才開</Todo></p>}
          </div>
        </section>

        {/* 12 價格 */}
        <section id="price" className="aep-sec">
          <div className="aep-inner">
            <H2 className="aep-center">把我每天在用的流程，用 US${PACK.price} 帶回家。</H2>
            <MagicCard className="aep-price-card" gradientSize={320} background="#d6bf9c" gradientColor="rgba(255,244,222,.5)" gradientFrom="#F2E3C8" gradientTo="#8B6B4A">
              <p className="aep-price-name">{PACK.name}</p>
              <p className="aep-price">US${PACK.price}</p>
              <p className="aep-price-note">一次付費</p>
              {PACK.preview && <p className="aep-center"><Todo>要不要同時標新台幣參考價</Todo></p>}
              <ul className="aep-price-list">
                <li>✓ {SKILL_COUNT} 個技能</li>
                <li>✓ 20 張角色底層邏輯卡（文字卡＋圖卡）</li>
                <li>✓ 目錄＋「建議先裝的 5 個」新手順序</li>
                {PACK.preview && <li><Todo>教學影片</Todo></li>}
                {PACK.preview && <li><Todo>贈品；沒有就整行拿掉</Todo></li>}
              </ul>
              <p className="aep-small aep-center">付款方式：<Todo>金流平台</Todo>｜交付方式：<Todo>交付方式</Todo></p>
              <BuyButton position="section12" label={`立即帶走｜US$${PACK.price} →`} />
              <p className="aep-small aep-center">付款後<Todo>多久、用什麼方式</Todo>收到檔案</p>
            </MagicCard>
          </div>
        </section>

        {/* 13 退款 */}
        <section id="refund" className="aep-sec aep-alt aep-center">
          <div className="aep-inner">
            {PACK.preview && (
              <>
                <p><Todo>退款與保證標題</Todo></p>
                <p>退款與更新政策：<Todo>老闆確認前不寫任何承諾</Todo></p>
                <Placeholder label="老闆手寫簽名＋一句親筆的話（待確認）" className="aep-sign-box" />
              </>
            )}
          </div>
        </section>

        {/* 14 FAQ */}
        <section id="faq" className="aep-sec">
          <div className="aep-inner">
            <H2 className="aep-center">常見問題</H2>
            <Accordion
              variant="lines"
              onOpen={(i) => track(null, { name: "select_content", params: { content_type: "faq", item_id: `Q${i + 1}` } })}
              items={[
                { title: "Q1：我不會寫程式，可以用嗎？", body: <p>可以。技能是用中文寫的工作說明，你要做的是複製、貼上，再把【】換成你的生意。有幾個技能需要你的 AI 能生圖，或能接社群工具，技能裡都有寫清楚。</p> },
                { title: "Q2：買了之後，AI 就會自己幫我工作嗎？", body: <p>不會自己跑。它是一份「做法說明」，你要把它放進你自己的 AI，它才會照著做。會碰到發布、私訊、排程的技能，都寫好要先問你、你核准才做。</p> },
                { title: "Q3：要用哪個 AI？", body: <p>檔案寫好、也示範過的是 Grok Bot。其他 AI 工具：<Todo>待實測</Todo></p> },
                { title: "Q4：裡面有你們公司的帳號或資料嗎？", body: <p>沒有。我們已經把帳號、金鑰、客戶和營收數字都拿掉了，只留下做事的流程。也提醒你：密碼和金鑰不要貼進技能裡，也不要貼到聊天裡。</p> },
                ...(PACK.preview ? [
                  { title: "Q5：這些技能是誰寫的？", body: <p><Todo>等技能來源確認完再寫</Todo></p> },
                  { title: "Q6：可以分享給朋友，或拿去賣嗎？", body: <p><Todo>授權範圍：個人自用、團隊共用、轉傳或轉賣</Todo></p> },
                  { title: "Q7：之後會更新嗎？", body: <p><Todo>更新政策</Todo></p> },
                  { title: "Q8：怎麼收到檔案？", body: <p><Todo>付款後寄下載連結，或從會員頁下載</Todo></p> },
                  { title: "Q9：可以退款嗎？", body: <p>請看上面的「退款與保證」。<Todo>退款規則</Todo></p> },
                ] : []),
                ...(aiWrote ? [{ title: "Q10：這一頁真的是 AI 寫的嗎？", body: <p>是。初稿是我的 AI 行銷副總寫的，我看過、改過、按了確認。這正是這包在教的事。</p> }] : []),
              ]}
            />
          </div>
        </section>

        {/* 15 實戰班 */}
        <section id="next" className="aep-sec aep-alt">
          <div className="aep-inner">
            <div className="aep-next-card">
              <Placeholder label="課堂照（學員臉打碼或取得同意）" className="aep-class" />
              <div>
                <H2>想要我帶著你一起建？</H2>
                <p>這一包是工具。<br />如果你想要我現場示範，帶你從零把一整個 AI 團隊建起來、串起來、驗收，可以先來聽一場免費線上說明會，再看看《AI 超級主理人》實戰班適不適合你。</p>
                {PACK.preview && <p><Todo>課名（《AI 超級主理人》vs「GrokBOT AI 員工實戰班」）；買過這包報名有無折抵</Todo></p>}
                <SeminarLink variant="button" label="報名免費線上說明會 →" />
              </div>
            </div>
          </div>
        </section>

        {/* 16 最後 CTA */}
        <section id="final" className="aep-sec aep-final">
          <TechBackdrop opacity={0.18} />
          <div className="aep-wide aep-final-grid">
            <div>
              <H2>把我每天在用的方法，帶回去教你的 AI。</H2>
              {aiWrote
                ? <p>你剛剛讀完的這一頁，是我的 AI 員工寫的。<br />我只做了一件事：看過，按確認。</p>
                : <p>這一頁的每一個流程，都是我公司每天在跑的。<br />我做的事，只有看過、按確認。</p>}
              <p>你也可以。<br />你不用再當那個每天重講一遍的人。<br />讓 AI 去學，你去做只有你能做的事，<br />然後早一點回家。</p>
              <p className="aep-sign">—— 小安老師</p>
              <BuyButton position="section16" label={`一包帶走 AI 員工｜US$${PACK.price} →`} />
              <SeminarLink variant="text" label="還想多了解？報名免費線上說明會 →" />
            </div>
            <Placeholder label="小安老師微笑半身照" className="aep-portrait aep-portrait-final" />
          </div>
        </section>
      </main>

      <footer className="aep-footer">
        <p>
          <a href="/terms">服務條款</a> <Todo>授權條款</Todo>　退款政策 <Todo>退款政策</Todo>　<a href="/privacy">隱私權政策（含 Cookie 告知）</a> <Todo>公司既有版本</Todo>　聯絡方式 <Todo>客服 Email 或表單</Todo>
        </p>
        <p>本頁使用 Cookie 與分析工具（Meta Pixel、Google Analytics）。頁面部分圖片為 AI 生成（有用 AI 圖才放）｜公司名稱／統編 <Todo>要不要顯示</Todo></p>
      </footer>

      <div className={`aep-sticky ${showSticky ? "aep-sticky-on" : ""}`} aria-hidden={!showSticky}>
        <span>{PACK.name}｜US${PACK.price}</span>
        {PACK.checkoutUrl
          ? <a className="aep-btn aep-btn-primary aep-btn-sm" href={checkoutHref()} tabIndex={showSticky ? 0 : -1}
              onClick={() => track({ name: "InitiateCheckout", params: { ...productParams, button_position: "sticky" } }, { name: "begin_checkout", params: { ...gaItem, button_position: "sticky" } })}>立即帶走</a>
          : <button type="button" className="aep-btn aep-btn-primary aep-btn-sm" disabled tabIndex={-1}>尚未開放</button>}
      </div>
    </div>
    </MotionConfig>
  );
}

function CopyQuote({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <span className="aep-quote">
      <q>{text}</q>
      <button type="button" onClick={() => {
        navigator.clipboard?.writeText(text).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 2000); }).catch(() => {});
      }}>{copied ? "已複製" : "一鍵複製這句話"}</button>
    </span>
  );
}

const CSS = `
.aep{--bg:#F7F3EC;--alt:#EDE6DA;--oak:#D8C3A5;--walnut:#8B6B4A;--ink:#2E2A26;--green:#3F5A4A;--green-h:#344B3D;--todo:#FFF3C4;--card:#FBF8F3;--shadow:0 4px 16px rgba(46,42,38,.08);
  background:var(--bg);color:var(--ink);font-family:"Noto Sans TC",system-ui,sans-serif;font-size:17px;line-height:1.8;min-height:100vh;padding-bottom:80px}
.aep h1,.aep h2,.aep h3,.aep-price,.aep-motto,.aep-statline strong,.aep-wood strong,.aep-big,.aep-brand,.aep-step-no{font-family:"Noto Serif TC",serif;font-weight:600}
.aep h1{font-size:32px;line-height:1.35;margin:0 0 20px}
.aep h2{font-size:25px;line-height:1.4;margin:0 0 24px}
.aep h3{font-size:18px;line-height:1.5;margin:0 0 10px}
.aep p{margin:0 0 16px}
.aep a{color:var(--green)}
.aep-center{text-align:center}
.aep-small{font-size:14px;line-height:1.6;color:var(--walnut)}
.aep-todo{display:inline;background:var(--todo);color:#6b5200;padding:1px 6px;border-radius:4px;font-size:13px;line-height:1.9;border:1px solid #f1dc8a}
.aep-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.aep-preview-bar{background:var(--todo);color:#6b5200;font-size:14px;text-align:center;padding:6px 16px}
.aep-nav{position:sticky;top:0;z-index:20;min-height:56px;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 16px;background:rgba(247,243,236,.88);backdrop-filter:blur(6px);border-bottom:1px solid rgba(139,107,74,.15)}
.aep-sec{padding:72px 16px;position:relative}
.aep-alt{background:var(--alt)}
/* Magic UI 動態背景：閃爍格點，四周用遮罩淡出，內容疊在上面 */
.aep-backdrop{position:absolute;inset:0;z-index:0;pointer-events:none;overflow:hidden;-webkit-mask-image:radial-gradient(ellipse 75% 70% at 50% 40%,#000 25%,transparent 80%);mask-image:radial-gradient(ellipse 75% 70% at 50% 40%,#000 25%,transparent 80%)}
.aep-hero>.aep-wide,.aep-final>.aep-wide{position:relative;z-index:1}
.aep-hero{background:radial-gradient(ellipse 60% 50% at 20% 20%,rgba(216,195,165,.35),transparent 70%),var(--bg)}
.aep-eyebrow{display:inline-block;margin-bottom:18px;padding:4px 14px;border:1px solid rgba(139,107,74,.35);border-radius:999px;font-size:13px;letter-spacing:.08em;color:var(--walnut);background:rgba(251,248,243,.7);backdrop-filter:blur(4px)}
.aep-tl-row{display:flex;gap:14px;align-items:center;width:100%}
.aep-hire-row{display:flex;gap:12px;align-items:center}
.aep-wood-row{display:flex;flex-direction:column}
.aep-inner{max-width:680px;margin:0 auto}
.aep-wide{max-width:1040px;margin:0 auto}
.aep-lead{font-size:17px}
.aep-scroll{display:inline-block;margin-top:8px;color:var(--green);text-decoration:none;font-weight:700}
.aep-hero-grid,.aep-story-grid,.aep-what-grid,.aep-final-grid{display:grid;gap:32px;align-items:center}
/* Hero 示意插畫 */
.aep-desk{position:relative;aspect-ratio:4/3;border-radius:12px;overflow:hidden;background:radial-gradient(ellipse at 50% 18%,rgba(255,214,150,.6),transparent 55%),linear-gradient(180deg,#3d322a 0%,#4b3d31 68%,#b08d64 68%,#a4825b 100%)}
.aep-chip{position:absolute;top:12px;left:12px;z-index:2;background:rgba(46,42,38,.75);color:#f2e7d6;font-size:12px;padding:3px 10px;border-radius:999px}
.aep-laptop{position:absolute;left:24%;width:52%;bottom:30%;aspect-ratio:16/10;background:#26221f;border-radius:8px 8px 0 0;padding:4%;box-sizing:border-box}
.aep-laptop::after{content:"";position:absolute;left:-12%;right:-12%;bottom:-8%;height:8%;background:#26221f;border-radius:0 0 6px 6px}
.aep-screen{height:100%;background:#f7f3ec;border-radius:3px;padding:8% 7%;box-sizing:border-box;display:flex;flex-direction:column;gap:7%}
.aep-line{display:block;height:6%;min-height:4px;border-radius:2px;background:#d2bfa4}
.aep-line-1{width:55%;background:#a7825e}.aep-line-2{width:85%}.aep-line-3{width:75%}
.aep-line-4{width:0;background:#a7825e;animation:aep-type 3s steps(12) infinite}
.aep-chair{position:absolute;right:8%;bottom:0;width:18%;height:34%;border:5px solid #6b4f36;border-bottom:0;border-radius:6px 6px 0 0;box-sizing:border-box}
@keyframes aep-type{0%{width:0}70%,100%{width:40%}}
/* Placeholder */
.aep-ph{display:flex;align-items:center;justify-content:center;text-align:center;padding:16px;border-radius:12px;background:#ddd2c1;color:#6c5a46;font-size:13px;line-height:1.6;min-height:140px;box-sizing:border-box}
.aep-cold{background:#aab2ba;color:#3d454c;min-height:150px;margin-bottom:20px}
.aep-portrait{min-height:300px}
.aep-family{min-height:180px;margin-top:24px}
.aep-hand{min-height:96px;width:120px;flex:none;font-size:12px}
.aep-class{min-height:170px}
.aep-sign-box{max-width:280px;min-height:90px;margin:8px auto 0}
/* 一天 */
.aep-timeline{list-style:none;padding:0;margin:0;display:grid;gap:12px}
.aep-timeline li{display:flex;gap:14px;align-items:center}
.aep-who{flex:none;width:60px;display:flex;flex-direction:column;align-items:center;gap:2px}
.aep-avatar{width:40px;height:40px;border-radius:50%;background:var(--oak);display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;text-align:center;line-height:1.1}
.aep-who-name{font-size:11px;color:var(--walnut);white-space:nowrap}
.aep-step{flex:1;background:var(--card);border-radius:12px;padding:12px 16px;box-shadow:var(--shadow);font-size:16px}
.aep-timeline-last{background:var(--card);border-radius:12px;padding:12px;box-shadow:var(--shadow)}
.aep-timeline-last .aep-step{box-shadow:none;padding:0;background:none}
/* 痛點 */
.aep-cards{list-style:none;padding:0;margin:0 0 32px;display:grid;gap:12px}
.aep-cards li{background:var(--card);border-radius:12px;padding:14px 16px;box-shadow:var(--shadow);font-size:16px}
.aep-big{font-size:22px;line-height:1.6}
.aep-underline{border-bottom:2px solid var(--oak)}
/* 轉折 */
.aep-motto{font-size:21px;line-height:1.7;text-align:center;margin:48px 0 24px}
.aep-statline{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(3,1fr);border-top:1px solid rgba(139,107,74,.3);border-bottom:1px solid rgba(139,107,74,.3)}
.aep-statline li{padding:16px 4px;text-align:center;display:flex;flex-direction:column}
.aep-statline strong{font-size:20px}
.aep-statline span{font-size:12px;color:var(--walnut)}
/* 是什麼 */
.aep-checks,.aep-circles{list-style:none;padding:0;margin:0 0 16px}
.aep-checks li,.aep-circles li{position:relative;padding-left:28px;margin-bottom:8px}
.aep-checks li::before{content:"✓";position:absolute;left:0;color:var(--green);font-weight:700}
.aep-circles li::before{content:"○";position:absolute;left:0;color:#9a948c}
.aep-folder{position:relative;height:230px;max-width:340px;margin:0 auto;width:100%}
.aep-folder-body{position:absolute;left:10%;right:10%;bottom:0;height:52%;background:#c9a679;border-radius:10px;box-shadow:var(--shadow)}
.aep-folder-card{position:absolute;width:56%;height:46%;background:#fff;border:1px solid #e2d6c3;border-radius:6px;padding:10px;font-size:13px;box-shadow:var(--shadow);box-sizing:border-box}
.aep-fc-1{left:14%;top:6%;transform:rotate(-6deg)}
.aep-fc-2{left:22%;top:14%;transform:rotate(-2deg)}
.aep-fc-3{left:30%;top:22%;transform:rotate(3deg)}
/* 裡面有什麼 */
.aep-acc{display:grid;gap:10px}
.aep-acc-item{background:var(--card);border-radius:12px;box-shadow:var(--shadow)}
.aep-acc-head{width:100%;min-height:48px;display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px 16px;background:none;border:0;font:inherit;font-weight:700;font-size:16px;text-align:left;color:var(--ink);cursor:pointer}
.aep-acc-head:focus-visible{outline:3px solid var(--green);outline-offset:2px;border-radius:12px}
.aep-acc-body{padding:0 16px 16px}
.aep-acc-lines{gap:0}
.aep-acc-lines .aep-acc-item{background:none;box-shadow:none;border-radius:0;border-bottom:1px solid rgba(139,107,74,.25)}
.aep-skills{margin:0;display:grid}
.aep-skills div{display:grid;gap:2px;border-top:1px solid rgba(139,107,74,.15);padding:10px 0}
.aep-skills dt{font-weight:700;font-size:15px}
.aep-skills dd{margin:0;font-size:15px}
.aep-roles-box{margin-top:12px;background:var(--card);border-radius:12px;box-shadow:var(--shadow);padding:16px}
.aep-roles-box p{font-size:15px}
.aep-wall{list-style:none;margin:0 0 12px;padding:12px;display:grid;grid-template-columns:repeat(2,1fr);gap:10px;background:#c9a679;border-radius:10px}
.aep-wall li{background:#f7f3ec;border-radius:8px;padding:8px;display:flex;flex-direction:column;align-items:center;gap:6px;font-size:13px;text-align:center;box-shadow:0 2px 6px rgba(46,42,38,.12)}
.aep-card-img{width:100%;aspect-ratio:3/4;max-height:120px;background:#e6dccd;border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:11px;color:#9a8a74}
.aep-cta-block{margin-top:28px;text-align:center}
.aep-btn{display:inline-flex;align-items:center;justify-content:center;width:100%;min-height:52px;padding:0 28px;border-radius:12px;font-weight:700;font-size:17px;text-decoration:none;cursor:pointer;border:2px solid var(--green);box-sizing:border-box}
.aep-btn-primary{background:var(--green);color:#fff !important}
.aep-btn-primary:hover{background:var(--green-h)}
.aep-btn-primary:disabled{opacity:.55;cursor:not-allowed}
.aep-btn-secondary{background:transparent;color:var(--green) !important}
.aep-btn-sm{width:auto;min-height:44px;font-size:16px;padding:0 18px}
.aep-buy-wrap{display:grid;gap:6px;justify-items:center}
.aep-text-link{display:inline-block;margin-top:14px;font-weight:700}
/* 換成你的 */
.aep-hire{list-style:none;padding:0;margin:0 0 20px;display:grid;gap:10px}
.aep-hire li{background:var(--card);border-radius:12px;padding:12px 16px;box-shadow:var(--shadow);font-size:16px}
.aep-num{flex:none;width:28px;height:28px;border-radius:50%;background:var(--green);color:#fff;display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:700}
/* 三步 */
.aep-steps{list-style:none;padding:0;margin:0 0 24px;display:grid;gap:12px}
.aep-steps li{background:var(--card);border-radius:12px;padding:20px;box-shadow:var(--shadow);font-size:16px}
.aep-step-no{display:block;font-size:28px;color:var(--walnut);line-height:1;margin-bottom:12px}
.aep-quote{display:block;margin-top:10px;background:var(--alt);border-radius:8px;padding:12px 14px}
.aep-quote q{display:block;margin-bottom:10px;font-size:15px}
.aep-quote button{min-height:44px;padding:0 14px;border-radius:8px;border:1px solid var(--walnut);background:var(--card);color:var(--ink);font:inherit;font-size:14px;cursor:pointer}
/* 比較表 */
.aep-table-wrap{overflow-x:auto}
.aep-table{width:100%;border-collapse:collapse;font-size:14px;line-height:1.6;min-width:520px}
.aep-table th,.aep-table td{padding:12px 10px;text-align:left;border-bottom:1px solid rgba(139,107,74,.2);vertical-align:top}
.aep-table thead th{font-weight:700}
.aep-table tbody th{font-weight:700;white-space:nowrap}
.aep-table .aep-ours{background:#e4d2b6;font-weight:700}
@media (max-width:767px){
  .aep-table{min-width:0}
  .aep-table thead{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
  .aep-table tr{display:block;background:var(--card);border-radius:12px;box-shadow:var(--shadow);margin-bottom:12px;overflow:hidden}
  .aep-table th,.aep-table td{display:block;border:0;padding:6px 14px}
  .aep-table tbody th{padding-top:12px;font-size:15px}
  .aep-table td::before{content:attr(data-label)"：";color:var(--walnut);font-weight:400}
  .aep-table td.aep-ours{padding-bottom:12px}
}
/* 適合誰 */
.aep-fit{display:grid;gap:16px}
.aep-fit-yes,.aep-fit-no{border-radius:12px;padding:20px;font-size:16px}
.aep-fit-yes{background:var(--card);box-shadow:var(--shadow)}
.aep-fit-no{background:#ece7df;color:#5e574f}
.aep-fit h3{font-size:16px}
/* 信任 */
.aep-wood{list-style:none;padding:0;margin:0 0 16px;display:grid;gap:12px}
.aep-wood li{background:linear-gradient(180deg,#dcc7a8,#cfb690);border-radius:12px;padding:18px 16px;text-align:center;box-shadow:var(--shadow)}
.aep-wood span{font-size:13px;color:#5d4630}
.aep-wood strong{font-size:26px;line-height:1.4}
/* 價格 */
.aep-price-card{background:linear-gradient(180deg,#dcc7a8,#cfb690);border-radius:12px;padding:28px 20px;box-shadow:var(--shadow)}
.aep-price-name{text-align:center;font-weight:700;margin:0 !important}
.aep-price{font-size:44px;line-height:1.2;margin:4px 0 0 !important;text-align:center}
.aep-price-note{text-align:center;font-size:14px;color:#5d4630}
.aep-price-list{list-style:none;margin:0 0 16px;padding:16px;background:var(--card);border-radius:10px;display:grid;gap:6px;font-size:15px}
/* FAQ、實戰班、最後 */
.aep-next-card{display:grid;gap:20px;background:var(--card);border-radius:12px;padding:20px;box-shadow:var(--shadow)}
.aep-next-card h2{font-size:22px;margin-bottom:12px}
.aep-final{background:linear-gradient(180deg,#d9c3a2,var(--oak))}
.aep-sign{font-family:"Noto Serif TC",serif}
.aep-final-grid .aep-buy-wrap{justify-items:start}
.aep-portrait-final{min-height:280px;background:#e8dcc9}
.aep-footer{background:#2E2A26;color:#d9cfc2;padding:28px 16px;font-size:13px;line-height:2}
.aep-footer a{color:#f2e7d6}
.aep-footer p{max-width:1040px;margin:0 auto 6px}
.aep-sticky{position:fixed;left:0;right:0;bottom:0;z-index:30;display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:64px;padding:8px 16px calc(8px + env(safe-area-inset-bottom));background:rgba(247,243,236,.94);border-top:1px solid rgba(139,107,74,.25);font-weight:700;font-size:15px;transform:translateY(110%);transition:transform .25s ease}
.aep-sticky-on{transform:none}
@media (min-width:768px){
  .aep{font-size:18px;padding-bottom:0}
  .aep h1{font-size:50px}.aep h2{font-size:32px}.aep h3{font-size:20px}
  .aep-sec{padding:112px 32px}
  .aep-hero-grid{grid-template-columns:1.05fr 1fr}
  .aep-story-grid{grid-template-columns:300px 1fr;align-items:start}
  .aep-what-grid{grid-template-columns:1.4fr 1fr}
  .aep-final-grid{grid-template-columns:1.3fr 1fr}
  .aep-cards{grid-template-columns:1fr 1fr}
  .aep-statline strong{font-size:28px}
  .aep-statline span{font-size:13px}
  .aep-skills div{grid-template-columns:170px 1fr;gap:16px}
  .aep-wall{grid-template-columns:repeat(5,1fr)}
  .aep-steps{grid-template-columns:repeat(3,1fr)}
  .aep-fit{grid-template-columns:1fr 1fr}
  .aep-wood{grid-template-columns:repeat(3,1fr)}
  .aep-price-card{max-width:440px;margin:0 auto}
  .aep-price{font-size:56px}
  .aep-next-card{grid-template-columns:200px 1fr;align-items:center;padding:28px}
  .aep-btn{width:auto}
  .aep-cta-block .aep-btn,.aep-price-card .aep-btn{min-width:280px}
  .aep-price-card .aep-btn{width:100%}
  .aep-sticky{display:none}
}
@media (prefers-reduced-motion:reduce){
  .aep *{animation:none !important;transition:none !important}
  .aep-line-4{width:40%}
}
`;
