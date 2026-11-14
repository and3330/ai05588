import { lazy } from "react";

const CourseCheckout = lazy(() => import("./CourseCheckout"));

/**
 * The one checkout address: /checkout?course=<code>, served by the shared checkout page for
 * every course. AI 超級主理人 is sold there as a package with a class voucher, and
 * /physical-classes/checkout redirects here.
 */
export default function SharedCheckout() {
  return <CourseCheckout />;
}
