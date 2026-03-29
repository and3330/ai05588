import { Info } from "lucide-react";

export function OptionalServiceNotice() {
  return (
    <div className="flex items-start gap-2 px-4 py-3 rounded-xl bg-blue-50/60 border border-blue-100 text-[12px] text-blue-600/80 leading-relaxed">
      <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
      <span>本功能為加值服務，與課程內容無關，依個人需求自行選擇使用，不強制消費。</span>
    </div>
  );
}
