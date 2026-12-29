/** 新建課後台（/student-new）的規則。純函式，不碰網路。 */
export const STUDENT_NEW_PATH = "/student-new";

export type NewCourse = {
  id: number; slug: string; title: string; subtitle: string | null; description: string | null; coverImageUrl: string | null;
  isActive: boolean; comingSoon: boolean; sortOrder: number; lessonCount: number; enrollmentCount: number;
};
export type NewLesson = {
  id: number; courseId: number | null; slug: string; lessonNumber: number; title: string; summary: string; duration: string;
  isPublic: boolean; releaseDate: string | null; vimeoUrl: string | null; googleSlidesUrl?: string | null; gammaUrl?: string | null;
};
export type AccessLevel = { id: number; title: string; lessonIds: number[]; isActive: boolean; archivedAt: string | null };
export type PlanLike = {
  title: string; price: number; isActive: boolean; grantsCourseCodes: string[] | null;
  courseAccessLevels?: { accessLevelId: number }[];
};
export type ProductLike = { isActive: boolean; currency: string; plans: PlanLike[] };

export type CourseState = "draft" | "soon" | "open" | "stopped";
export const STATE_LABEL: Record<CourseState, string> = { draft: "草稿", soon: "準備中", open: "已公開", stopped: "已停用" };

/** 沒公開又有學員的課不是草稿：買過的人現在看不到內容，要特別標出來。 */
export function courseState(course: Pick<NewCourse, "isActive" | "comingSoon" | "enrollmentCount">): CourseState {
  if (!course.isActive) return course.enrollmentCount > 0 ? "stopped" : "draft";
  return course.comingSoon ? "soon" : "open";
}

const LETTERS = "abcdefghjkmnpqrstuvwxyz23456789";
export function randomCode(length = 6, random: () => number = Math.random) {
  return Array.from({ length }, () => LETTERS[Math.floor(random() * LETTERS.length)]).join("");
}
function uniqueSlug(base: string, taken: Iterable<string>, random?: () => number) {
  const used = new Set(taken);
  for (;;) {
    const slug = `${base}-${randomCode(6, random)}`;
    if (!used.has(slug)) return slug;
  }
}
/** 課程代號：取課名裡的英數字，加亂碼，建立後不會再變。 */
export function newCourseSlug(title: string, taken: Iterable<string>, random?: () => number) {
  const words = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30).replace(/-+$/, "");
  return uniqueSlug(words || "course", taken, random);
}
/** 單元代號要全站不重複：學員開單元只憑代號找，不看是哪一門課。taken 要給全站的單元代號。 */
export function newLessonSlug(courseSlug: string, taken: Iterable<string>, random?: () => number) {
  return uniqueSlug(courseSlug, taken, random);
}

/** 只填數字就當成分鐘，其他寫法（例如「1 小時」）照原樣保留。 */
export function normalizeDuration(value: string) {
  const text = value.trim();
  return /^\d+$/.test(text) ? (Number(text) > 0 ? `${Number(text)} 分鐘` : "") : text;
}

export type BulkRow = { title: string; duration: string };
/** 一行一堂，行尾的數字是分鐘；沒寫分鐘的 duration 是空字串，由畫面擋下。 */
export function parseBulkLessons(text: string): BulkRow[] {
  return text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((line) => {
    const match = line.match(/^(.*\S)[\s,，]+(\d{1,4})\s*(?:分鐘|分|min)?$/i);
    return match ? { title: match[1].replace(/[\s,，]+$/, ""), duration: normalizeDuration(match[2]) } : { title: line, duration: "" };
  });
}

export const inCourse = (lessons: NewLesson[], courseId: number) =>
  lessons.filter((lesson) => lesson.courseId === courseId).sort((a, b) => a.lessonNumber - b.lessonNumber);
