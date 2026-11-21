import { useEffect, useId, useState, type ReactNode } from "react";
import { PACK, ROLE_CARDS, SKILL_COUNT, visibleSkillGroups } from "@/config/aiEmployeePack";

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

function Accordion({ items, defaultOpen = -1, onOpen }: { items: { title: ReactNode; body: ReactNode }[]; defaultOpen?: number; onOpen?: (i: number) => void }) {
  const [open, setOpen] = useState(defaultOpen);
  const base = useId();
  return (
    <div className="aep-acc">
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

function Photo({ label, className = "" }: { label: string; className?: string }) {
  return <div className={`aep-photo ${className}`} role="img" aria-label={label}>{PACK.preview && <span className="aep-todo">【待補圖：{label}】</span>}</div>;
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
    <div className="aep">
      <style>{CSS}</style>
      {PACK.preview && <div className="aep-preview-bar">預覽版：黃底【待確認】是還沒定的內容，老闆核准前不上正式網址、不開金流。</div>}

      <header className="aep-nav">
        <span className="aep-brand">小安老師｜AI員工的起源</span><Todo>品牌名與 logo</Todo>
      </header>

      <main>
        {/* 1 Hero */}
        <section id="hero" className="aep-sec aep-hero">
          <div className="aep-inner">
            {aiWrote ? (
              <>
                <h1>這一頁銷售文案，不是我寫的。<br />是我的 AI 行銷副總，凌晨兩點寫的。</h1>
                <p className="aep-lead">我公司的行銷、腳本、分鏡、客服，每天都是 AI 員工在做。<br />我把它們的 {SKILL_COUNT} 份「上班手冊」整理成一包，你可以直接交給你的 AI。</p>
              </>
            ) : (
              <>
                <h1>我的公司，行銷、寫腳本、拆分鏡、回客服，每天都是 AI 員工在做。</h1>
                <p className="aep-lead">今天，我把它們的「上班手冊」交給你。</p>
              </>
            )}
            <div className="aep-desk" role="img" aria-label="深夜暖燈下的木書桌，筆電上一份文件正在自己寫出來，椅子是空的">
              <div className="aep-screen"><span className="aep-typing">這週要推說明會，先查知識庫……</span><span className="aep-caret" aria-hidden="true" /></div>
              <div className="aep-chair" aria-hidden="true" />
            </div>
            <p className="aep-small">這不是給你上的課，是給你的 AI 上的課。｜AI員工的起源</p>
            <ScrollLink to="day">看看我的 AI 員工怎麼上班 ↓</ScrollLink>
          </div>
        </section>

        {/* 2 我公司的一天 */}
        <section id="day" className="aep-sec aep-alt">
          <div className="aep-inner">
            <h2>不是概念，是我公司每天真的在發生的事。</h2>
            <ol className="aep-timeline">
              {[
                ["點子王", "我丟一句：「這週要推說明會。」"],
                ["總經理", "AI 員工先查公司的知識庫，開好需求單，分給寫手和設計。"],
                ["平台寫手", "寫手 AI 寫好社群文，先自己查證、自己審一遍，才送到我面前。"],
                ["分鏡導演", "腳本 AI 寫好短影音口播，分鏡 AI 拆成一格一格的畫面。"],
                ["私訊管家", "有人在留言打關鍵字，系統先公開回覆，再私訊把資料送過去。"],
              ].map(([who, text]) => (
                <li key={text}><span className="aep-avatar" aria-label={who}>{who.slice(0, 2)}</span><span>{text}</span></li>
              ))}
              <li><span className="aep-avatar aep-avatar-you" aria-label="老闆">確認</span><span>我做的事只有兩件：<strong>看一眼，按確認。</strong></span></li>
            </ol>
            <p className="aep-note">花錢、發布、寄信，沒有我按確認，它們一件都不會做。</p>
            <ScrollLink to="pain">↓</ScrollLink>
          </div>
        </section>

        {/* 3 痛點 */}
        <section id="pain" className="aep-sec">
          <div className="aep-inner">
            <h2>你的 AI 很聰明，但它不知道在你公司要怎麼做事。</h2>
            <ul className="aep-cards">
              <li>每開一個新對話，就要重講一次：我的品牌是什麼、口氣怎樣、哪些話不能說。</li>
              <li>叫它寫文案，寫出來一股 AI 味，還會自己編數字。</li>
              <li>短影音、懶人包、銷講稿，每一樣都要自己從頭想。</li>
              <li>一天到晚回訊息、改稿、追進度，晚上回到家，孩子已經睡了。</li>
            </ul>
            <p className="aep-big">問題不是 AI 不夠強。<br />是<strong>從來沒有人給它上過課。</strong></p>
            <ScrollLink to="story">那要怎麼教它？↓</ScrollLink>
          </div>
        </section>

        {/* 4 轉折 */}
        <section id="story" className="aep-sec aep-alt">
          <div className="aep-inner aep-two">
            <Photo label="小安老師本人照片（自然光）" className="aep-portrait" />
            <div>
              <h2>我花了超過 US$20,000，才想通一件事。</h2>
              <p>我是小安老師。</p>
              <p>這幾年我自己做了大約 50 個 Replit 專案，花在 AI 系統上的錢超過 US$20,000。</p>
              <p>一開始我也是一個指令、一個指令下。<br />每換一個對話，就重講一次。</p>
              <p>後來我想通了：<br /><strong>我不應該每天上課給 AI 聽，我應該寫一份教材給它，讓它自己記住。</strong></p>
              <p>所以我把每一個工作寫成流程：<br />寫社群文，要先查證、再自審，審過才能發；<br />剪影片，要先出分鏡、做故事板，自己檢查完才交；<br />任何花錢、發布、寄信的事，一定要等我按確認。</p>
              <p>慢慢地，我的 AI 員工開始自己接需求、自己交件。<br />省下來的時間，我拿去陪家人。</p>
            </div>
          </div>
          <div className="aep-inner">
            <p className="aep-motto">做生意，上游是注意力，再來是判斷力，最後是原創。<br />注意力要你自己去爭取；判斷和原創，我把它寫成了流程。</p>
            <ul className="aep-stats">
              <li><strong>約 50 個</strong>Replit 專案</li>
              <li><strong>US$20,000+</strong>AI 系統花費</li>
              <li><strong>1,000+</strong>《AI 創業家》學員</li>
            </ul>
          </div>
        </section>

        {/* 5 這是什麼 */}
        <section id="what" className="aep-sec">
          <div className="aep-inner">
            <h2>「{PACK.name}」是什麼？</h2>
            <p>它不是影片課，也不是一本電子書。</p>
            <p>它是一包<strong>給 AI 讀的工作流程</strong>，我們叫它「技能」。<br />每個技能是一個資料夾，裡面有一份說明文件，寫清楚：<br />什麼時候用、需要什麼資料、步驟、怎麼檢查、要交出什麼、哪些事要先問你。</p>
            <p>你把它交給你的 AI，再把裡面標【】的地方換成你自己的生意，<br />它就會照著你的規矩做事。</p>
            <ul className="aep-checks">
              <li>{SKILL_COUNT} 個技能（每個一個資料夾，部分附參考檔）</li>
              <li>20 張角色底層邏輯卡（文字卡＋圖卡）</li>
              <li>一份目錄、一份「建議先裝的 5 個」新手順序</li>
              {PACK.preview && <li><Todo>教學影片，確認要附才顯示這一行</Todo></li>}
            </ul>
          </div>
        </section>

        {/* 6 裡面有什麼 */}
        <section id="inside" className="aep-sec aep-alt">
          <div className="aep-inner">
            <h2>{SKILL_COUNT} 個技能，{groups.length + 1} 組工作，一位一位 AI 員工裝起來。</h2>
            {PACK.preview && !PACK.includeUnconfirmedSkills && <p className="aep-small"><Todo>「學術專欄改寫」「角色聖經產生器」來源確認前先不列，所以目前是 {SKILL_COUNT} 個</Todo></p>}
            <Accordion
              defaultOpen={0}
              onOpen={(i) => track(null, { name: "select_content", params: { content_type: "skill_group", item_id: String(i + 1) } })}
              items={[
                ...groups.map(g => ({
                  title: g.title,
                  body: (
                    <ul className="aep-skills">
                      {g.skills.map(s => <li key={s.name}><strong>{s.name}</strong><span>{s.what}</span></li>)}
                    </ul>
                  ),
                })),
                {
                  title: `${["①", "②", "③", "④", "⑤"][groups.length] ?? "＋"} 加碼：20 張角色底層邏輯卡`,
                  body: (
                    <>
                      <ul className="aep-roles">{ROLE_CARDS.map(r => <li key={r}>{r}</li>)}</ul>
                      <p>每張卡寫好：一句話定位、向誰報告、唯一的工作、輸入、產出、流程、鐵則、交接給誰。<br />貼給你的 AI，它就知道自己是哪一位員工。</p>
                      {PACK.preview && <p className="aep-small"><Todo>20 張圖卡縮圖牆（原尺寸逐張檢查後放上）；圖卡是否 AI 生成</Todo></p>}
                    </>
                  ),
                },
              ]}
            />
            <div className="aep-cta-block">
              <BuyButton position="section6" label={`我要這 ${SKILL_COUNT} 個技能｜US$${PACK.price}`} />
              <p className="aep-small">數位檔案｜交付方式：<Todo>付款後寄下載連結或會員頁下載</Todo></p>
            </div>
          </div>
        </section>

        {/* 7 換成你的公司 */}
        <section id="yours" className="aep-sec">
          <div className="aep-inner">
            <h2>第 2 屏那一天，換成你的生意也可以。</h2>
            <p>你不用先有一個團隊。</p>
            <ol className="aep-hire">
              <li>先裝一位：讓它開工前先查你的資料，不再亂猜。</li>
              <li>再裝一位：讓它用你的口氣寫社群文，寫完先自己審。</li>
              <li>再裝一位：讓它把你的一句想法，寫成 60 秒的口播稿。</li>
            </ol>
            <p>一位一位加，加到有一天你發現：<br />你做的事，只剩下判斷和按確認。</p>
            <p className="aep-note">會碰到發布、排程、私訊的技能，都寫好了：<strong>要先問你，你核准才做。</strong></p>
          </div>
        </section>

        {/* 8 怎麼開始用 */}
        <section id="howto" className="aep-sec aep-alt">
          <div className="aep-inner">
            <h2>裝一個、試一個，三步就能上手。</h2>
            <ol className="aep-steps">
              <li>打開你要的技能資料夾，把說明文件整份複製。</li>
              <li>
                貼給你的 AI，說：
                <CopyQuote text="請把這份存成技能。我的生意是【一句話】，請把標【】的地方改成我的版本，不確定的先問我。" />
              </li>
              <li>給它一個小任務試跑一次，順了再裝下一個。</li>
            </ol>
            <p>新手建議從「知識庫先查後寫回」開始，照附的「建議先裝的 5 個」一個一個來。</p>
            <p className="aep-small">檔案裡寫好、也實際示範過的是 Grok Bot。<Todo>其他 AI 工具是否實測</Todo></p>
          </div>
        </section>

        {/* 9 比較 */}
        <section id="compare" className="aep-sec">
          <div className="aep-inner">
            <h2>你可以自己摸，也可以直接帶走我們摸好的。</h2>
            <div className="aep-compare">
              {[
                { t: "自己從零寫", rows: ["你", "一堆零散的指令", "試錯", "要自己想"] },
                { t: "買一般 AI 課", rows: ["你", "影片和筆記", "講師示範", "看課程"] },
                { t: PACK.name, rows: ["你的 AI", `${SKILL_COUNT} 個技能＋20 張角色卡`, "公司每天在跑的流程", "會碰到發布、私訊的技能都寫好「要先問你」"], ours: true },
              ].map(col => (
                <div key={col.t} className={`aep-col ${col.ours ? "aep-col-ours" : ""}`}>
                  <h3>{col.t}</h3>
                  <dl>
                    {["誰要學", "拿到什麼", "來源", "安全規則"].map((k, i) => (
                      <div key={k}><dt>{k}</dt><dd>{col.ours && "✓ "}{col.rows[i]}</dd></div>
                    ))}
                  </dl>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 10 適合誰 */}
        <section id="fit" className="aep-sec aep-alt">
          <div className="aep-inner">
            <h2>這包是給想自己當老闆的人。</h2>
            <div className="aep-fit">
              <div>
                <h3>適合你，如果你：</h3>
                <ul className="aep-checks">
                  <li>正在做或想做一人公司、小團隊，什麼事都自己扛</li>
                  <li>已經在用 AI，但覺得它不夠「懂你的生意」</li>
                  <li>想把時間花在判斷和創作上，而不是一直重複交代</li>
                  <li>願意花一點時間，把【】換成你自己的內容</li>
                </ul>
              </div>
              <div>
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
        <section id="proof" className="aep-sec">
          <div className="aep-inner">
            <h2>我們自己用，也教了很多人用。</h2>
            <ul className="aep-stats aep-wood">
              <li><strong>1,000+</strong>《AI 創業家》累積學員</li>
              <li><strong>約 50 個</strong>自己開發的 Replit 專案</li>
              <li><strong>US$20,000+</strong>AI 系統累計花費</li>
            </ul>
            {PACK.preview && (
              <p className="aep-small"><Todo>廣告數字（佐證到位前不顯示）、學員見證（真實截圖＋本人同意）、認證履歷——目前整塊隱藏</Todo></p>
            )}
          </div>
        </section>

        {/* 12 價格 */}
        <section id="price" className="aep-sec aep-alt">
          <div className="aep-inner">
            <h2>把我每天在用的流程，用 US${PACK.price} 帶回家。</h2>
            <div className="aep-price-card">
              <p className="aep-price-name">{PACK.name}</p>
              <p className="aep-price">US${PACK.price}<span>一次付費</span></p>
              {PACK.preview && <p className="aep-small"><Todo>要不要同時標新台幣參考價</Todo></p>}
              <ul className="aep-checks">
                <li>{SKILL_COUNT} 個技能</li>
                <li>20 張角色底層邏輯卡（文字卡＋圖卡）</li>
                <li>目錄＋「建議先裝的 5 個」新手順序</li>
                {PACK.preview && <li><Todo>教學影片</Todo></li>}
                {PACK.preview && <li><Todo>贈品；沒有就整行拿掉</Todo></li>}
              </ul>
              <p className="aep-small">付款方式：<Todo>金流平台</Todo>｜交付方式：<Todo>交付方式</Todo></p>
              <BuyButton position="section12" label={`立即帶走｜US$${PACK.price} →`} />
              <p className="aep-small">付款後<Todo>多久、用什麼方式</Todo>收到檔案</p>
            </div>
          </div>
        </section>

        {/* 13 退款 */}
        <section id="refund" className="aep-sec">
          <div className="aep-inner">
            {PACK.preview
              ? <p>退款與更新政策：<Todo>退款規則、更新政策、標題與一句親筆的話</Todo></p>
              : null}
          </div>
        </section>

        {/* 14 FAQ */}
        <section id="faq" className="aep-sec aep-alt">
          <div className="aep-inner">
            <h2>常見問題</h2>
            <Accordion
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
        <section id="next" className="aep-sec">
          <div className="aep-inner aep-next">
            <h2>想要我帶著你一起建？</h2>
            <p>這一包是工具。<br />如果你想要我現場示範，帶你從零把一整個 AI 團隊建起來、串起來、驗收，<br />可以先來聽一場免費線上說明會，再看看《AI 超級主理人》實戰班適不適合你。</p>
            {PACK.preview && <p className="aep-small"><Todo>實戰班正式名稱；買過這一包的人報名有沒有折抵</Todo></p>}
            <SeminarLink variant="button" label="報名免費線上說明會 →" />
          </div>
        </section>

        {/* 16 最後 CTA */}
        <section id="final" className="aep-sec aep-final">
          <div className="aep-inner aep-two">
            <div>
              <h2>把我每天在用的方法，帶回去教你的 AI。</h2>
              {aiWrote
                ? <p>你剛剛讀完的這一頁，是我的 AI 員工寫的。<br />我只做了一件事：看過，按確認。</p>
                : <p>這一頁的每一個流程，都是我公司每天在跑的。<br />我做的事，只有看過、按確認。</p>}
              <p>你也可以。<br />你不用再當那個每天重講一遍的人。<br />讓 AI 去學，你去做只有你能做的事，<br />然後早一點回家。</p>
              <p className="aep-sign">—— 小安老師</p>
              <BuyButton position="section16" label={`一包帶走 AI 員工｜US$${PACK.price} →`} />
              <SeminarLink variant="text" label="還想多了解？報名免費線上說明會 →" />
            </div>
            <Photo label="小安老師微笑半身照" className="aep-portrait" />
          </div>
        </section>
      </main>

      <footer className="aep-footer">
        <p>
          <a href="/terms">服務條款</a>｜<a href="/privacy">隱私權政策</a>
          <Todo>授權條款、退款政策、客服聯絡方式、公司名稱／統編</Todo>
        </p>
        <p className="aep-small">本頁使用 Cookie 與分析工具（Meta Pixel、Google Analytics）改善內容，詳見隱私權政策。</p>
      </footer>

      <div className={`aep-sticky ${showSticky ? "aep-sticky-on" : ""}`} aria-hidden={!showSticky}>
        <span>{PACK.name}｜US${PACK.price}</span>
        {PACK.checkoutUrl
          ? <a className="aep-btn aep-btn-primary aep-btn-sm" href={checkoutHref()} tabIndex={showSticky ? 0 : -1}
              onClick={() => track({ name: "InitiateCheckout", params: { ...productParams, button_position: "sticky" } }, { name: "begin_checkout", params: { ...gaItem, button_position: "sticky" } })}>立即帶走</a>
          : <button type="button" className="aep-btn aep-btn-primary aep-btn-sm" disabled tabIndex={-1}>尚未開放</button>}
      </div>
    </div>
  );
}

function CopyQuote({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <span className="aep-quote">
      <q>{text}</q>
      <button type="button" onClick={() => {
        navigator.clipboard?.writeText(text).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 2000); }).catch(() => {});
      }}>{copied ? "已複製" : "一鍵複製"}</button>
    </span>
  );
}

