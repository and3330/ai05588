import { useEffect, useRef } from "react";
import { ChevronDown } from "lucide-react";

type NavItem = { label: string; href: string };

/** The course menu: the four courses, shown as the highlighted first entry of the bar. */
export function CourseNav({ basePath, mobile = false, onNavigate }: {
  basePath: string;
  mobile?: boolean;
  onNavigate?: () => void;
}) {
  return <NavDropdown label="AI 課程專區" highlight mobile={mobile} onNavigate={onNavigate} items={[
    { label: "AI大學幼幼班｜全齡學AI的入門必修課", href: `${basePath}/course/ai-starter` },
    { label: "AI創業家｜打造你的第一個賺錢系統", href: `${basePath}/course/vibecoding` },
    { label: "AI超級主理人｜讓AI員工持續為你創造收入", href: `${basePath}/physical-classes` },
    { label: "AI商業影音課｜讓AI做出會成交的商業影片", href: `${basePath}/course/ai-video` },
  ]} />;
}

/** AI 藏寶庫: the reading and service pages, gathered under one entry so the bar stays short. */
export function GuideNav({ basePath, mobile = false, onNavigate }: {
  basePath: string;
  mobile?: boolean;
  onNavigate?: () => void;
}) {
  return <NavDropdown label="AI 藏寶庫" mobile={mobile} onNavigate={onNavigate} items={[
    { label: "教學文章", href: "/articles" },
    { label: "AI 產業升級", href: `${basePath}/ai-upgrade` },
    { label: "AI 員工配置", href: `${basePath}/ai-team` },
    { label: "開發服務", href: `${basePath}/services` },
  ]} />;
}

/** Native disclosure keeps links accessible with keyboard and touch. */
function NavDropdown({ label, items, highlight = false, mobile = false, onNavigate }: {
  label: string;
  items: NavItem[];
  highlight?: boolean;
  mobile?: boolean;
  onNavigate?: () => void;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const outside = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) ref.current.open = false;
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);
  return <details ref={ref} className="group relative" onKeyDown={event => {
    if (event.key === "Escape" && ref.current?.open) {
      event.preventDefault();
      event.stopPropagation();
      ref.current.open = false;
      ref.current.querySelector("summary")?.focus();
    }
  }}>
    <summary className={`flex cursor-pointer list-none items-center justify-between gap-2 rounded-xl ${highlight ? "font-bold text-primary" : mobile ? "font-medium text-foreground" : "font-medium text-muted-foreground hover:text-foreground"} focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary [&::-webkit-details-marker]:hidden ${mobile ? "py-2 text-base" : highlight ? "px-4 py-2 text-sm bg-primary/10 hover:bg-primary/15" : "py-2 text-sm"}`}>
      {label}
      <ChevronDown aria-hidden="true" className="h-4 w-4 group-open:rotate-180" />
    </summary>
    <div className={mobile ? "mt-2 flex flex-col gap-1 border-l-2 border-primary/20 pl-3" : "absolute left-0 top-full z-10 mt-3 flex min-w-60 flex-col gap-1 rounded-2xl border border-border bg-background p-2 shadow-xl"}>
      {items.map(course => <a key={course.href} href={course.href}
        onClick={() => { if (ref.current) ref.current.open = false; onNavigate?.(); }}
        className="rounded-lg px-3 py-3 text-sm font-medium text-foreground hover:bg-primary/10 hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
        {course.label}
      </a>)}
    </div>
  </details>;
}
