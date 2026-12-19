import { useEffect, useRef, type RefObject } from "react";
import { PACK } from "@/config/aiEmployeePack";
import { track, trackView, viewParams } from "@/components/employee-pack/tracking";
import { Collapse, JumpLink, SectionHead, priceLabel, trackSelect } from "@/components/employee-pack/parts";
import { EnglishHeader } from "@/components/employee-pack-en/EnglishHeader";
import { WorkStandards } from "@/components/employee-pack/WorkStandards";
import { OfficialContact } from "@/components/employee-pack/OfficialContact";
import { BuyLinkEn, EarlyDeliveryEn, FlowGridEn, IntroVideoEn, PageImageEn, PlanCardsEn, PointsEn, SkillGridEn } from "@/components/employee-pack-en/EnglishParts";
import {
  ADV_FLOWS_EN, ADV_SKILLS_EN, BASIC_FLOWS_EN, BASIC_SKILLS_EN, COMPARE_ROWS_EN, FAQ_EN, FOOTER_EN, GET_ITEMS_EN,
  HERO_FEATURES_EN, SAMPLE_LEGEND_EN, SECTION_IDS_EN, START_PTS_EN,
} from "@/components/employee-pack-en/english-data";
import "@/components/employee-pack/employee-pack.css";
import "@/components/employee-pack-en/employee-pack-en.css";

function useHeadEn() {
  useEffect(() => {
    const prevTitle = document.title;
    const prevLang = document.documentElement.getAttribute("lang");
    const title = `AI Employee Pack | AI大學 · One-time from ${priceLabel("basic")}`;
    const desc = "Let AI employees draft your posts, make post images and prepare replies. A downloadable picture guide plus skill files to build your own AI team. You see every draft first and approve it.";
    document.title = title;
    document.documentElement.setAttribute("lang", "en");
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
    return () => {
      document.title = prevTitle;
      if (prevLang === null) document.documentElement.removeAttribute("lang"); else document.documentElement.setAttribute("lang", prevLang);
      added.forEach(m => m.remove());
      restore.forEach(fn => fn());
    };
  }, []);
}

function useTrackingEn(root: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    let viewed = false;
    const sendView = () => { if (!viewed) { viewed = true; trackView(); } };
    const timer = window.setTimeout(sendView, 3000);
    const depths = new Set<number>();
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const pct = max > 0 ? (window.scrollY / max) * 100 : 0;
      for (const d of [25, 50, 75, 90]) if (pct >= d && !depths.has(d)) { depths.add(d); track(null, { name: "scroll", params: { percent_scrolled: d, page_lang: "en" } }); }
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
          track(null, { name: "section_view", params: { section_id: `en-${id}` } });
          if (id === "compare") track({ name: "ViewPrice", custom: true, params: viewParams() }, null);
        }
      }
    }, { rootMargin: "-40% 0px -40% 0px" });
    SECTION_IDS_EN.forEach(id => { const el = document.getElementById(id); if (el) io.observe(el); });

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const items = root.current?.querySelectorAll<HTMLElement>("[data-reveal]") ?? [];
    let rio: IntersectionObserver | null = null;
    if (reduce) items.forEach(el => el.classList.add("is-in"));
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

