import { useEffect, useRef } from "react";
import { ChevronDown } from "lucide-react";

/** Native disclosure keeps links accessible with keyboard and touch. */
export function CourseNav({ basePath, mobile = false, onNavigate }: {
  basePath: string;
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
    <summary className={`flex cursor-pointer list-none items-center justify-between gap-2 rounded-xl font-bold text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary [&::-webkit-details-marker]:hidden ${mobile ? "py-2 text-base" : "px-4 py-2 text-sm bg-primary/10 hover:bg-primary/15"}`}>
      AI 課程專區
      <ChevronDown aria-hidden="true" className="h-4 w-4 group-open:rotate-180" />
    </summary>
    <div className={mobile ? "mt-2 flex flex-col gap-1 border-l-2 border-primary/20 pl-3" : "absolute left-0 top-full z-10 mt-3 flex min-w-60 flex-col gap-1 rounded-2xl border border-border bg-background p-2 shadow-xl"}>
      {[
        { label: "AI創業家｜VibeCoding賺錢系統", path: "/" },
        { label: "AI 超級主理人｜打造你的第一支 AI 數位軍團", path: "/physical-classes" },
        { label: "AI商業影音實戰班", path: "/course/ai-video" },
      ].map(course => <a key={course.path} href={`${basePath}${course.path}`}
        onClick={() => { if (ref.current) ref.current.open = false; onNavigate?.(); }}
        className="rounded-lg px-3 py-3 text-sm font-medium text-foreground hover:bg-primary/10 hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
        {course.label}
      </a>)}
    </div>
  </details>;
}
