import { ArrowRight, Bot, RefreshCw, ShoppingCart, TrendingUp, Users } from "lucide-react";

const stages = [
  { title: "流量", detail: "吸引客戶", icon: Users },
  { title: "成交", detail: "完成購買", icon: ShoppingCart },
  { title: "回購", detail: "持續消費", icon: RefreshCw },
  { title: "放大", detail: "擴大規模", icon: TrendingUp },
  { title: "自動運作", detail: "系統代勞", icon: Bot },
];

export function BusinessCycle() {
  return (
    <div data-testid="business-cycle" className="mt-4 rounded-2xl border border-primary/10 bg-sky-50/70 px-2 py-5 shadow-sm sm:mt-5 sm:px-5 sm:py-6 dark:bg-primary/5">
      <h2 className="mb-5 text-center text-base font-bold text-foreground sm:mb-6 sm:text-xl">
        完整 <span className="text-primary">AI 創業商業閉環</span>
      </h2>
      <ol className="grid grid-cols-5">
        {stages.map(({ title, detail, icon: Icon }, index) => (
          <li key={title} className="relative flex min-w-0 flex-col items-center text-center">
            <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-accent text-white shadow-md shadow-primary/15 sm:h-12 sm:w-12">
              <Icon aria-hidden="true" className="h-5 w-5 sm:h-6 sm:w-6" strokeWidth={1.7} />
            </div>
            {index < stages.length - 1 && (
              <ArrowRight aria-hidden="true" className="absolute right-0 top-3 h-3 w-3 translate-x-1/2 text-primary/45 sm:top-4 sm:h-4 sm:w-4" />
            )}
            <h3 className="whitespace-nowrap text-xs font-bold leading-5 text-foreground sm:text-sm">{title}</h3>
            <p className="whitespace-nowrap text-[10px] leading-4 text-muted-foreground sm:text-xs">{detail}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}