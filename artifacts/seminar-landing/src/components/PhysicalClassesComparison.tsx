import { Bot, Monitor } from "lucide-react";
import { PHYSICAL_CLASSES_SALES_CONFIG as CFG } from "../lib/physicalClassesSalesConfig";

const courses = [
  {
    title: "AI 創業家",
    stage: "做出來 · 把想法變成作品",
    subtitle: "打造你的第一個網站與商業系統",
    icon: Monitor,
    highlighted: false,
    rows: [
      ["適合誰", "有想法、想開始，想用 AI 把網站與系統做出來的人。"],
      ["學什麼", "透過 VibeCoding，學習網站與完整系統建置。"],
      ["怎麼學", "以線上錄播課程為主，依自己的進度學習，透過社群提問。"],
      ["實作方向", "把想法做成能展示產品、提供服務的網站。"],
    ],
  },
  {
    title: "AI 超級主理人",
    stage: "交出去 · 讓 AI 接手工作",
    subtitle: "把工作交給一支有分工的 AI 團隊",
    icon: Bot,
    highlighted: true,
    rows: [
      ["適合誰", "想讓 AI 分擔生活或工作任務，把時間留給重要事情的人。"],
      ["學什麼", `用 ${CFG.toolName} 設定 AI 員工、商業工作說明書與工作流。`],
      ["怎麼學", "一日 6 小時實作，可選線上直播或實體到場，小安老師親自陪跑。"],
      ["實作方向", "建立自己的 AI 員工工作流，規劃 30–90 天目標與每週計畫。"],
    ],
  },
];

export function PhysicalClassesComparison() {
  return <section id="value" className="pc-panel" aria-labelledby="value-h" data-testid="course-comparison">
    <p className="text-xs font-bold tracking-widest text-primary">兩堂課，兩種能力</p>
    <h2 id="value-h" className="mt-2 text-2xl font-black leading-tight sm:text-3xl">AI 創業家和 AI 超級主理人，差在哪裡？</h2>
    <p className="mt-3 text-base font-bold leading-relaxed text-foreground">AI 創業家教你「做出來」，超級主理人教你「交出去」。</p>
    <div className="mt-6 grid gap-4 sm:grid-cols-2">
      {courses.map(course => <article key={course.title} className={`min-w-0 overflow-hidden rounded-2xl border-2 bg-card ${course.highlighted ? "border-primary/40" : "border-border"}`}>
        <div className={`border-b border-border p-5 ${course.highlighted ? "bg-primary/10" : "bg-blue-50"}`}>
          <div className="flex items-center gap-2 text-xs font-bold text-primary">
            <course.icon aria-hidden className="h-5 w-5 shrink-0" />{course.stage}
          </div>
          <h3 className="mt-3 text-xl font-black">{course.title}</h3>
          <p className="mt-2 text-sm leading-relaxed text-[hsl(240_10%_32%)]">{course.subtitle}</p>
        </div>
        <dl className="divide-y divide-border px-5">
          {course.rows.map(([label, text]) => <div key={label} className="py-4 sm:min-h-[116px]">
            <dt className="text-xs font-bold text-primary">{label}</dt>
            <dd className="mt-2 text-sm leading-relaxed text-[hsl(240_10%_32%)]">{text}</dd>
          </div>)}
        </dl>
      </article>)}
    </div>
  </section>;
}
