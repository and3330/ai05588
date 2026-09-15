/** Pure guards shared by service checkout and webhook code. */
export type SnapshotLine = {
  lineType: "course_plan" | "service";
  amount: number;
  currency: string;
  quantity: number;
};

export function isEligibleCourseAddonSelection(input: {
  planActive: boolean;
  productActive: boolean;
  courseActive: boolean;
  productMapsToCourse: boolean;
  courseCurrency: string;
  addonIds: number[];
  mappedActiveServices: { id: number; currency: string }[];
}): boolean {
  if (!input.planActive || !input.productActive || !input.courseActive || !input.productMapsToCourse) return false;
  if (!input.addonIds.length || new Set(input.addonIds).size !== input.addonIds.length) return false;
  return input.addonIds.every((id) => input.mappedActiveServices.some((service) =>
    service.id === id && service.currency.toUpperCase() === input.courseCurrency.toUpperCase(),
  ));
}

export function matchesPaidServiceOrder(input: {
  orderKind: string | null;
  orderUserId: number;
  orderCurrency: string | null;
  orderAmount: number;
  orderSessionId: string | null;
  metadataUserId: number;
  sessionId: string;
  sessionCurrency: string | null;
  sessionAmount: number | null;
  lines: SnapshotLine[];
}): boolean {
  if ((input.orderKind !== "service" && input.orderKind !== "course_with_addons") ||
      input.orderUserId !== input.metadataUserId ||
      !input.orderCurrency ||
      input.orderSessionId !== input.sessionId ||
      input.sessionAmount === null ||
      Math.round(input.orderAmount) !== input.sessionAmount ||
      input.orderCurrency.toLowerCase() !== (input.sessionCurrency ?? "").toLowerCase() ||
      !input.lines.length) return false;
  const lineTotal = input.lines.reduce((sum, line) => sum + line.amount * line.quantity, 0);
  const courseLines = input.lines.filter((line) => line.lineType === "course_plan");
  if (lineTotal !== Math.round(input.orderAmount) ||
      input.lines.some((line) => line.quantity < 1 || line.amount < 0 || line.currency.toLowerCase() !== input.orderCurrency!.toLowerCase())) return false;
  return input.orderKind === "course_with_addons"
    ? courseLines.length === 1
    : courseLines.length === 0 && input.lines.every((line) => line.lineType === "service");
}

/** A service order has no course/tier entitlement; only a course line can grant. */
export function orderHasCourseEntitlement(lines: SnapshotLine[]): boolean {
  return lines.some((line) => line.lineType === "course_plan");
}

/** A session value is authenticated only when it is a valid positive user ID. */
export function authenticatedSessionUserId(value: unknown): number | null {
  const userId = typeof value === "number" ? value : Number(value);
  return Number.isSafeInteger(userId) && userId > 0 ? userId : null;
}