export default function AiEmployeePackEn() {
  const root = useRef<HTMLDivElement>(null);
  useHeadEn();
  useTrackingEn(root);

  return (
    <div className="ep ep-en" ref={root} lang="en">
      <EnglishHeader />
      <main>
        <section id="hero" className="ep-sec ep-hero">
          <div className="ep-hero-glow" aria-hidden="true" />
          <div className="ep-wrap ep-hero-grid ep-hero-with-video">
            <div className="ep-hero-copy">
              <p className="ep-badge" data-testid="text-hero-badge">One-time · Basic {priceLabel("basic")} · Advanced {priceLabel("advanced")}</p>
              <p className="ep-product" data-testid="text-product-name">AI Employee Pack</p>
              <p className="ep-product" data-testid="text-compatible-platforms">Works with GrokBot (recommended), Claude &amp; Codex</p>
              <p className="ep-product" data-testid="text-platform-bundle">Advanced: one price, both GrokBot + Claude Code editions.</p>
              <h1>Your <em>AI team</em> for posts, images and replies.<span className="ep-h1-2">You review. You decide.</span></h1>
              <p className="ep-hero-sub" data-testid="text-hero-sub">A downloadable picture guide + skill files to build your AI team. You approve before anything is sent. Setup required, not a done-for-you service. Platform fees extra.</p>
              <div className="ep-actions">
                <JumpLink to="compare" testId="button-hero-plans" className="ep-btn ep-btn-primary">Choose my AI pack</JumpLink>
                <JumpLink to="sample" testId="button-hero-sample" className="ep-btn ep-btn-ghost">Preview one page</JumpLink>
              </div>
              <ul className="ep-features">
                {HERO_FEATURES_EN.map(([k, v]) => <li key={k}><b>{k}</b> · {v}</li>)}
              </ul>
            </div>
            <IntroVideoEn embedded />
          </div>
        </section>

        <EarlyDeliveryEn />
        <section className="ep-sec ep-video-sec" aria-label="Employee pack editions">
          <div className="ep-wrap ep-narrow">
            <SectionHead kicker="Choose your edition" title="Basic and Advanced" />
            <div className="ep-covers">
              <figure className="ep-cover ep-cover-a">
                <PageImageEn file="01_cover-basic.jpg" alt="Basic edition cover" eager testId="img-cover-basic" />
                <figcaption>Basic {priceLabel("basic")}</figcaption>
              </figure>
              <figure className="ep-cover ep-cover-b">
                <PageImageEn file="02_cover-advanced.jpg" alt="Advanced edition cover" eager testId="img-cover-advanced" />
                <figcaption>Advanced {priceLabel("advanced")}</figcaption>
              </figure>
            </div>
          </div>
        </section>

        <section id="start" className="ep-sec">
          <div className="ep-wrap ep-two ep-two-imgright">
            <div>
              <SectionHead kicker="The first page you'll see" title="Start here: two ways to read" lead="Many people get a big pack of files and don't know where to start. So page 2 of the book is a route map." />
              <PointsEn items={START_PTS_EN} testId="list-start" />
              <aside className="ep-lock ep-en-integr" data-testid="text-integration-options">
                <h3>Not tied to a single tool</h3>
                <p>The guide recommends third-party integrations, and you can also connect your own systems. What each feature can do depends on how each platform supports it.</p>
                <p>Works with GrokBot (recommended), Claude and Codex. The guide demonstrates GrokBot; employee setup, scheduling and integrations depend on your platform's features and permissions. Platform fees are separate.</p>
              </aside>
            </div>
            <PageImageEn file="04_page-start-here.jpg" alt="Preview page: Start here" testId="img-page-start" />
          </div>
        </section>

        <section id="flows" className="ep-sec ep-alt">
          <div className="ep-wrap">
            <SectionHead kicker="The 7 flows in Basic" title="Each flow starts with one picture, then goes step by step" lead="Every flow opens with a full-page overview picture. The numbers in the picture are the steps of that flow. Here are the 7 overview pictures." />
            <FlowGridEn flows={BASIC_FLOWS_EN} tone="basic" testId="grid-flows-basic" />
          </div>
        </section>

        <section id="sample" className="ep-sec">
          <div className="ep-wrap ep-two ep-two-imgleft">
            <PageImageEn file="13_sample-step-5-3-blurred.jpg" alt="Preview page: Flow 5, step 5-3 (prompt blurred)" testId="img-sample" />
            <div>
              <SectionHead kicker="Preview one page" title="One step per page, one thing per page" lead={'This is step 3 of Flow 5, "Make images". Every step in the book looks like this:'} />
              <dl className="ep-legend" data-testid="list-sample-legend">
                {SAMPLE_LEGEND_EN.map(([k, v]) => <div key={k} data-reveal><dt>{k}</dt><dd>{v}</dd></div>)}
              </dl>
              <p className="ep-lock" data-testid="text-sample-lock"><strong>The preview has nothing you can use directly.</strong> The messages for your AI, the full skill files and the full steps are only in the paid pack.</p>
            </div>
          </div>
        </section>

        <section id="skills" className="ep-sec ep-alt">
          <div className="ep-wrap">
            <SectionHead kicker="What the skills do" title="The 17 skills in Basic" lead="A skill is an employee's work instructions. Below, each batch is described by the work it gets done, rather than listing every skill name." />
            <SkillGridEn batches={BASIC_SKILLS_EN} prefix="basic" />
            <Collapse className="ep-collapse-adv" testId="toggle-advanced-skills" title="Advanced adds 27 more skills (44 in total)" onOpen={() => trackSelect("skill_list", "en-advanced")}>
              <SkillGridEn batches={ADV_SKILLS_EN} prefix="advanced" />
            </Collapse>
          </div>
        </section>

        <section id="adv" className="ep-sec">
          <div className="ep-wrap">
            <SectionHead kicker="6 more flows in Advanced" title="Make your employees stronger: customers, videos, product pages, ads" lead="Advanced has everything in Basic (Flows 0–6), plus Flows 7–12." />
            <FlowGridEn flows={ADV_FLOWS_EN} tone="adv" testId="grid-flows-advanced" />
          </div>
        </section>

        <WorkStandards lang="en" />
        <section id="compare" className="ep-sec ep-alt">
          <div className="ep-wrap">
            <SectionHead kicker="Plans" title="Basic vs Advanced" lead="Basic includes the GrokBot edition. Advanced includes both GrokBot + Claude Code editions, each with PDF + ZIP, for one price. One-time toolkit purchase; no course or done-for-you service. AI platform and third-party tool fees are separate." />
            <PlanCardsEn />
            <h3 className="ep-compare-h">Full comparison</h3>
            <div className="ep-table-wrap" data-reveal>
              <table className="ep-table" data-testid="table-compare">
                <caption className="ep-sr">Basic and Advanced compared</caption>
                <thead>
                  <tr><td /><th scope="col" className="ep-th-basic">Basic</th><th scope="col" className="ep-th-adv">Advanced</th></tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">Price</th>
                    <td><span className="ep-price" data-testid="text-price-basic">{priceLabel("basic")}</span></td>
                    <td><span className="ep-price" data-testid="text-price-advanced">{priceLabel("advanced")}</span></td>
                  </tr>
                  {COMPARE_ROWS_EN.map(([k, a, b]) => <tr key={k}><th scope="row">{k}</th><td>{a}</td><td>{b}</td></tr>)}
                  <tr className="ep-tr-buy">
                    <th scope="row"><span className="ep-sr">Buy</span></th>
                    <td><BuyLinkEn plan="basic" position="compare">Buy Basic</BuyLinkEn></td>
                    <td><BuyLinkEn plan="advanced" position="compare">Buy Advanced</BuyLinkEn></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section id="get" className="ep-sec">
          <div className="ep-wrap">
            <SectionHead kicker="After you buy" title="One download with just three things inside" />
            <ul className="ep-get">
              {GET_ITEMS_EN.map(([n, t, d], i) => (
                <li key={n} data-reveal style={{ ["--i" as string]: i }} data-testid={`card-get-${i + 1}`}>
                  <span className="ep-get-n" aria-hidden="true">{n.padStart(2, "0")}</span>
                  <h3>{t}</h3>
                  <p>{d}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="faq" className="ep-sec ep-alt">
          <div className="ep-wrap ep-narrow">
            <SectionHead kicker="FAQ" title="Questions people ask before buying" />
            <div className="ep-faq">
              {FAQ_EN.map((f, i) => (
                <Collapse key={f.q} testId={`toggle-faq-${i + 1}`} title={f.q} onOpen={() => trackSelect("faq", `en-Q${i + 1}`)}>
                  <p data-testid={`text-faq-answer-${i + 1}`}>{f.a}</p>
                </Collapse>
              ))}
            </div>
          </div>
        </section>

        <section id="final" className="ep-final">
          <div className="ep-final-glow" aria-hidden="true" />
          <div className="ep-wrap ep-final-in" data-reveal>
            <h2>Put AI employees to work for you today</h2>
            <p>Works with GrokBot (recommended), Claude &amp; Codex</p>
            <div className="ep-actions ep-actions-center">
              <BuyLinkEn plan="basic" position="final" variant="light">Buy Basic {priceLabel("basic")}</BuyLinkEn>
              <BuyLinkEn plan="advanced" position="final" variant="primary">Buy Advanced {priceLabel("advanced")}</BuyLinkEn>
            </div>
          </div>
        </section>
        <OfficialContact lang="en" />
      </main>

      <footer className="ep-footer">
        <div className="ep-wrap">{FOOTER_EN.map(l => <p key={l}>{l}</p>)}</div>
      </footer>

      <div className="ep-mbar" data-testid="bar-mobile-plans">
        <p><strong>AI Employee Pack</strong><span>Basic {priceLabel("basic")} · Advanced {priceLabel("advanced")}</span></p>
        <JumpLink to="compare" testId="button-mobile-plans" className="ep-btn ep-btn-primary ep-btn-sm">See plans</JumpLink>
      </div>
    </div>
  );
}
