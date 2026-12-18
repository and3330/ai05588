import { Link } from "wouter";
import { BookOpen, Megaphone, MessageCircle, PlayCircle, Ticket, Wand2, type LucideIcon } from "lucide-react";

type Step = { title: string; note: string; icon: LucideIcon; href: string; external?: boolean };

/** What someone with a free account can do today, before buying any course. */
const STEPS: Step[] = [
  { title: "報名免費說明會", note: "75 分鐘線上說明會，看懂 AI 能替你做什麼", icon: Ticket, href: "/seminar", external: true },
  { title: "試看課程單元", note: "到課程總覽找標示免費試看的單元", icon: PlayCircle, href: "/my-courses?tab=all" },
  { title: "讀公告與知識文章", note: "每週更新的 AI 實戰心得", icon: Megaphone, href: "/announcements" },
  { title: "逛社群討論區", note: "看學員怎麼把 AI 用在生意上", icon: MessageCircle, href: "/forum" },
  { title: "看學員作品", note: "真實上線的網站成果", icon: BookOpen, href: "/showcase" },
  { title: "用 AI 生圖、生影片", note: "儲值積分就能用，不必先買課", icon: Wand2, href: "/ai-tools" },
];

/**
 * Shown to members who have not bought a course yet, so a free account opens on things
 * to do instead of an empty course list. Buying any course removes it.
 */
export function FreeMemberGuide({ name }: { name?: string | null }) {
  const cls = "flex items-start gap-3 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/40";
  return (
    <section className="mx-4 my-3 rounded-3xl border border-primary/15 bg-primary/5 p-4 sm:p-6 md:mx-0" aria-label="免費會員可以做的事" data-testid="free-member-guide">
      <h2 className="text-lg font-black sm:text-xl">{name ? `${name}，歡迎加入 AI 大學` : "歡迎加入 AI 大學"}</h2>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">你現在是免費會員。下面這些現在就能用；買任一門課之後，會再開放完整課程、教材下載與討論區發文。</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {STEPS.map(step => {
          const body = (
            <>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><step.icon className="h-5 w-5" /></span>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-foreground">{step.title}</span>
                <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{step.note}</span>
              </span>
            </>
          );
          // The seminar page lives on the public site, outside this app's base path.
          return step.external
            ? <a key={step.title} href={step.href} className={cls}>{body}</a>
            : <Link key={step.title} href={step.href} className={cls}>{body}</Link>;
        })}
      </div>
    </section>
  );
}
