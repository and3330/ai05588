import { LogIn, Ticket } from "lucide-react";
import { tracking } from "../lib/tracking";
import { openSeminarRegistration } from "../lib/seminar";

export function StickyCtaBar() {
  return (
    <div className="fixed inset-x-0 bottom-0 z-50 lg:hidden border-t border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 shadow-[0_-4px_24px_rgba(0,0,0,0.1)]">
      <div className="container mx-auto px-3 py-3 sm:px-4">
        <div className="mx-auto grid max-w-3xl grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => openSeminarRegistration("sticky_bar")}
            className="group inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-primary to-accent px-4 py-3.5 text-sm font-bold text-white shadow-lg shadow-primary/30 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-primary/40 sm:text-base"
          >
            <Ticket className="h-5 w-5" />
            報名說明會
          </button>
          <a
            href="/student-portal/login"
            onClick={() => {
              tracking.ctaClick("登入學員系統", "sticky_bar");
            }}
            className="group inline-flex items-center justify-center gap-2 rounded-xl border-2 border-blue-500/50 bg-card px-4 py-3.5 text-sm font-bold text-foreground transition-all duration-300 hover:-translate-y-0.5 hover:bg-blue-500/10 sm:text-base"
          >
            <LogIn className="h-5 w-5" />
            登入學員系統
          </a>
        </div>
      </div>
    </div>
  );
}
