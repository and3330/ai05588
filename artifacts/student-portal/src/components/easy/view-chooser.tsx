import { useEasyText } from "@/hooks/use-easy-text";
import { usePortalView } from "@/hooks/use-portal-view";
import { cn } from "@/lib/utils";

/** Asked once per student and device; the answer can be changed later under 我的. */
export function ViewChooser() {
  const { update } = usePortalView();
  useEasyText("large");
  const option = "w-full rounded-3xl border-[3px] bg-white p-4 text-left focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-amber-500";
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-8 text-foreground" data-testid="view-chooser">
      <div className="w-full max-w-lg space-y-4">
        <div>
          <h1 className="text-[1.4rem] font-black leading-snug tracking-normal">您想用哪一種畫面？</h1>
          <p className="mt-2 leading-relaxed">課程和進度都一樣，之後可以在「我的」換。</p>
        </div>
        <button type="button" onClick={() => update({ mode: "easy" })} className={cn(option, "border-primary")} data-testid="choose-easy">
          <span className="block text-[1.4rem] font-black leading-tight text-primary">大字簡易版</span>
          <span className="mt-2 block leading-relaxed">字大、按鈕大，只留上課要用的。</span>
        </button>
        <button type="button" onClick={() => update({ mode: "full" })} className={cn(option, "border-border")} data-testid="choose-full">
          <span className="block text-lg font-black leading-tight">進階版</span>
          <span className="mt-2 block leading-relaxed">全部功能都有：AI 工具、積分、資源下載和推廣。</span>
        </button>
      </div>
    </div>
  );
}
