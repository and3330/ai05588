import { useEffect, useRef, useState } from "react";
import { JumpLink, jumpTo } from "@/components/employee-pack/parts";
import { NAV_EN } from "./english-data";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

/** Page-local English academy header with section nav, language switch and keyboard-accessible mobile menu. */
export function EnglishHeader() {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState("");
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const io = new IntersectionObserver((es) => es.forEach(e => { if (e.isIntersecting) setActive(e.target.id); }), { rootMargin: "-45% 0px -50% 0px" });
    NAV_EN.forEach(l => { const el = document.getElementById(l.id); if (el) io.observe(el); });
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector<HTMLElement>("a")?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); btn.current?.focus(); } };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const go = (id: string) => { setOpen(false); btn.current?.focus({ preventScroll: true }); jumpTo(id); };

  return (
    <header className="ep-en-head">
      <div className="ep-wrap ep-en-head-in">
        <a href={`${BASE}/`} className="ep-en-brand" data-testid="link-home">
          <img src={`${BASE}/logo-nobg.png`} alt="AI大學 AI University logo" width={34} height={34} />
          <span><b>AI</b>大學<small>Employee Pack</small></span>
        </a>
        <nav aria-label="Page sections" className="ep-en-nav">
          <ul>
            {NAV_EN.map(l => (
              <li key={l.id}><JumpLink to={l.id} testId={`subnav-${l.id}`} className={active === l.id ? "is-active" : undefined}>{l.label}</JumpLink></li>
            ))}
          </ul>
        </nav>
        <div className="ep-en-tools">
          <a href={`${BASE}/ai-employee-pack`} className="ep-en-lang" data-testid="link-lang-chinese" hrefLang="zh-Hant">Chinese</a>
          <JumpLink to="compare" testId="subnav-buy" className="ep-btn ep-btn-primary ep-btn-sm ep-en-buy">See plans</JumpLink>
          <button ref={btn} type="button" className="ep-en-menu-btn" aria-expanded={open} aria-controls="ep-en-menu"
            aria-label={open ? "Close menu" : "Open menu"} data-testid="button-menu" onClick={() => setOpen(o => !o)}>
            <span className={`ep-en-burger${open ? " is-x" : ""}`} aria-hidden="true"><i /><i /><i /></span>
          </button>
        </div>
      </div>
      <div id="ep-en-menu" ref={panel} className="ep-en-menu" hidden={!open} data-testid="panel-menu">
        <ul className="ep-wrap">
          {NAV_EN.map(l => (
            <li key={l.id}><a href={`#${l.id}`} data-testid={`menu-${l.id}`} onClick={(e) => { e.preventDefault(); go(l.id); }}>{l.label}</a></li>
          ))}
          <li><a href={`${BASE}/`} data-testid="menu-home">AI大學 home</a></li>
          <li><a href={`${BASE}/ai-employee-pack`} hrefLang="zh-Hant" data-testid="menu-lang-chinese">Chinese version</a></li>
        </ul>
      </div>
    </header>
  );
}
