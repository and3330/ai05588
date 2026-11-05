import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useState } from "react";
import { ChevronDown, Maximize2 } from "lucide-react";
import { twd } from "../lib/cohorts";
import { STAFF_VALUE_IMAGE, STAFF_VALUE_ITEMS, STAFF_VALUE_TOTAL_TWD } from "../config/staffValueSummary";

/** Display-only value/gifts summary. Reference values never affect checkout price. */
export default function StaffValueSummary() {
  const img = STAFF_VALUE_IMAGE;
  const [open, setOpen] = useState(false);
  return <section aria-labelledby="value-h" data-testid="section-value-summary"
    className="overflow-hidden rounded-3xl border border-[hsl(258_40%_80%)] bg-[linear-gradient(160deg,hsl(220_80%_97%),hsl(258_60%_97%))]">
    <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between md:p-6">
      <div>
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">課程內容與贈品（參考價值）</p>
        <h2 id="value-h" className="mt-1 text-lg font-black leading-snug md:text-xl">報名 AI 超級主理人，一次帶走這些內容</h2>
        <p className="mt-1 text-xs text-[hsl(240_10%_30%)]">一日實戰課・合約報價範本・Skill/SOP 範本包・四週社群問答，合計參考價值 {twd(STAFF_VALUE_TOTAL_TWD)}（非售價）</p>
      </div>
      <button type="button" aria-expanded={open} aria-controls="value-body" onClick={() => setOpen(o => !o)} data-testid="button-toggle-value-summary"
        className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-primary bg-[hsl(36_50%_99%)] px-4 py-2.5 text-sm font-bold text-primary hover:bg-primary/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
        {open ? "收合內容" : "查看完整內容"}<ChevronDown aria-hidden className={`h-4 w-4 motion-safe:transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
    </div>
    <div id="value-body" hidden={!open}>
    <div className="grid gap-0 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] md:items-start">
    <div className="md:p-6 md:pr-0">
    <Dialog>
      <DialogTrigger asChild>
        <button type="button" data-testid="button-enlarge-value-image" aria-label="放大檢視總價值盤點圖"
          className="group relative block w-full overflow-hidden md:rounded-2xl border-y md:border border-[hsl(258_40%_85%)] bg-[hsl(220_60%_95%)] focus-visible:outline focus-visible:outline-[3px] focus-visible:-outline-offset-[3px] focus-visible:outline-primary">
          <img src={img.src} alt={img.alt} width={img.width} height={img.height} loading="lazy" decoding="async" className="block h-auto w-full" data-testid="img-value-summary" />
          <span aria-hidden className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-[hsl(240_20%_12%/0.82)] px-3 py-1.5 text-xs font-bold text-[hsl(36_40%_96%)] transition-transform motion-safe:group-hover:-translate-y-0.5">
            <Maximize2 className="h-3.5 w-3.5" />點擊放大
          </span>
        </button>
      </DialogTrigger>
      <DialogContent className="max-h-[92dvh] w-[96vw] max-w-5xl overflow-auto bg-[hsl(36_50%_99%)] p-3 sm:p-4">
        <DialogTitle className="pr-8 text-base font-black">AI 超級主理人總價值總盤點</DialogTitle>
        <DialogDescription className="text-xs text-[hsl(240_10%_30%)]">此圖為實體課程推廣宣傳與參考價值，實際應付金額以右側訂單所選方案為準。</DialogDescription>
        <img src={img.src} alt={img.alt} width={img.width} height={img.height} className="mt-2 block h-auto w-full rounded-xl" />
      </DialogContent>
    </Dialog>
    </div>
    <div className="p-5 md:p-6">
      <ul className="divide-y divide-[hsl(258_30%_85%)]" data-testid="list-value-items">
        {STAFF_VALUE_ITEMS.map((it, i) => <li key={it.title} className="flex items-start justify-between gap-4 py-3" data-testid={`row-value-${i}`}>
          <span><b className="block text-[15px] leading-snug">{it.title}</b><span className="text-xs text-[hsl(240_10%_32%)]">{it.note}</span></span>
          <span className="shrink-0 font-mono text-sm font-bold text-[hsl(258_60%_40%)]">參考 {twd(it.valueTwd)}</span>
        </li>)}
      </ul>
      <p className="mt-2 flex items-baseline justify-between gap-4 rounded-2xl bg-[hsl(240_20%_12%)] px-4 py-3 text-[hsl(36_40%_96%)]" data-testid="text-value-total">
        <span className="text-sm font-bold">合計參考價值</span><span className="font-mono text-xl font-black">{twd(STAFF_VALUE_TOTAL_TWD)}</span>
      </p>
      <p className="mt-3 text-xs leading-relaxed text-[hsl(240_10%_30%)]" data-testid="text-value-disclaimer">
        以上為參考價值，不是本頁售價。圖中的報名價、退費保障與限額折價券屬實體課程推廣說明，適用資格與條件依官方公告及購課合約，並非每位報名者皆適用。實際應付金額以你所選方案於右側訂單顯示、並經伺服器確認的金額為準。
      </p>
    </div>
    </div>
    </div>
  </section>;
}
