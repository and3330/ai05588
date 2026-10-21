// Presentational landing narrative for /physical-classes.
// Curriculum content is scoped to AI 創業家 only. No dates/prices here —
// all cohort data stays backend-driven in PhysicalClasses.tsx.

const INK = "text-[hsl(240_20%_12%)]";
const MUTED = "text-[hsl(240_10%_32%)]";

const STEPS = [
  { n: "01", t: "拆解整個網站的商業模式", d: "你的網站賣什麼、賣給誰、錢從哪裡進來、哪一段最卡。先把整台機器攤開看清楚。" },
  { n: "02", t: "推出短期目標與計畫", d: "從商業模式往回推：接下來 30 到 90 天要達成什麼，每週要推進哪些事。" },
  { n: "03", t: "寫出每個職位的工作說明", d: "像真的在招人一樣，定義客服、內容、行銷、營運各自負責什麼、交出什麼、誰來審核。" },
  { n: "04", t: "把 AI 員工實際放上平台", d: "依照工作說明，把 AI 員工接進你的網站與流程，讓它們開始照計畫運作。" },
];

export function PhysicalClassesHero() {
  return <header className="relative overflow-hidden border-b border-[hsl(240_20%_12%/0.12)]">
    <div aria-hidden className="pointer-events-none absolute -right-32 -top-32 h-[28rem] w-[28rem] rounded-full bg-primary/15 blur-3xl" />
    <div className="relative mx-auto max-w-6xl px-5 pb-14 pt-10 md:pb-24 md:pt-14">
      <nav aria-label="網站" className="flex items-center justify-between gap-4">
        <a href="/" className="text-sm font-bold tracking-wide text-primary hover:underline">AI大學｜AI University</a>
        <a href="#cohorts" className="rounded-full border border-[hsl(240_20%_12%/0.3)] px-4 py-1.5 text-sm font-bold hover:bg-[hsl(240_20%_12%)] hover:text-[hsl(36_40%_96%)]">查看梯次</a>
      </nav>
      <div className="mt-12 grid gap-10 md:mt-16 md:grid-cols-[1.4fr_1fr] md:items-end">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.25em] text-primary">AI 創業家 2.0 · 實體工作坊</p>
          <h1 className={`mt-4 text-[2.5rem] font-black leading-[1.08] md:text-7xl ${INK}`}>
            網站做好了，<br />公司<span className="whitespace-nowrap text-primary">還沒上班</span>。
          </h1>
          <p className={`mt-6 max-w-xl text-base leading-relaxed md:text-lg ${MUTED}`}>
            你已經把網站蓋起來——它代表你的線上公司。這堂 6 小時的實體課，帶你把這間公司真正營運起來：
            從商業模式推出計畫，寫好職務說明，再把 AI 員工放上你的平台。
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#cohorts" className="rounded-2xl bg-primary px-6 py-3.5 font-black text-primary-foreground transition hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">選一場實體課</a>
            <a href="#method" className="rounded-2xl border-2 border-[hsl(240_20%_12%)] px-6 py-3.5 font-bold">這 6 小時做什麼</a>
          </div>
        </div>
        <figure aria-label="課程結構示意" className="rounded-3xl bg-[hsl(240_20%_12%)] p-6 text-[hsl(36_40%_96%)] md:p-7">
          <p className="font-mono text-xs uppercase tracking-[0.2em] opacity-70">Your online company</p>
          <ol className="mt-4 space-y-3 text-sm">
            {["商業模式", "30–90 天計畫", "職務說明", "AI 員工上線"].map((s, i) => <li key={s} className="flex items-center gap-3">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-white/30 font-mono text-xs">{i + 1}</span>
              <span className="font-bold">{s}</span>
              {i < 3 && <span aria-hidden className="ml-auto h-px w-10 bg-white/25" />}
            </li>)}
          </ol>
          <figcaption className="mt-5 border-t border-white/15 pt-4 text-xs leading-relaxed opacity-80">人負責方向與審核，AI 員工負責執行。</figcaption>
        </figure>
      </div>
    </div>
  </header>;
}

