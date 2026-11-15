import { Link } from "wouter";
import { Lock } from "lucide-react";

/**
 * Tells a free member that a feature opens after buying a course, and where to look at
 * the courses. `compact` is the one-line form used inside a page (e.g. in place of a
 * comment box); the default is the full-page form.
 */
export function MembersOnlyNotice({ title, note, compact = false }: { title: string; note: string; compact?: boolean }) {
  if (compact) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/15 bg-primary/5 p-4" data-testid="members-only-notice">
        <p className="flex min-w-0 items-start gap-2 text-sm text-muted-foreground">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <span><span className="font-bold text-foreground">{title}</span>　{note}</span>
        </p>
        <Link href="/my-courses?tab=all" className="shrink-0 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground hover:bg-primary/90">看課程方案</Link>
      </div>
    );
  }
  return (
    <section className="mx-auto max-w-xl rounded-3xl border border-primary/15 bg-primary/5 p-8 text-center sm:p-10" data-testid="members-only-notice">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Lock className="h-7 w-7" aria-hidden="true" /></span>
      <h1 className="mt-5 text-2xl font-display font-bold text-foreground sm:text-3xl">{title}</h1>
      <p className="mt-3 leading-relaxed text-muted-foreground">{note}</p>
      <Link href="/my-courses?tab=all" className="mt-6 inline-flex rounded-xl bg-primary px-6 py-3 text-sm font-bold text-primary-foreground hover:bg-primary/90">看課程方案</Link>
    </section>
  );
}
