---
name: Lesson navigation must be course-scoped
description: Why "next lesson" and unlock logic must filter by courseId, not global lessonNumber
---

Lessons are keyed by `(courseId, lessonNumber)` and `lessonNumber` restarts at 1 per
course — multiple courses legitimately have a "第 1 堂". So ANY logic that orders or
advances lessons by `lessonNumber` alone will cross series.

**Rule:** next/prev navigation and prerequisite-unlock must first filter to the same
`courseId`, then order by `lessonNumber`.

**Why:** student-portal `lesson-detail.tsx` computed next lesson from the global
`useGetLessons()` (no course filter) sorted by `lessonNumber`, so "下一堂課" on
lesson 1 jumped into a different course. The global `GET /api/lessons` had the same
bug in its unlock computation (prevLesson = lessonNumber-1 across all courses).

**How to apply:**
- `GET /api/lessons` (no courseSlug) returns ALL courses' lessons; if you consume it
  for one course, filter by `courseId` client-side. `GET /api/lessons?courseSlug=` is
  already course-scoped (course-detail.tsx uses this).
- `GET /api/lessons/:slug` returns `courseId/courseSlug/courseTitle` so the client can
  scope/branch; lessons with null courseId have no series — don't bucket them together.
- `LessonSummary.courseId` and `LessonDetail.course*` live in openapi.yaml → after
  editing, rerun api-spec codegen AND rebuild BOTH api-zod and api-client-react dists
  (artifacts read the built dist, not src).
