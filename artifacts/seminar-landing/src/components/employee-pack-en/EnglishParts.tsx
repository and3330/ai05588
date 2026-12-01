import type { ReactNode } from "react";
import { type PlanKey } from "@/config/aiEmployeePack";
import { checkoutHref, trackCheckout } from "@/components/employee-pack/tracking";
import { SectionHead, priceLabel } from "@/components/employee-pack/parts";
import { imgEn, ADV_UPDATE_NOTE_EN, INTRO_VIDEO_EN_URL, type BatchEn, type FlowEn, type PtEn } from "./english-data";

/** Existing checkout URL (allowlisted UTMs kept), then lang forced to en. */
export function checkoutHrefEn(plan: PlanKey): string {
  const raw = checkoutHref(plan);
  try {
    const u = new URL(raw, window.location.origin);
    u.searchParams.set("lang", "en");
    return `${u.pathname}${u.search}`;
  } catch { return raw.replace("lang=zh", "lang=en"); }
}

export function BuyLinkEn({ plan, position, children, variant = "primary" }: { plan: PlanKey; position: string; children: ReactNode; variant?: "primary" | "ghost" | "light" }) {
  return (
    <a className={`ep-btn ep-btn-${variant}`} href={checkoutHrefEn(plan)} data-plan={plan} data-testid={`buy-${plan}-${position}`}
      onClick={(e) => { e.currentTarget.href = checkoutHrefEn(plan); trackCheckout(plan, `en-${position}`); }}>{children}</a>
  );
}

const block = (e: { preventDefault: () => void }) => e.preventDefault();

export function PageImageEn({ file, alt, eager = false, className = "", testId }: { file: string; alt: string; eager?: boolean; className?: string; testId: string }) {
  return (
    <figure className={`ep-page ${className}`} onContextMenu={block}>
      <img src={imgEn(file)} alt={alt} width={820} height={1160} loading={eager ? "eager" : "lazy"} decoding="async"
        draggable={false} onContextMenu={block} onDragStart={block} data-testid={testId} />
    </figure>
  );
}

export function PointsEn({ items, testId }: { items: PtEn[]; testId: string }) {
  return (
    <ol className="ep-pts" data-testid={testId}>
      {items.map((p) => (
        <li key={p.mark} className="ep-pt" data-reveal data-testid={`${testId}-${p.mark}`}>
          <span className="ep-pt-mark" aria-hidden="true">{p.mark}</span>
          <div><strong>{p.title}</strong><span>{p.body}</span></div>
        </li>
      ))}
    </ol>
  );
}

export function FlowGridEn({ flows, tone, testId }: { flows: FlowEn[]; tone: "basic" | "adv"; testId: string }) {
  return (
    <ul className="ep-flows" data-testid={testId}>
      {flows.map((f, i) => (
        <li key={f.file} className={`ep-flow ep-flow-${tone}`} data-reveal style={{ ["--i" as string]: i % 4 }} data-testid={`card-flow-${f.file.slice(0, 2)}`}>
          <PageImageEn file={f.file} alt={f.alt} testId={`img-flow-${f.file.slice(0, 2)}`} className="ep-page-flat" />
          <div className="ep-flow-body">
            <span className="ep-pill">{f.tag}</span>
            <h3>{f.title}</h3>
            <p>{f.body}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function SkillGridEn({ batches, prefix }: { batches: BatchEn[]; prefix: string }) {
  return (
    <div className="ep-en-batches">
      {batches.map((b, i) => (
        <div key={b.title} className="ep-batch" data-reveal style={{ ["--i" as string]: i % 3 }} data-testid={`skill-batch-${prefix}-${i + 1}`}>
          <h3 className="ep-batch-title">{b.title} <span className="ep-en-count">{b.count} skills</span></h3>
          <p className="ep-batch-summary">{b.summary}</p>
        </div>
      ))}
    </div>
  );
}

const CARDS: { plan: PlanKey; tag: string; title: string; items: string[]; meta: string }[] = [
  { plan: "basic", tag: "Basic", title: "Hand off your social media first", meta: "17 skills · 7 flows · 90-page guide",
    items: ["GrokBot edition: PDF + skill files", "Social post drafts in your voice", "Post images (price shown first)", "Scheduling after you approve", "Reply drafts for comments and messages"] },
  { plan: "advanced", tag: "Advanced", title: "Beyond social: run more of the business", meta: "44 skills · 13 flows · 181-page guide",
    items: ["One price includes GrokBot + Claude Code editions", "Both include PDF + ZIP files, at no extra charge", "Everything in Basic", "Find customers: lead lists and email drafts", "Videos: outline and storyboard to final cut", "Product pages and ad strategy"] },
];

export function PlanCardsEn() {
  return (
    <ul className="ep-plans" data-testid="list-plan-cards">
      {CARDS.map(c => (
        <li key={c.plan} className={`ep-plan ep-plan-${c.plan}`} data-reveal data-testid={`card-plan-${c.plan}`}>
          <div className="ep-plan-top">
            <span className="ep-plan-tag">{c.tag}</span>
            {c.plan === "advanced" && <span className="ep-plan-upd" data-testid="badge-advanced-updates">Ongoing updates</span>}
          </div>
          <h3>{c.title}</h3>
          <p className="ep-plan-price"><span data-testid={`text-plan-price-${c.plan}`}>{priceLabel(c.plan)}</span><small>one-time</small></p>
          <p className="ep-plan-meta">{c.meta}</p>
          <ul className="ep-plan-list">{c.items.map(i => <li key={i}>{i}</li>)}</ul>
          {c.plan === "advanced" && <p className="ep-plan-note" data-testid="text-advanced-update-policy">{ADV_UPDATE_NOTE_EN}</p>}
          <BuyLinkEn plan={c.plan} position="plan-card" variant={c.plan === "advanced" ? "primary" : "ghost"}>Buy {c.tag} {priceLabel(c.plan)}</BuyLinkEn>
        </li>
      ))}
    </ul>
  );
}

export function EarlyDeliveryEn() {
  const items: [string, string][] = [
    ["Picture guide PDF", "one step per page, just follow along"],
    ["Skill files + prompts", "for your AI to read, not you"],
    ["Member \"My Downloads\"", "sign in after payment to download"],
  ];
  return (
    <section id="delivery" className="ep-delivery" aria-labelledby="delivery-h" data-testid="section-delivery">
      <div className="ep-wrap ep-delivery-in">
        <h2 id="delivery-h">What you get after payment</h2>
        <ol>{items.map(([t, d], i) => <li key={t} data-testid={`text-delivery-${i + 1}`}><b>{t}</b><span>{d}</span></li>)}</ol>
      </div>
    </section>
  );
}

export function IntroVideoEn({ embedded = false }: { embedded?: boolean } = {}) {
  const url = INTRO_VIDEO_EN_URL;
  if (!url) return null;
  if (embedded) return (
    <div id="intro-video" className="ep-hero-video" data-testid="section-intro-video">
      <video className="ep-video" src={url} controls playsInline preload="metadata" aria-label="AI employee pack intro video" data-testid="video-intro">
        Your browser does not support video playback.
      </video>
    </div>
  );
  return (
    <section id="intro-video" className="ep-sec ep-video-sec" data-testid="section-intro-video">
      <div className="ep-wrap ep-narrow">
        <SectionHead kicker="Intro video" title="See how the employee pack works" />
        <video className="ep-video" src={url} controls playsInline preload="metadata" aria-label="AI employee pack intro video" data-testid="video-intro">
          Your browser does not support video playback.
        </video>
      </div>
    </section>
  );
}
