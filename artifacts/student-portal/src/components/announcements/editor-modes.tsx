import { Type, PenLine, Code2 } from "lucide-react";

export type EditorMode = "text" | "rich" | "html";

const MODES: { value: EditorMode; label: string; Icon: typeof Type }[] = [
  { value: "text", label: "純文字（舊版）", Icon: Type },
  { value: "rich", label: "富文本", Icon: PenLine },
  { value: "html", label: "HTML 原始碼", Icon: Code2 },
];

export function AnnouncementEditorModes({ mode, onChange }: { mode: EditorMode; onChange: (m: EditorMode) => void }) {
  return (
    <div role="tablist" className="inline-flex p-0.5 rounded-lg bg-muted text-xs">
      {MODES.map(({ value, label, Icon }) => (
        <button
          key={value}
          type="button"
          role="tab"
          aria-selected={mode === value}
          onClick={() => onChange(value)}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium transition-colors ${mode === value ? "bg-background text-primary shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
        >
          <Icon className="w-3.5 h-3.5" />
          {label}
        </button>
      ))}
    </div>
  );
}
