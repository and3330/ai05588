import { Link } from "wouter";
import { BookOpen, CalendarCheck, CircleHelp, MessageSquareText, Play } from "lucide-react";
import { useGetMe } from "@workspace/api-client-react";
import { courseProgress, courseToResume } from "@/lib/easy-mode";
import { BigLink, EasyCard, EasyError, EasyLoading, EasyTitle } from "@/components/easy/easy-ui";
import { CourseCover, useEasyCourses } from "./easy-courses";

const TILES = [
  { href: "/my-courses", label: "我的課程", icon: BookOpen },
  { href: "/class-dates", label: "上課日期", icon: CalendarCheck },
  { href: "/ask", label: "問老師", icon: MessageSquareText },
  { href: "/faq", label: "常見問題", icon: CircleHelp },
];

export default function EasyHome() {
  const { data: user } = useGetMe();
  const { data: courses, isLoading, isError, refetch } = useEasyCourses();
  const course = courseToResume(courses ?? []);
  const progress = course && courseProgress(course);
  const finished = !!progress && progress.total > 0 && progress.done >= progress.total;

  return (
    <div className="space-y-5">
      <div>
        <p className="text-lg text-foreground/75">{user?.name}，您好</p>
        <EasyTitle>今天來上課吧</EasyTitle>
      </div>
      {isLoading ? <EasyLoading /> : isError ? <EasyError onRetry={() => void refetch()} /> : course && progress ? (
        <EasyCard data-testid="easy-resume">
          <CourseCover course={course} />
          <div className="space-y-4 p-4">
            <div>
              <h2 className="text-xl font-black leading-snug tracking-normal">{course.title}</h2>
              <p className="text-foreground/75">{finished ? "全部上完了，想再看一次也可以" : `上完 ${progress.done} 堂，共 ${progress.total} 堂`}</p>
            </div>
            <BigLink tone="main" href={`/courses/${course.slug}`} data-testid="easy-continue">
              <Play className="h-7 w-7 shrink-0 fill-current" aria-hidden />{finished ? "再看一次" : progress.done > 0 ? "繼續上課" : "開始上課"}
            </BigLink>
          </div>
        </EasyCard>
      ) : (
        <EasyCard className="space-y-4 p-5">
          <p className="text-lg font-bold">您還沒有可以上的課程。</p>
          <BigLink tone="main" href="/my-courses">看看有哪些課程</BigLink>
        </EasyCard>
      )}
      <div className="grid grid-cols-2 gap-3.5">
        {TILES.map((tile) => (
          <Link key={tile.href} href={tile.href} data-testid={`easy-tile-${tile.href.slice(1)}`}
            className="flex min-h-[7.3rem] flex-col items-center justify-center gap-2.5 rounded-3xl border-2 border-border bg-card p-3 text-center text-lg font-black leading-tight active:translate-y-0.5">
            <span className="grid h-[3.6rem] w-[3.6rem] place-items-center rounded-2xl bg-primary/10 text-primary"><tile.icon className="h-9 w-9" aria-hidden /></span>
            {tile.label}
          </Link>
        ))}
      </div>
    </div>
  );
}
