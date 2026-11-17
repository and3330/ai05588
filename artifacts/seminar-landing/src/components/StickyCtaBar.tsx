import { ArrowRight } from "lucide-react";
import { openSeminarRegistration } from "../lib/seminar";
import { StaffWebinarCountdown } from "./StaffWebinarCountdown";

export function StickyCtaBar() {
  return (
    <>
      <div aria-hidden="true" className="h-[calc(5.5rem+env(safe-area-inset-bottom))] lg:hidden" />
      <nav aria-label="AI 創業家說明會報名入口" data-testid="entrepreneur-floating-nav" className="fixed inset-x-0 bottom-0 z-50 lg:hidden border-t border-white/20 bg-violet-700 text-white shadow-[0_-4px_24px_rgba(109,40,217,0.25)]">
        <div className="mx-auto grid max-w-xl grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] items-center gap-2 px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          <StaffWebinarCountdown compact />
          <button
            type="button"
            aria-haspopup="dialog"
            data-testid="entrepreneur-floating-register"
            onClick={() => openSeminarRegistration("sticky_bar")}
            className="flex min-h-11 items-center justify-center gap-1 rounded-xl bg-white px-2 py-3 text-sm font-bold text-violet-700 hover:bg-violet-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            報名說明會
            <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
          </button>
        </div>
      </nav>
    </>
  );
}
