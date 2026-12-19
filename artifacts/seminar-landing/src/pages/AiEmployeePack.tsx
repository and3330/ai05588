import { useEffect, useRef, useState, type RefObject } from "react";
import { PACK } from "@/config/aiEmployeePack";
import { Navbar } from "@/components/Navbar";
import { WorkStandards } from "@/components/employee-pack/WorkStandards";
import { track, trackCheckout, trackView, viewParams } from "@/components/employee-pack/tracking";
import { CheckoutModal } from "@/components/employee-pack/CheckoutModal";
import type { PlanKey } from "@/config/aiEmployeePack";
import { BuyLink, Collapse, FlowGrid, JumpLink, PageImage, Points, SectionHead, SkillGrid, priceLabel, trackSelect } from "@/components/employee-pack/parts";
import {
  ADV_FLOWS, ADV_SKILLS, BASIC_FLOWS, BASIC_SKILLS, COMPARE_ROWS, FAQ, FOOTER_LINES, GET_ITEMS,
  HERO_FEATURES, NAV_LINKS, SAMPLE_LEGEND, SECTION_IDS, START_PTS,
} from "@/components/employee-pack/data";
import { EarlyDelivery, IntroVideo, PlanCards } from "@/components/employee-pack/ConversionSections";
import { PlatformCapabilities } from "@/components/employee-pack/PlatformCapabilities";
import { OfficialContact } from "@/components/employee-pack/OfficialContact";
import { PhysicalClassesMarketingVideos } from "@/components/PhysicalClassesMarketingVideos";
import { useSimplified } from "@/lib/useSimplified";
import { prefersSimplifiedChinese } from "@/lib/employeePackLanguage";
import "@/components/employee-pack/employee-pack.css";

// 「AI Agent 員工包」（Grok Bot 員工包）免費試讀銷售頁。文案見 components/employee-pack/data.ts。
// 結帳網址見 src/config/aiEmployeePack.ts；視覺沿用 AI大學 紫藍漸層。

function useHead() {
  useEffect(() => {
    const prevTitle = document.title;
    const prevLang = document.documentElement.getAttribute("lang");
    const title = "一人公司｜AI 經營員工包｜AI 大學";
    const desc = "一個人，也能指揮一整支 AI 事業軍團。從社群經營、數據分析到廣告與客服協作，用可下載的圖文教學與技能檔建立你的 AI 團隊；重要動作仍由你核准。";
    document.title = title;
    document.documentElement.setAttribute("lang", "zh-Hant");
    const added: HTMLElement[] = [];
    const restore: (() => void)[] = [];
    const setMeta = (attr: "name" | "property", key: string, content: string) => {
      const ex = document.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
      if (ex) { const prev = ex.content; ex.content = content; restore.push(() => { ex.content = prev; }); }
      else { const m = document.createElement("meta"); m.setAttribute(attr, key); m.content = content; document.head.appendChild(m); added.push(m); }
    };
    setMeta("name", "description", desc);
    setMeta("property", "og:title", title);
    setMeta("property", "og:description", desc);
    if (PACK.preview) setMeta("name", "robots", "noindex");

    const ld = document.createElement("script");
    ld.type = "application/ld+json";
    ld.text = JSON.stringify({
      "@context": "https://schema.org", "@type": "FAQPage",
      mainEntity: FAQ.filter(f => f.ld).map(f => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    });
    document.head.appendChild(ld);

    return () => {
      document.title = prevTitle;
      if (prevLang === null) document.documentElement.removeAttribute("lang"); else document.documentElement.setAttribute("lang", prevLang);
      added.forEach(m => m.remove());
      restore.forEach(fn => fn());
      ld.remove();
    };
  }, []);
}

function useTracking(root: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    let viewed = false;
    const sendView = () => { if (!viewed) { viewed = true; trackView(); } };
    const timer = window.setTimeout(sendView, 3000);
    const depths = new Set<number>();
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const pct = max > 0 ? (window.scrollY / max) * 100 : 0;
      for (const d of [25, 50, 75, 90]) if (pct >= d && !depths.has(d)) { depths.add(d); track(null, { name: "scroll", params: { percent_scrolled: d } }); }
      const hero = document.getElementById("hero");
      if (hero && window.scrollY > hero.offsetHeight) sendView();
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
          if (id === "compare") track({ name: "ViewPrice", custom: true, params: viewParams() }, null);
        }
      }
    }, { rootMargin: "-40% 0px -40% 0px" });
    SECTION_IDS.forEach(id => { const el = document.getElementById(id); if (el) io.observe(el); });

    // 進場淡入：減少動態時直接顯示。
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const items = root.current?.querySelectorAll<HTMLElement>("[data-reveal]") ?? [];
    let rio: IntersectionObserver | null = null;
    if (reduce || typeof IntersectionObserver === "undefined") items.forEach(el => el.classList.add("is-in"));
    else {
      rio = new IntersectionObserver((es) => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("is-in"); rio?.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
      items.forEach(el => rio?.observe(el));
    }

    let hashTimer = 0;
    if (window.location.hash) {
      const id = decodeURIComponent(window.location.hash.slice(1));
      hashTimer = window.setTimeout(() => document.getElementById(id)?.scrollIntoView(), 60);
    }
    return () => {
      window.clearTimeout(timer); window.clearTimeout(hashTimer);
      window.removeEventListener("scroll", onScroll);
      io.disconnect(); rio?.disconnect();
    };
  }, [root]);
}

