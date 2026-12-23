import React from "react";
import { AnimatePresence } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import { useGetMe } from "@workspace/api-client-react";
import { courseProgress } from "@/lib/easy-mode";
import { cn } from "@/lib/utils";
import { BigButton, BigLink, EasyCard, EasyError, EasyLoading, EasyTitle } from "@/components/easy/easy-ui";
import { COVER_COLOR, UpsellModal, type CourseCard } from "../my-courses";

/** Same list as 我的課程. Read again on every visit, so a purchase or a finished lesson shows at once. */
export function useEasyCourses() {
  const { data: user } = useGetMe();
  return useQuery({
    queryKey: ["easy-courses", user?.id],
    enabled: !!user,
    refetchOnMount: "always",
    refetchOnWindowFocus: "always",
    queryFn: async (): Promise<CourseCard[]> => {
      const response = await fetch("/api/courses", { credentials: "include", cache: "no-store" });
      const data = await response.json().catch(() => null);
      if (!response.ok || !Array.isArray(data)) throw new Error("courses");
      return data;
    },
  });
}

export function CourseCover({ course }: { course: CourseCard }) {
  if (course.coverImageUrl) return <img src={course.coverImageUrl} alt="" className="block h-auto w-full" />;
  return <div aria-hidden className={cn("h-32 bg-gradient-to-br", COVER_COLOR[course.slug] || "from-blue-500 via-cyan-500 to-teal-500")} />;
}

export default function EasyCourses() {
  const { data, isLoading, isError, refetch } = useEasyCourses();
  const [buying, setBuying] = React.useState<CourseCard | null>(null);
  const courses = data ?? [];
  const held = courses.filter((course) => course.enrolled);
  const others = courses.filter((course) => !course.enrolled);
  const hasAnyEnrollment = courses.some((course) => course.upsellEligible === true || (course.upsellEligible === undefined && course.enrolled));

  if (isLoading) return <EasyLoading />;
  if (isError) return <EasyError onRetry={() => void refetch()} />;
  return (
    <div className="space-y-5">
      <EasyTitle>我的課程</EasyTitle>
      {held.length === 0 && <p className="text-lg font-bold">您還沒有購買課程。</p>}
      {held.map((course) => {
        const { done, total } = courseProgress(course);
        return (
          <EasyCard key={course.id} data-testid={`easy-course-${course.slug}`}>
            <CourseCover course={course} />
            <div className="space-y-4 p-4">
              <h2 className="text-xl font-black leading-snug tracking-normal">{course.title}</h2>
              {total === 0 ? <p className="text-foreground/75">{course.comingSoonMessage || "課程準備中，開課後就能在這裡上課。"}</p> : (
                <>
                  <div>
                    <div aria-hidden className="mb-1.5 h-4 overflow-hidden rounded-lg bg-primary/15"><div className="h-full rounded-lg bg-primary" style={{ width: `${(done / total) * 100}%` }} /></div>
                    <p className="text-foreground/75">上完 {done} 堂，共 {total} 堂</p>
                  </div>
                  <BigLink tone="main" href={`/courses/${course.slug}`}>{done >= total ? "再看一次" : done > 0 ? "繼續上課" : "開始上課"}</BigLink>
                </>
              )}
            </div>
          </EasyCard>
        );
      })}
      {others.length > 0 && <h2 className="pt-3 text-xl font-black tracking-normal">其他課程</h2>}
      {others.map((course) => (
        <EasyCard key={course.id} data-testid={`easy-course-${course.slug}`}>
          <CourseCover course={course} />
          <div className="space-y-4 p-4">
            <div>
              <h3 className="text-xl font-black leading-snug tracking-normal">{course.title}</h3>
              <p className="text-foreground/75">{course.comingSoon ? "準備中" : "還沒購買"}</p>
            </div>
            <BigButton onClick={() => setBuying(course)}>看課程介紹</BigButton>
          </div>
        </EasyCard>
      ))}
      <AnimatePresence>
        {buying && (
          <UpsellModal course={buying} hasAnyEnrollment={hasAnyEnrollment} onCoursesRefresh={() => { void refetch(); }} onClose={() => setBuying(null)} />
        )}
      </AnimatePresence>
    </div>
  );
}