const CSS = `
.aep{--bg:#F7F3EC;--alt:#EDE6DA;--oak:#D8C3A5;--walnut:#8B6B4A;--ink:#2E2A26;--green:#3F5A4A;--green-h:#344B3D;--todo:#FFF3C4;
  background:var(--bg);color:var(--ink);font-family:"Noto Sans TC",system-ui,sans-serif;font-size:17px;line-height:1.8;min-height:100vh;padding-bottom:80px}
.aep h1,.aep h2,.aep h3,.aep-price,.aep-motto,.aep-stats strong{font-family:"Noto Serif TC",serif;font-weight:600}
.aep h1{font-size:32px;line-height:1.35;margin:0 0 16px}
.aep h2{font-size:25px;line-height:1.4;margin:0 0 20px}
.aep h3{font-size:18px;line-height:1.5;margin:0 0 8px}
.aep p{margin:0 0 16px}
.aep a{color:var(--green)}
.aep-small{font-size:14px;line-height:1.6;color:var(--walnut)}
.aep-todo{background:var(--todo);color:#6b5200;padding:1px 6px;border-radius:4px;font-size:14px}
.aep-preview-bar{background:var(--todo);color:#6b5200;font-size:14px;text-align:center;padding:6px 16px}
.aep-nav{position:sticky;top:0;z-index:20;height:56px;display:flex;align-items:center;gap:8px;padding:0 16px;background:rgba(247,243,236,.85);backdrop-filter:blur(6px);border-bottom:1px solid rgba(139,107,74,.15)}
.aep-brand{font-family:"Noto Serif TC",serif;font-weight:600}
.aep-sec{padding:72px 16px;opacity:1}
.aep-alt{background:var(--alt)}
.aep-inner{max-width:680px;margin:0 auto}
.aep-lead{font-size:18px}
.aep-scroll{display:inline-block;margin-top:8px;color:var(--walnut);text-decoration:none;font-weight:700}
.aep-desk{position:relative;height:220px;border-radius:12px;margin:24px 0;background:radial-gradient(circle at 80% 10%,rgba(255,214,150,.55),transparent 55%),linear-gradient(180deg,#3a2f26 0%,#4a3a2c 62%,#8B6B4A 62%,#7a5c3f 100%);overflow:hidden}
.aep-screen{position:absolute;left:12%;right:30%;top:18%;height:45%;background:#f7f3ec;border-radius:8px;padding:12px;font-size:13px;line-height:1.6;color:#2E2A26;box-shadow:0 0 40px rgba(255,214,150,.45)}
.aep-typing{display:inline-block;overflow:hidden;white-space:nowrap;vertical-align:bottom;max-width:100%;animation:aep-type 3s steps(18) infinite}
.aep-caret{display:inline-block;width:2px;height:1em;background:#2E2A26;vertical-align:middle;animation:aep-blink .8s step-end infinite}
.aep-chair{position:absolute;right:8%;bottom:0;width:20%;height:58%;border-radius:10px 10px 0 0;background:#5a4636;opacity:.8}
@keyframes aep-type{0%{width:0}70%,100%{width:100%}}
@keyframes aep-blink{50%{opacity:0}}
.aep-timeline{list-style:none;padding:0;margin:0 0 20px}
.aep-timeline li{display:flex;gap:12px;align-items:flex-start;padding:12px 0;border-bottom:1px solid rgba(139,107,74,.2)}
.aep-avatar{flex:none;width:44px;height:44px;border-radius:50%;background:var(--oak);display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700}
.aep-avatar-you{background:var(--green);color:#fff}
.aep-note{background:#fff;border-radius:12px;padding:14px 16px;box-shadow:0 4px 16px rgba(46,42,38,.08)}
.aep-cards{list-style:none;padding:0;margin:0 0 24px;display:grid;gap:12px}
.aep-cards li{background:#fff;border-radius:12px;padding:14px 16px;box-shadow:0 4px 16px rgba(46,42,38,.08);border-left:4px solid #8A97A0}
.aep-big{font-family:"Noto Serif TC",serif;font-size:22px;line-height:1.5}
.aep-two{display:grid;gap:24px}
.aep-photo{position:relative;background:linear-gradient(135deg,var(--oak),#c9b08c);border-radius:12px;min-height:260px;display:flex;align-items:flex-end;padding:12px}
.aep-motto{font-size:22px;line-height:1.6;text-align:center;margin:32px 0}
.aep-stats{list-style:none;padding:0;margin:0;display:grid;gap:12px}
.aep-stats li{background:#fff;border-radius:12px;padding:14px 16px;box-shadow:0 4px 16px rgba(46,42,38,.08);font-size:15px}
.aep-stats strong{display:block;font-size:26px;color:var(--green)}
.aep-wood li{background:linear-gradient(180deg,#e6d6bd,var(--oak))}
.aep-checks,.aep-circles{list-style:none;padding:0;margin:0 0 16px}
.aep-checks li,.aep-circles li{position:relative;padding-left:28px;margin-bottom:8px}
.aep-checks li::before{content:"✓";position:absolute;left:0;color:var(--green);font-weight:700}
.aep-circles li::before{content:"○";position:absolute;left:0;color:#9a948c}
.aep-acc{display:grid;gap:10px}
.aep-acc-item{background:#fff;border-radius:12px;box-shadow:0 4px 16px rgba(46,42,38,.08)}
.aep-acc-head{width:100%;min-height:48px;display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px 16px;background:none;border:0;font:inherit;font-weight:700;font-size:17px;text-align:left;color:var(--ink);cursor:pointer}
.aep-acc-head:focus-visible{outline:3px solid var(--green);outline-offset:2px;border-radius:12px}
.aep-acc-body{padding:0 16px 16px}
.aep-skills{list-style:none;padding:0;margin:0;display:grid;gap:12px}
.aep-skills li{display:flex;flex-direction:column;border-top:1px solid rgba(139,107,74,.15);padding-top:10px}
.aep-roles{list-style:none;padding:0;margin:0 0 12px;display:flex;flex-wrap:wrap;gap:8px}
.aep-roles li{background:var(--bg);border:1px solid var(--oak);border-radius:12px;padding:2px 10px;font-size:14px}
.aep-cta-block{margin-top:28px}
.aep-btn{display:flex;align-items:center;justify-content:center;width:100%;min-height:52px;padding:0 20px;border-radius:12px;font-weight:700;font-size:17px;text-decoration:none;cursor:pointer;border:2px solid var(--green);box-sizing:border-box}
.aep-btn-primary{background:var(--green);color:#fff !important}
.aep-btn-primary:hover{background:var(--green-h)}
.aep-btn-primary:disabled{opacity:.55;cursor:not-allowed}
.aep-btn-secondary{background:transparent;color:var(--green) !important}
.aep-btn-sm{width:auto;min-height:44px;font-size:16px}
.aep-buy-wrap{display:grid;gap:6px}
.aep-text-link{display:inline-block;margin-top:14px;font-weight:700}
.aep-hire,.aep-steps{padding-left:22px}
.aep-hire li,.aep-steps li{margin-bottom:10px}
.aep-quote{display:block;margin-top:8px;background:#fff;border-left:4px solid var(--oak);border-radius:8px;padding:12px 14px}
.aep-quote q{display:block;margin-bottom:8px}
.aep-quote button{min-height:44px;padding:0 14px;border-radius:12px;border:1px solid var(--green);background:transparent;color:var(--green);font:inherit;font-weight:700;cursor:pointer}
.aep-compare{display:grid;gap:12px}
.aep-col{background:#fff;border-radius:12px;padding:16px;box-shadow:0 4px 16px rgba(46,42,38,.08)}
.aep-col-ours{background:#f0e6d6;border:2px solid var(--green)}
.aep-col dl{margin:0}.aep-col dl div{padding:6px 0;border-top:1px solid rgba(139,107,74,.15)}
.aep-col dt{font-size:14px;color:var(--walnut)}.aep-col dd{margin:0}
.aep-fit{display:grid;gap:24px}
.aep-price-card{background:linear-gradient(180deg,#efe3cf,var(--oak));border-radius:12px;padding:24px 20px;box-shadow:0 4px 16px rgba(46,42,38,.08)}
.aep-price-name{font-weight:700;margin:0}
.aep-price{font-size:44px;line-height:1.2;margin:4px 0 16px !important;color:var(--ink)}
.aep-price span{font-family:"Noto Sans TC",sans-serif;font-size:15px;font-weight:400;margin-left:8px;color:var(--walnut)}
.aep-final{background:linear-gradient(180deg,#e8d7bc,var(--oak))}
.aep-sign{font-family:"Noto Serif TC",serif;text-align:right}
.aep-footer{padding:32px 16px;text-align:center;font-size:14px;color:var(--walnut);border-top:1px solid rgba(139,107,74,.2)}
.aep-sticky{position:fixed;left:0;right:0;bottom:0;z-index:30;display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:64px;padding:8px 16px calc(8px + env(safe-area-inset-bottom));background:rgba(247,243,236,.94);border-top:1px solid rgba(139,107,74,.25);font-weight:700;font-size:15px;transform:translateY(110%);transition:transform .25s ease}
.aep-sticky-on{transform:none}
.aep main .aep-sec .aep-inner{transition:opacity .5s ease,transform .5s ease}
@media (min-width:768px){
  .aep{font-size:18px}
  .aep h1{font-size:52px}.aep h2{font-size:36px}.aep h3{font-size:21px}
  .aep-sec{padding:120px 24px}
  .aep-desk{height:320px}
  .aep-two{max-width:1040px;grid-template-columns:1fr 1fr;align-items:center}
  .aep-stats{grid-template-columns:repeat(3,1fr)}
  .aep-compare{grid-template-columns:repeat(3,1fr)}
  .aep-fit{grid-template-columns:1fr 1fr}
  .aep-price{font-size:56px}
  .aep-sticky{display:none}
}
@media (prefers-reduced-motion:reduce){
  .aep *{animation:none !important;transition:none !important}
  .aep-typing{width:auto}
}
`;
