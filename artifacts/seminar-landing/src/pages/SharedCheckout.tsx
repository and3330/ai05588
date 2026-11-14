import { lazy } from "react";

const CourseCheckout = lazy(() => import("./CourseCheckout"));
const StaffCheckout = lazy(() => import("../components/StaffPackageRegister"));

/** Course codes that mean AI 超級主理人: the course itself and its package product. */
const STAFF_CODES = new Set(["ai-staff-gorkbot", "ai-staff-packages"]);

/**
 * The one checkout address: /checkout?course=<code>.
 *
 * Every course is sold by the shared checkout page except AI 超級主理人. Its purchase is
 * the seat-voucher and class-selection flow (in person or live, pick a date now or later,
 * alumni price, attendance terms), so that page is shown as it is, under this address.
 */
export default function SharedCheckout() {
  const course = (new URLSearchParams(window.location.search).get("course") || "").split(",")[0].trim().toLowerCase();
  return STAFF_CODES.has(course) ? <StaffCheckout /> : <CourseCheckout />;
}