function SubNav() {
  const [active, setActive] = useState("");
  useEffect(() => {
    const io = new IntersectionObserver((es) => es.forEach(e => { if (e.isIntersecting) setActive(e.target.id); }), { rootMargin: "-45% 0px -50% 0px" });
    NAV_LINKS.forEach(l => { const el = document.getElementById(l.id); if (el) io.observe(el); });
    return () => io.disconnect();
  }, []);
  return (
    <nav className="ep-subnav" aria-label="本頁導覽">
      <div className="ep-wrap ep-subnav-in">
        <span className="ep-subnav-brand"><span className="ep-chip">AI大學</span>AI 經營員工包</span>
        <ul>
          {NAV_LINKS.map(l => (
            <li key={l.id}>
              <JumpLink to={l.id} testId={`subnav-${l.id}`} className={active === l.id ? "is-active" : undefined}>{l.label}</JumpLink>
            </li>
          ))}
        </ul>
        <JumpLink to="compare" testId="subnav-buy" className="ep-btn ep-btn-primary ep-btn-sm ep-subnav-buy">購買</JumpLink>
      </div>
    </nav>
  );
}

export default function AiEmployeePack() {
  const root = useRef<HTMLDivElement>(null);
  useHead();
  const [simplified] = useState(() => typeof navigator !== "undefined"
    && prefersSimplifiedChinese(navigator.languages?.length ? navigator.languages : [navigator.language]));
  useSimplified(simplified, true);
  useTracking(root);
  const [checkoutPlan, setCheckoutPlan] = useState<PlanKey | null>(null);
  const openCheckout = (plan: PlanKey) => { trackCheckout(plan, "mobile_bar"); setCheckoutPlan(plan); };

  return (
    <div className="ep" ref={root}>
      <Navbar />
      <SubNav />
      <main>
        <div className="ep-top-banner" data-testid="employee-pack-top-banner">
          <img
            src={`${import.meta.env.BASE_URL}images/employee-pack-banner-zh.webp`}
            alt="一人指揮 AI 員工團隊：小安老師介紹 GrokBot 員工包初階版、進階版與 Claude Code 用法"
            width={1024}
            height={576}
            fetchPriority="high"
          />
        </div>
        {/* 3.1 主視覺 */}
        <section id="hero" className="ep-sec ep-hero">
          <div className="ep-hero-glow" aria-hidden="true" />
          <div className="ep-wrap ep-hero-grid ep-hero-with-video">
            <div className="ep-hero-copy">
              <p className="ep-badge" data-testid="text-hero-badge">一次買斷・初階 {priceLabel("basic")}・進階 {priceLabel("advanced")}</p>
              <p className="ep-product" data-testid="text-product-name">一人公司｜AI 經營員工包</p>
              <p className="ep-product" data-testid="text-compatible-platforms">GrokBot（推薦）／Claude／Codex 皆可使用</p>
              <p className="ep-product" data-testid="text-platform-bundle">進階版同價雙版本：GrokBot＋Claude Code，兩版都給你。</p>
              <h1>一個人，也能指揮<br />一整支 <em>AI 事業軍團</em>。<span className="ep-h1-2">讓 AI 員工，幫你經營每一份事業。</span></h1>
              <p className="ep-hero-sub" data-testid="text-hero-sub">不只讓自己學會 AI，也讓你的 AI 學會工作。用可下載的圖文教學＋技能檔，從現成流程開始實作，建立自己的 AI 工作團隊。</p>
              <div className="ep-actions">
                <JumpLink to="compare" testId="button-hero-plans" className="ep-btn ep-btn-primary">選擇我的 AI 員工包</JumpLink>
                <JumpLink to="sample" testId="button-hero-sample" className="ep-btn ep-btn-ghost">先試讀一頁</JumpLink>
              </div>
              <ul className="ep-features">
                {HERO_FEATURES.map(([k, v]) => <li key={k}><b>{k}</b>・{v}</li>)}
              </ul>
            </div>
            <IntroVideo embedded />
          </div>
        </section>

        <PlatformCapabilities />
        {/* 示範影片：與 AI 主理人頁同一組五支短影片 */}
        <div className="ep-sec ep-alt">
          <div className="ep-wrap">
            <PhysicalClassesMarketingVideos copy={{
              kicker: "示範影片",
              title: "AI 員工自己企劃、做出來的短影片",
              note: "以下五支是 AI 員工用 Grok Bot 自主企劃腳本、製作完成的示範；實際成果會依你的平台與設定而不同。",
              className: "min-w-0",
              idPrefix: "employee-pack-demo-videos",
            }} />
          </div>
        </div>
        <EarlyDelivery />
        <section className="ep-sec ep-video-sec" aria-labelledby="pack-covers-title">
          <div className="ep-wrap ep-narrow">
            <SectionHead kicker="員工包方案" title="初階版與進階版" />
            <h2 id="pack-covers-title" className="sr-only">員工包封面與價格</h2>
            <div className="ep-covers">
              <figure className="ep-cover ep-cover-a">
                <PageImage file="01_cover-basic.jpg" alt="初階版封面" eager testId="img-cover-basic" />
                <figcaption>初階版 {priceLabel("basic")}</figcaption>
              </figure>
              <figure className="ep-cover ep-cover-b">
                <PageImage file="02_cover-advanced.jpg" alt="進階版封面" eager testId="img-cover-advanced" />
                <figcaption>進階版 {priceLabel("advanced")}</figcaption>
              </figure>
            </div>
          </div>
        </section>

        {/* 3.3 從這裡開始 */}
        <section id="start" className="ep-sec">
          <div className="ep-wrap ep-two ep-two-imgright">
            <div>
              <SectionHead kicker="拿到後第一頁" title="從這裡開始：兩種讀法" lead="很多人拿到一大包檔案不知道先看哪個。所以書的第 2 頁就是路線圖。" />
              <Points items={START_PTS} testId="list-start" />
              <aside className="ep-lock" data-testid="text-integration-options">
                <h3 className="font-bold">不綁定單一工具</h3>
                <p>教材內提供推薦的第三方串接工具，也可依需求串接自己的系統，實際功能依各平台支援方式設定。</p>
                <p className="mt-2">GrokBot（推薦）、Claude、Codex 皆可使用。教材以 GrokBot 示範；「建員工」「排程」與第三方串接等操作需依使用平台的功能與授權調整，平台費用另計。</p>
              </aside>
            </div>
            <PageImage file="04_page-start-here.jpg" alt="試讀頁：從這裡開始" testId="img-page-start" />
          </div>
        </section>

        {/* 3.4 流程總覽 */}
        <section id="flows" className="ep-sec ep-alt">
          <div className="ep-wrap">
            <SectionHead kicker="初階版 7 個流程" title="每個流程先看一張圖，再一步一步做" lead="每個流程的第一頁都是一張 A4 總覽圖，圖上的數字就是這個流程的步驟。下面是 7 張總覽圖。" />
            <FlowGrid flows={BASIC_FLOWS} tone="basic" testId="grid-flows-basic" />
          </div>
        </section>

        {/* 3.5 試讀一頁 */}
        <section id="sample" className="ep-sec">
          <div className="ep-wrap ep-two ep-two-imgleft">
            <PageImage file="13_sample-step-5-3-blurred.jpg" alt="試讀頁：流程 5 步驟 5-3（提示詞已模糊）" testId="img-sample" />
            <div>
              <SectionHead kicker="試讀一頁" title="一步一頁，每頁只講一件事" lead="這是流程 5「生圖」的第 3 步。書裡每個步驟都長這樣：" />
              <dl className="ep-legend" data-testid="list-sample-legend">
                {SAMPLE_LEGEND.map(([k, v]) => (
                  <div key={k} data-reveal><dt>{k}</dt><dd>{v}</dd></div>
                ))}
              </dl>
              <p className="ep-lock" data-testid="text-sample-lock"><strong>試讀頁不放可以直接用的內容。</strong>要貼給 AI 的句子、技能檔全文和完整步驟，都只在購買版裡。</p>
            </div>
          </div>
        </section>

        {/* 3.6 技能清單 */}
        <section id="skills" className="ep-sec ep-alt">
          <div className="ep-wrap">
            <SectionHead kicker="技能功能總覽" title="初階版的 17 個技能" lead="技能就是員工的「工作說明書」。以下依批次介紹能幫你完成的工作，不逐一列出技能名稱。" />
            <SkillGrid batches={BASIC_SKILLS} />
            <Collapse className="ep-collapse-adv" testId="toggle-advanced-skills" title="進階版再多 27 個技能（共 44 個）" onOpen={() => trackSelect("skill_list", "advanced")}>
              <SkillGrid batches={ADV_SKILLS} />
            </Collapse>
          </div>
        </section>

        {/* 3.7 進階版多的流程 */}
        <section id="adv" className="ep-sec">
          <div className="ep-wrap">
            <SectionHead kicker="進階版多 6 個流程" title="讓員工更強大：開發客戶、影片、電商、廣告" lead="進階版包含初階版全部內容（流程 0–6），再加流程 7–12。" />
            <FlowGrid flows={ADV_FLOWS} tone="adv" testId="grid-flows-advanced" />
          </div>
        </section>

        {/* 3.8 方案比較 */}
        <WorkStandards />
        <section id="compare" className="ep-sec ep-alt">
          <div className="ep-wrap">
            <SectionHead kicker="方案" title="初階版 vs 進階版" lead="初階提供 GrokBot 版；進階一個價格包含 GrokBot＋Claude Code 兩種平台版本，各附 PDF＋ZIP。一次買斷工具包，不含課程或代操。AI 平台與第三方工具費用另計。" />
            <aside className="ep-lock mb-6" aria-labelledby="pack-course-guide-h" data-testid="text-pack-course-guide">
              <h3 id="pack-course-guide-h" className="font-bold">員工包，還是課程？看你現在需要什麼</h3>
              <p className="mt-2"><strong>想拿現成流程開始實作：</strong>已有 AI 工具基礎、願意照步驟自行設定，選員工包，把工作規則與技能交給 AI。</p>
              <p className="mt-2"><strong>想學會打造與調整系統：</strong>希望循序理解原理、設計自己的 AI 工作流程，可依學習目標選擇適合的課程。</p>
              <p className="mt-2">兩者可以搭配使用，不是互相取代。員工包不包含課程、客製導入或代操服務；課程實際內容依各方案說明。</p>
            </aside>
            <PlanCards />
            <h3 className="ep-compare-h">詳細比較</h3>
            <div className="ep-table-wrap" data-reveal>
              <table className="ep-table" data-testid="table-compare">
                <caption className="ep-sr">初階版與進階版比較</caption>
                <thead>
                  <tr><td /><th scope="col" className="ep-th-basic">初階版</th><th scope="col" className="ep-th-adv">進階版</th></tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">價格</th>
                    <td><span className="ep-price" data-testid="text-price-basic">{priceLabel("basic")}</span></td>
                    <td><span className="ep-price" data-testid="text-price-advanced">{priceLabel("advanced")}</span></td>
                  </tr>
                  {COMPARE_ROWS.map(([k, a, b]) => (
                    <tr key={k}><th scope="row">{k}</th><td>{a}</td><td>{b}</td></tr>
                  ))}
                  <tr className="ep-tr-buy">
                    <th scope="row"><span className="ep-sr">購買</span></th>
                    <td><BuyLink plan="basic" position="compare">買初階版</BuyLink></td>
                    <td><BuyLink plan="advanced" position="compare">買進階版</BuyLink></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* 3.9 你會拿到什麼 */}
        <section id="get" className="ep-sec">
          <div className="ep-wrap">
            <SectionHead kicker="購買後" title="你會拿到一個壓縮檔，裡面只有三樣" />
            <ul className="ep-get">
              {GET_ITEMS.map(([n, t, d], i) => (
                <li key={n} data-reveal style={{ ["--i" as string]: i }} data-testid={`card-get-${i + 1}`}>
                  <span className="ep-get-n" aria-hidden="true">{n}</span>
                  <h3>{t}</h3>
                  <p>{d}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* 3.10 FAQ */}
        <section id="faq" className="ep-sec ep-alt">
          <div className="ep-wrap ep-narrow">
            <SectionHead kicker="常見問題" title="買之前常被問的事" />
            <div className="ep-faq">
              {FAQ.map((f, i) => (
                <Collapse key={f.q} testId={`toggle-faq-${i + 1}`} title={f.q} onOpen={() => trackSelect("faq", `Q${i + 1}`)}>
                  <p data-testid={`text-faq-answer-${i + 1}`}>{f.a}</p>
                </Collapse>
              ))}
            </div>
          </div>
        </section>

        {/* 3.11 結尾購買區 */}
        <section id="final" className="ep-final">
          <div className="ep-final-glow" aria-hidden="true" />
          <div className="ep-wrap ep-final-in" data-reveal>
            <h2>讓你慣用的 AI，成為你的工作團隊</h2>
            <p>GrokBot（推薦）／Claude／Codex 皆可使用</p>
            <div className="ep-actions ep-actions-center">
              <BuyLink plan="basic" position="final" variant="light">買初階版 {priceLabel("basic")}</BuyLink>
              <BuyLink plan="advanced" position="final" variant="primary">買進階版 {priceLabel("advanced")}</BuyLink>
            </div>
          </div>
        </section>
        <OfficialContact />
      </main>

      {/* 3.12 頁尾 */}
      <footer className="ep-footer">
        <div className="ep-wrap">{FOOTER_LINES.map(l => <p key={l}>{l}</p>)}</div>
      </footer>

      {/* 手機底部固定列 */}
      <div className="ep-mbar" data-testid="bar-mobile-plans">
        <button type="button" className="ep-btn ep-btn-ghost ep-btn-sm" data-testid="button-mobile-buy-basic" onClick={() => openCheckout("basic")}>買初階 {priceLabel("basic")}</button>
        <button type="button" className="ep-btn ep-btn-primary ep-btn-sm" data-testid="button-mobile-buy-advanced" onClick={() => openCheckout("advanced")}>買進階版 {priceLabel("advanced")}</button>
      </div>
      <CheckoutModal plan={checkoutPlan} onClose={() => setCheckoutPlan(null)} />
    </div>
  );
}
