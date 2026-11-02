import { twd } from "../lib/cohorts";

export type CourseChoice = "entrepreneur" | "staff" | "bundle";
type Props = {
  value: CourseChoice | "";
  onChange: (c: CourseChoice) => void;
  entrepreneur: { title: string; priceTwd: number } | null;
  staff: { newPrice: number; alumniPrice: number; alumni: boolean } | null;
  bundle: { priceTwd: number; standaloneTotalTwd?: number; savingsTwd?: number } | null;
};

// Three side-by-side course choices. Native radios keep keyboard (arrow keys) behavior.
export default function CourseChoiceSelector({ value, onChange, entrepreneur, staff, bundle }: Props) {
  const opts: { id: CourseChoice; tag?: string; title: string; disabled: boolean; price: React.ReactNode; points: string[] }[] = [
    {
      id: "entrepreneur", title: entrepreneur?.title || "AI創業家", disabled: !entrepreneur,
      price: entrepreneur ? <p className="text-2xl font-black">{twd(entrepreneur.priceTwd)}</p> : <p className="text-sm">尚未開放</p>,
      points: ["含每月直播課", "其他原有贈品不變", "前往 AI創業家專屬結帳頁"],
    },
    {
      id: "staff", title: "AI超級主理人", disabled: !staff,
      price: staff ? <div>
        <p className={`text-2xl font-black ${staff.alumni ? "text-lg line-through opacity-60" : ""}`}>{twd(staff.newPrice)}</p>
        {staff.alumni && <p className="text-xl font-black text-primary">已購課學員 {twd(staff.alumniPrice)}</p>}
      </div> : <p className="text-sm">尚未開放</p>,
      points: ["實體與線上同步直播分別定價", "主理人錄播一年 + 一堂課（實體或直播擇一）", "贈每月直播一年"],
    },
    {
      id: "bundle", tag: "推薦", title: "AI創業家 + AI超級主理人", disabled: !bundle,
      price: bundle ? <div>
        <p className="text-2xl font-black">{twd(bundle.priceTwd)}</p>
        {bundle.standaloneTotalTwd ? <p className="text-xs text-[hsl(240_10%_35%)]">分開購買 <s>{twd(bundle.standaloneTotalTwd)}</s></p> : null}
        {bundle.savingsTwd ? <p className="mt-1 inline-block rounded-md bg-primary px-2 py-0.5 text-xs font-bold text-primary-foreground">省 {twd(bundle.savingsTwd)}</p> : null}
      </div> : <p className="text-sm">合購目前未開放</p>,
      points: ["兩門課錄播一年", "一堂課（實體或直播擇一）", "贈每月直播課一年，不自動續約"],
    },
  ];
  return <fieldset>
    <legend className="mb-3 font-mono text-xs uppercase tracking-[0.2em] text-primary">01 選擇課程</legend>
    <div className="grid gap-3 lg:grid-cols-3">
      {opts.map(o => {
        const on = value === o.id;
        return <label key={o.id} data-testid={`course-choice-${o.id}`}
          className={`relative flex cursor-pointer flex-col rounded-2xl border p-5 transition focus-within:ring-2 focus-within:ring-primary/60 ${o.disabled ? "cursor-not-allowed opacity-50" : ""} ${on ? "border-primary bg-primary/5 ring-2 ring-primary/30" : o.id === "bundle" ? "border-primary/60 bg-[hsl(36_50%_99%)]" : "border-[hsl(240_20%_12%/0.12)] bg-[hsl(36_50%_99%)] hover:border-primary/50"}`}>
          <input type="radio" name="course-choice" className="sr-only" checked={on} disabled={o.disabled} onChange={() => onChange(o.id)} />
          <span className="flex items-start justify-between gap-2">
            <span className="text-lg font-black leading-tight">{o.title}</span>
            {o.tag && <span className="shrink-0 rounded-full bg-[hsl(240_20%_12%)] px-2.5 py-0.5 text-xs font-bold text-[hsl(36_40%_96%)]">{o.tag}</span>}
          </span>
          <span className="mt-3 block">{o.price}</span>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-[hsl(240_10%_30%)]">{o.points.map(p => <li key={p}>{p}</li>)}</ul>
          <span aria-hidden="true" className={`mt-4 block rounded-lg py-2 text-center text-sm font-bold ${on ? "bg-primary text-primary-foreground" : "border border-[hsl(240_20%_12%/0.2)]"}`}>{on ? "已選擇" : "選擇此方案"}</span>
        </label>;
      })}
    </div>
  </fieldset>;
}
