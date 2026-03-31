import { Info } from "lucide-react";
import { useState } from "react";

export function TokenBillingInfo() {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="rounded-xl bg-violet-50/60 border border-violet-100 text-[12px] text-violet-600/80 leading-relaxed">
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex items-center gap-2 px-4 py-3 w-full text-left hover:bg-violet-50/80 transition-colors rounded-xl"
      >
        <Info className="w-3.5 h-3.5 shrink-0" />
        <span className="flex-1">積分計費說明：依據 AI 處理量（輸入與輸出的文字量）即時計算</span>
        <span className="text-[11px] text-violet-400">{expanded ? "收起" : "展開"}</span>
      </button>
      {expanded && (
        <div className="px-4 pb-3 space-y-2 border-t border-violet-100/50 pt-2">
          <p className="font-medium text-violet-700">計費方式：</p>
          <ul className="space-y-1 ml-3">
            <li>• 每次使用會根據你<span className="font-medium">輸入的內容長度</span>與 <span className="font-medium">AI 回覆的長度</span>計算積分</li>
            <li>• 內容越長、回覆越詳細，消耗的積分越多</li>
            <li>• 每次使用最低消耗 <span className="font-medium text-violet-700">1 點</span>積分</li>
          </ul>
          <p className="font-medium text-violet-700 pt-1">預扣機制：</p>
          <ul className="space-y-1 ml-3">
            <li>• 使用前會先預扣 <span className="font-medium text-violet-700">5 點</span>積分</li>
            <li>• AI 完成回覆後，系統會根據實際用量結算</li>
            <li>• 多扣的積分會<span className="font-medium">自動退回</span>到你的帳戶</li>
          </ul>
          <p className="text-[11px] text-violet-400 pt-1">💡 小提示：精簡你的提問可以節省積分，但不影響 AI 回覆品質。</p>
        </div>
      )}
    </div>
  );
}