export function PhysicalClassesStory() {
  return <div className={INK}>
    {/* 1.0 vs 2.0 */}
    <section aria-labelledby="versions-h" className="mx-auto max-w-6xl px-5 py-16 md:py-24">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">1.0 → 2.0</p>
      <h2 id="versions-h" className="mt-3 max-w-3xl text-3xl font-black leading-tight md:text-5xl">線上課讓你把網站蓋起來。<br />實體課讓網站開始做事。</h2>
      <div className="mt-10 grid gap-4 md:grid-cols-[1fr_1.25fr]">
        <article className="rounded-3xl border border-[hsl(240_20%_12%/0.15)] p-6 md:p-8">
          <p className="font-mono text-sm font-bold">1.0 · 線上課</p>
          <h3 className="mt-2 text-xl font-black">完整系統與網站建置</h3>
          <ul className={`mt-4 space-y-2 text-sm leading-relaxed ${MUTED}`}>
            <li>錄播課程，依自己的進度遠端學習</li>
            <li>沒有老師現場帶，問題透過社群提問</li>
            <li>學完的成果：一個屬於你的網站</li>
          </ul>
        </article>
        <article className="rounded-3xl bg-primary p-6 text-primary-foreground md:p-8">
          <p className="font-mono text-sm font-bold opacity-90">2.0 · 實體課（本頁）</p>
          <h3 className="mt-2 text-2xl font-black">為你的線上公司配置 AI 員工</h3>
          <ul className="mt-4 space-y-2 text-sm leading-relaxed opacity-95">
            <li>帶著已經做好的網站來，它就是你的線上公司</li>
            <li>6 小時現場實作，老師在場一起做</li>
            <li>把 AI 員工加進平台，讓公司開始營運</li>
          </ul>
        </article>
      </div>
    </section>

    {/* Method */}
    <section id="method" aria-labelledby="method-h" className="scroll-mt-6 bg-[hsl(240_20%_12%)] text-[hsl(36_40%_96%)]">
      <div className="mx-auto max-w-6xl px-5 py-16 md:py-24">
        <p className="font-mono text-xs uppercase tracking-[0.2em] opacity-70">6 小時，一條思路</p>
        <h2 id="method-h" className="mt-3 max-w-3xl text-3xl font-black leading-tight md:text-5xl">不是先學工具，<br />是先想清楚公司要怎麼跑。</h2>
        <p className="mt-5 max-w-2xl leading-relaxed opacity-80">多數人一拿到 AI 就急著叫它做事，結果做了一堆不知道對不對的東西。這堂課的順序反過來：先看懂生意，再決定要請哪些員工。</p>
        <ol className="mt-12 grid gap-px overflow-hidden rounded-3xl bg-white/15 md:grid-cols-2">
          {STEPS.map(s => <li key={s.n} className="bg-[hsl(240_20%_12%)] p-6 md:p-8">
            <span className="font-mono text-4xl font-black text-primary md:text-5xl">{s.n}</span>
            <h3 className="mt-4 text-xl font-black">{s.t}</h3>
            <p className="mt-2 text-sm leading-relaxed opacity-80">{s.d}</p>
          </li>)}
        </ol>
      </div>
    </section>

    {/* Outcome + honesty */}
    <section aria-labelledby="goal-h" className="mx-auto grid max-w-6xl gap-10 px-5 py-16 md:grid-cols-2 md:py-24">
      <div>
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">課程目標</p>
        <h2 id="goal-h" className="mt-3 text-3xl font-black leading-tight md:text-4xl">離開教室時，你手上有接下來 30–90 天的營運計畫。</h2>
      </div>
      <div className={`space-y-4 leading-relaxed ${MUTED}`}>
        <p>你會知道接下來這段時間公司要做什麼、由哪個 AI 員工負責、你在哪些環節審核。隨著流程跑順，AI 員工能自己完成的部分會越來越多。</p>
        <p className="rounded-2xl border-l-4 border-primary bg-[hsl(36_50%_99%)] p-4 text-sm">說清楚：這不是「放著就會賺錢」的保證。AI 員工越來越自主，但方向、品質與最後決定仍需要你來把關。</p>
      </div>
    </section>

    {/* Prerequisites */}
    <section aria-labelledby="prereq-h" className="border-y border-[hsl(240_20%_12%/0.12)] bg-[hsl(36_50%_99%)]">
      <div className="mx-auto max-w-6xl px-5 py-14 md:py-20">
        <h2 id="prereq-h" className="text-2xl font-black md:text-3xl">報名前請確認</h2>
        <ul className="mt-8 grid gap-6 md:grid-cols-3">
          <li><p className="font-mono text-xs text-primary">必備</p><p className="mt-1 text-lg font-black">一個已經做好的網站</p><p className={`mt-1 text-sm ${MUTED}`}>課程以你自己的網站為材料，現場不從零建站。</p></li>
          <li><p className="font-mono text-xs text-primary">必備</p><p className="mt-1 text-lg font-black">自己的筆電</p><p className={`mt-1 text-sm ${MUTED}`}>全程實作，請帶能登入你網站後台的電腦。</p></li>
          <li><p className="font-mono text-xs text-primary">說明</p><p className="mt-1 text-lg font-black">本頁只報名實體課</p><p className={`mt-1 text-sm ${MUTED}`}>不含線上課程購買。已購線上課的學員登入後由系統確認優惠資格。</p></li>
        </ul>
        <p className={`mt-8 text-xs ${MUTED}`}>以上課程內容說明適用於「AI 創業家」實體課。「AI 影音實戰」梯次的內容請以梯次資訊與備註為準。</p>
      </div>
    </section>

    {/* CTA band */}
    <section aria-labelledby="cta-h" className="mx-auto max-w-6xl px-5 pt-16 md:pt-20">
      <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">開放梯次</p>
          <h2 id="cta-h" className="mt-2 text-3xl font-black md:text-4xl">選一場，帶著網站來。</h2>
          <p className={`mt-2 max-w-xl text-sm ${MUTED}`}>以下只列出已確認日期、地點與名額的梯次，時間皆為台北時間。原價為一般報名價；學員優惠價需登入後由系統確認同課程學員資格。</p>
        </div>
      </div>
    </section>
  </div>;
}
