import { DEPARTMENTS } from "../config/academy";

export function CheckoutCoursePicker({ removed, onChoose, onCancel }: {
  removed: boolean;
  onChoose: (slug: string) => void;
  onCancel: () => void;
}) {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10" data-testid="primary-course-picker">
      <h1 className="text-2xl font-bold">重新選擇主課程</h1>
      <p className="mt-2 text-sm text-muted-foreground" role="status">
        {removed ? "主課程已移除，請重新選課後再結帳。" : "選擇要購買的主課程，下一步確認方案與金額。"}
        已填寫的聯絡資料會保留；原主課程不會自動變成加購。
      </p>
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {DEPARTMENTS.map((course) => (
          <button
            key={course.courseSlug}
            type="button"
            data-testid={`choose-primary-${course.courseSlug}`}
            onClick={() => onChoose(course.courseSlug)}
            className="rounded-2xl border border-border bg-card p-5 text-left hover:border-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
          >
            <span className="block font-bold">{course.name}</span>
            <span className="mt-1 block text-sm text-muted-foreground">{course.tagline}</span>
            <span className="mt-3 block text-sm font-bold text-primary">選擇此課程 →</span>
          </button>
        ))}
      </div>
      {!removed && <button type="button" onClick={onCancel} className="mt-6 min-h-11 rounded-lg px-3 text-primary underline focus-visible:outline" autoFocus>保留原課程，返回結帳</button>}
    </main>
  );
}
