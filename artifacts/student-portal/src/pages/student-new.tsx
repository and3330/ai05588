import React from "react";
import { useLocation, useSearch } from "wouter";
import { useGetMe } from "@workspace/api-client-react";
import { CourseEditor } from "@/components/student-new/course-editor";
import { CourseList } from "@/components/student-new/course-list";
import { ErrorBox, errorText } from "@/components/student-new/shared";
import { apiJson } from "@/lib/cohorts";
import { STUDENT_NEW_PATH, type NewCourse, type ProductLike } from "@/lib/student-new";

/** 新建課後台（試用）：課程和單元在同一頁管理。沿用舊後台的 API 和資料，不動方案與價格。 */
export default function StudentNew() {
  const { data: me } = useGetMe();
  // App.tsx 已依 ADMIN_NAV 擋下非管理員；這裡再確認一次，角色還沒讀到之前也不發任何請求。
  if (me?.role !== "admin") return null;
  return <StudentNewPage />;
}

function StudentNewPage() {
  const slug = new URLSearchParams(useSearch()).get("course");
  const [, setLocation] = useLocation();
  const [courses, setCourses] = React.useState<NewCourse[] | null>(null);
  const [products, setProducts] = React.useState<ProductLike[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setError(null);
    try {
      // 方案只用來顯示售價和提醒，讀不到不影響建課。
      const [rows, plans] = await Promise.all([
        apiJson<NewCourse[]>("/api/admin/courses", { cache: "no-store" }),
        apiJson<ProductLike[]>("/api/admin/products", { cache: "no-store" }).catch(() => null),
      ]);
      setCourses(rows); setProducts(plans);
    } catch (e) { setError(errorText(e)); }
  }, []);
  React.useEffect(() => { void load(); }, [load]);

  if (error) return <ErrorBox message={error} onRetry={() => void load()} />;
  if (!courses) return <div className="space-y-3" aria-label="讀取中">{[0, 1, 2].map((key) => <div key={key} className="h-24 animate-pulse rounded-2xl bg-muted" />)}</div>;
  if (!slug) return <CourseList courses={courses} products={products} onCreated={async (created) => { await load(); setLocation(`${STUDENT_NEW_PATH}?course=${encodeURIComponent(created)}`); }} />;
  const course = courses.find((row) => row.slug === slug);
  if (!course) return <ErrorBox message="找不到這門課，可能已經被刪除。請從左邊選單回到新建課後台。" />;
  return <CourseEditor key={course.id} course={course} products={products} onCourse={(next) => setCourses((rows) => rows!.map((row) => (row.id === next.id ? next : row)))} />;
}