export const nextLessonNumber = (lessons: NewLesson[]) => lessons.reduce((max, lesson) => Math.max(max, lesson.lessonNumber), 0) + 1;
/** 學員要看完第 n-1 堂才開第 n 堂，所以編號必須是 1、2、3… 沒有缺號。 */
export const hasNumberGap = (lessons: NewLesson[]) => lessons.some((lesson, index) => lesson.lessonNumber !== index + 1);

export function moveItem<T>(items: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return items;
  const next = [...items];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

/** 還在用、但沒有包含全部單元的權限等級，以及用到它的方案名稱。 */
export function levelsMissingLessons(levels: AccessLevel[], lessons: NewLesson[], products: ProductLike[] = []) {
  const plans = products.flatMap((product) => product.plans);
  return levels.filter((level) => level.isActive && !level.archivedAt).flatMap((level) => {
    const missing = lessons.filter((lesson) => !level.lessonIds.includes(lesson.id));
    if (!missing.length) return [];
    return [{ level, missing, plans: plans.filter((plan) => plan.courseAccessLevels?.some((map) => map.accessLevelId === level.id)).map((plan) => plan.title) }];
  });
}

/** 列表用的售價：上架中方案的最低價，沒有就回 null。 */
export function coursePrice(products: ProductLike[], courseSlug: string): { amount: number; currency: string; many: boolean } | null {
  const rows = products.filter((product) => product.isActive).flatMap((product) => product.plans
    .filter((plan) => plan.isActive && (plan.grantsCourseCodes ?? []).includes(courseSlug))
    .map((plan) => ({ amount: plan.price, currency: product.currency.trim().toUpperCase() })));
  if (!rows.length) return null;
  const currency = rows.some((row) => row.currency === "TWD") ? "TWD" : rows[0].currency;
  const amounts = rows.filter((row) => row.currency === currency).map((row) => row.amount);
  return { amount: Math.min(...amounts), currency, many: new Set(amounts).size > 1 };
}

/** datetime-local 欄位用的本地時間字串。 */
export function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export type LessonForm = { title: string; summary: string; duration: string; vimeoUrl: string; isPublic: boolean; releaseDate: string };
export const lessonForm = (lesson: NewLesson | null): LessonForm => ({
  title: lesson?.title ?? "", summary: lesson?.summary ?? "", duration: lesson?.duration ?? "", vimeoUrl: lesson?.vimeoUrl ?? "",
  isPublic: lesson?.isPublic ?? false, releaseDate: toLocalInput(lesson?.releaseDate ?? null),
});
/** 逐欄說明缺什麼，畫面直接標在那一格。 */
export function lessonFormErrors(form: LessonForm): Partial<Record<keyof LessonForm, string>> {
  const errors: Partial<Record<keyof LessonForm, string>> = {};
  if (!form.title.trim()) errors.title = "請填單元名稱";
  if (!form.summary.trim()) errors.summary = "請寫一句這堂在教什麼";
  if (!normalizeDuration(form.duration)) errors.duration = "請填分鐘數";
  const url = form.vimeoUrl.trim();
  if (url && !/^https:\/\/(www\.|player\.)?vimeo\.com\/\S+/i.test(url)) errors.vimeoUrl = "請貼 https://vimeo.com/ 開頭的影片網址";
  return errors;
}
/** 只送有改的欄位，才不會蓋掉別人同時在舊後台改的東西。 */
export function lessonPatch(original: LessonForm, form: LessonForm) {
  const patch: Record<string, unknown> = {};
  if (form.title !== original.title) patch.title = form.title.trim();
  if (form.summary !== original.summary) patch.summary = form.summary.trim();
  if (form.duration !== original.duration) patch.duration = normalizeDuration(form.duration);
  if (form.vimeoUrl !== original.vimeoUrl) patch.vimeoUrl = form.vimeoUrl.trim() || null;
  if (form.isPublic !== original.isPublic) patch.isPublic = form.isPublic;
  if (form.releaseDate !== original.releaseDate) patch.releaseDate = form.releaseDate ? new Date(form.releaseDate).toISOString() : null;
  return patch;
}
