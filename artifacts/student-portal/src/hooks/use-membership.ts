import { useQuery } from "@tanstack/react-query";
import { useGetMe } from "@workspace/api-client-react";

type CourseFlag = { slug: string; enrolled: boolean };

/**
 * Whether the signed-in person is a free member (registered, no course yet).
 *
 * Mirrors the server rule in api-server/src/lib/memberAccess.ts: staff, anyone holding a
 * course, and legacy paid tiers are paid members. The server is what enforces access;
 * this only decides what the pages show, so that free members are told up front what
 * opens after buying instead of meeting an empty list or a refusal.
 */
export function useMembership() {
  const { data: user } = useGetMe();
  const courses = useQuery({
    queryKey: ["membership-courses"],
    enabled: Boolean(user),
    staleTime: 60_000,
    queryFn: async (): Promise<CourseFlag[]> => {
      const res = await fetch("/api/courses", { credentials: "include" });
      if (!res.ok) throw new Error("courses");
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    },
  });

  const staff = user?.role === "admin" || user?.role === "sub_admin";
  const legacyTier = Boolean(user?.courseTier && user.courseTier !== "none");
  const loaded = Boolean(user) && (staff || legacyTier || !courses.isLoading);
  // Fail open: a network error must never present a paying student as a free member.
  const paid = staff || legacyTier || courses.isError || Boolean(courses.data?.some(c => c.enrolled));

  return { loaded, isFree: loaded && !paid };
}
