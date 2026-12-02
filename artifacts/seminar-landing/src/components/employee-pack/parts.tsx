import { useState, type ReactNode } from "react";
import { PLANS, type PlanKey } from "@/config/aiEmployeePack";
import { checkoutHref, trackCheckout, track } from "./tracking";
import { img, type Flow, type Pt, type SkillBatch } from "./data";

/** 平滑捲到錨點（減少動態時直接跳）。 */
export function jumpTo(id: string) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.getElementById(id)?.scrollIntoView({ behavior: reduce ? "instant" : "smooth", block: "start" });
  history.replaceState(null, "", `#${id}`);
}

export function JumpLink({ to, children, className, testId }: { to: string; children: ReactNode; className?: string; testId: string }) {
  return (
    <a href={`#${to}`} className={className} data-testid={testId} onClick={(e) => { e.preventDefault(); jumpTo(to); }}>{children}</a>
  );
}

/** 購買按鈕：連到 config 的結帳網址並帶 UTM。 */
export function BuyLink({ plan, position, children, variant = "primary" }: { plan: PlanKey; position: string; children: ReactNode; variant?: "primary" | "ghost" | "light" }) {
  return (
    <a
      className={`ep-btn ep-btn-${variant}`}
      href={checkoutHref(plan)}
      data-plan={plan}
      data-testid={`buy-${plan}-${position}`}
      onClick={(e) => { e.currentTarget.href = checkoutHref(plan); trackCheckout(plan, position); }}
    >{children}</a>
  );
}

const block = (e: { preventDefault: () => void }) => e.preventDefault();

/** 試讀頁圖：不裁切、不可拖曳、不可右鍵。 */
export function PageImage({ file, alt, eager = false, className = "", testId }: { file: string; alt: string; eager?: boolean; className?: string; testId: string }) {
  return (
    <figure className={`ep-page ${className}`} onContextMenu={block}>
      <img
        src={img(file)}
        alt={alt}
        width={820}
        height={1160}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        draggable={false}
        onContextMenu={block}
        onDragStart={block}
        data-testid={testId}
      />
    </figure>
  );
}

export function SectionHead({ kicker, title, lead, center = false }: { kicker: string; title: ReactNode; lead?: ReactNode; center?: boolean }) {
  return (
    <header className={`ep-head${center ? " ep-head-center" : ""}`} data-reveal>
      <p className="ep-kicker">{kicker}</p>
      <h2>{title}</h2>
      {lead && <p className="ep-lead">{lead}</p>}
    </header>
  );
}

export function Points({ items, testId }: { items: Pt[]; testId: string }) {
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

export function FlowGrid({ flows, tone, testId }: { flows: Flow[]; tone: "basic" | "adv"; testId: string }) {
  return (
    <ul className="ep-flows" data-testid={testId}>
      {flows.map((f, i) => (
        <li key={f.file} className={`ep-flow ep-flow-${tone}`} data-reveal style={{ ["--i" as string]: i % 4 }} data-testid={`card-flow-${f.file.slice(0, 2)}`}>
          <PageImage file={f.file} alt={f.alt} testId={`img-flow-${f.file.slice(0, 2)}`} className="ep-page-flat" />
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

export function SkillGrid({ batches }: { batches: SkillBatch[] }) {
  return (
    <>
      {batches.map((b) => (
        <div key={b.title} className="ep-batch" data-testid={`skill-batch-${b.title}`}>
          <h3 className="ep-batch-title">{b.title} SKILL（{b.count}）</h3>
          <p className="ep-batch-summary">{b.summary}</p>
        </div>
      ))}
    </>
  );
}

/** 摺疊項：原生 button＋aria-expanded，預設收起。 */
export function Collapse({ title, children, testId, className = "", onOpen }: { title: ReactNode; children: ReactNode; testId: string; className?: string; onOpen?: () => void }) {
  const [open, setOpen] = useState(false);
  const id = `${testId}-panel`;
  return (
    <div className={`ep-collapse ${open ? "is-open" : ""} ${className}`}>
      <h3 className="ep-collapse-h">
        <button type="button" aria-expanded={open} aria-controls={id} data-testid={testId}
          onClick={() => { setOpen(!open); if (!open) onOpen?.(); }}>
          <span>{title}</span>
          <span className="ep-chev" aria-hidden="true" />
        </button>
      </h3>
      <div id={id} className="ep-collapse-body" hidden={!open}>{children}</div>
    </div>
  );
}

export function priceLabel(plan: PlanKey) { return `US$${PLANS[plan].price}`; }

export function trackSelect(type: string, id: string) {
  track(null, { name: "select_content", params: { content_type: type, item_id: id } });
}
