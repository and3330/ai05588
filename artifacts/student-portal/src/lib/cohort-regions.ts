import { type Cohort, type CohortFormValues, cohortToForm } from "./cohorts";

/** Where a class is held, read from the city at the start of its address. Live classes have their own group. */
export const REGIONS = [
  { id: "north", label: "北部", cities: ["台北", "臺北", "新北", "基隆", "桃園", "新竹", "宜蘭"] },
  { id: "central", label: "中部", cities: ["苗栗", "台中", "臺中", "彰化", "南投", "雲林"] },
  { id: "south", label: "南部", cities: ["嘉義", "台南", "臺南", "高雄", "屏東"] },
] as const;
export type RegionId = (typeof REGIONS)[number]["id"] | "live" | "other";
export const REGION_LABEL: Record<RegionId, string> = { north: "北部", central: "中部", south: "南部", live: "線上直播", other: "其他地區" };
export const REGION_ORDER: RegionId[] = ["north", "central", "south", "other", "live"];

export function regionOf(cohort: { location: string; deliveryMode?: "physical" | "live" | null }): RegionId {
  if (cohort.deliveryMode === "live") return "live";
  const head = (cohort.location || "").trim().slice(0, 8);
  return REGIONS.find((region) => region.cities.some((city) => head.includes(city)))?.id ?? "other";
}

/** "2026-12-03T09:30" plus whole days, staying on the Taipei wall clock. */
function addDaysLocal(local: string, days: number): string {
  if (!local) return "";
  const date = new Date(`${local}:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 16);
}
const dayIndex = (local: string) => Math.round(Date.parse(`${local.slice(0, 10)}T00:00:00Z`) / 86_400_000);

/** One extra copy of a class: its own name, classroom, first day and seats. */
export interface BatchRow { name: string; location: string; firstDate: string; capacity: string }

/**
 * A new draft for each row, made from the template class: the same course, prices,
 * times of day and gaps between sessions, moved so the first session falls on the
 * row's date. The sign-up deadline keeps the same distance before the first session.
 */
export function batchCohortForms(template: Cohort, rows: BatchRow[]): CohortFormValues[] {
  const base = cohortToForm(template);
  const sessions = base.sessions.filter((s) => s.startsAt && s.endsAt);
  const firstLocal = sessions[0]?.startsAt ?? "";
  return rows.map((row) => {
    const shift = firstLocal && row.firstDate ? dayIndex(`${row.firstDate}T00:00`) - dayIndex(firstLocal) : 0;
    return {
      ...base,
      name: row.name.trim(),
      location: row.location.trim() || base.location,
      capacity: row.capacity.trim() || base.capacity,
      status: "draft",
      sessions: sessions.map((s) => ({ startsAt: addDaysLocal(s.startsAt, shift), endsAt: addDaysLocal(s.endsAt, shift) })),
      signupDeadline: addDaysLocal(base.signupDeadline, shift),
    };
  });
}
