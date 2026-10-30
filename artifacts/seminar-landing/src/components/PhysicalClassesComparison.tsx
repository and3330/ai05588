import { ExpandableImage } from "./ExpandableImage";

export function PhysicalClassesComparison() {
  return <section id="value" className="pc-panel" aria-labelledby="value-h" data-testid="course-comparison">
    <p className="text-xs font-bold tracking-widest text-primary">兩堂課，兩種能力</p>
    <h2 id="value-h" className="mt-2 text-2xl font-black leading-tight sm:text-3xl">AI 創業家和 AI 超級主理人，差在哪裡？</h2>
    <p className="mt-3 text-base font-bold leading-relaxed text-foreground">AI 創業家教你「做出來」，超級主理人教你「交出去」。</p>
    <div className="mt-6">
      <ExpandableImage
        src="https://gork.b-cdn.net/web/ai-super-owner/course-compare-1000x800.png"
        title="AI 創業家與 AI 超級主理人課程比較"
        alt="AI 創業家與 AI 超級主理人課程比較：AI 創業家教你做出來，超級主理人教你交出去。"
        width={1000}
        height={800}
      />
    </div>
  </section>;
}
