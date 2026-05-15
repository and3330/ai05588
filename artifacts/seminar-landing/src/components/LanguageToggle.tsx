import { Languages } from "lucide-react";
import { useLang } from "../lib/i18n";

export function LanguageToggle({ className = "" }: { className?: string }) {
  const { lang, setLang } = useLang();
  return (
    <button
      type="button"
      onClick={() => setLang(lang === "en" ? "zh" : "en")}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border bg-background/60 text-xs font-medium hover:bg-muted transition-colors ${className}`}
      aria-label="Switch language"
    >
      <Languages className="w-3.5 h-3.5" />
      {lang === "en" ? "中文" : "English"}
    </button>
  );
}
