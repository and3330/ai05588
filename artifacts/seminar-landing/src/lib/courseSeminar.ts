import { useEffect, useState } from "react";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type CourseSeminar = { webinarId: string; title: string };

/** What the thanks page calls each course, and where "back to the course" goes. */
export const SEMINAR_COURSES: Record<string, { name: string; href: string }> = {
  "ai-starter": { name: "AI 大學幼幼班", href: "/course/ai-starter" },
};

export const courseFunnel = (slug: string) => `course:${slug}` as const;
export const seminarRegistrationUrl = (webinarId: string) => `https://icta-webinar.com/embed/register/${webinarId}`;

/**
 * Whether this course's sales page takes seminar sign-ups instead of selling directly.
 * `null` means "sell directly", which is also what a failed or slow lookup falls back to,
 * so the buy buttons are never lost to a network problem.
 */
export function useCourseSeminar(slug: string): { loading: boolean; seminar: CourseSeminar | null } {
  const [state, setState] = useState<{ loading: boolean; seminar: CourseSeminar | null }>({ loading: true, seminar: null });
  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => { controller.abort(); setState({ loading: false, seminar: null }); }, 8000);
    fetch(`/api/course-seminars/${encodeURIComponent(slug)}`, { signal: controller.signal, cache: "no-store" })
      .then(response => (response.ok ? response.json() : null))
      .then(data => {
        const ok = data?.mode === "seminar" && typeof data.webinarId === "string" && UUID.test(data.webinarId);
        setState({ loading: false, seminar: ok ? { webinarId: data.webinarId, title: typeof data.title === "string" && data.title ? data.title : "免費說明會" } : null });
      })
      .catch(() => { if (!controller.signal.aborted) setState({ loading: false, seminar: null }); })
      .finally(() => clearTimeout(timeout));
    return () => { clearTimeout(timeout); controller.abort(); };
  }, [slug]);
  return state;
}
