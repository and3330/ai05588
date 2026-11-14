import { lazy } from "react";

const CourseCheckout = lazy(() => import("./CourseCheckout"));

/**
 * The one checkout address: /checkout?course=<code>, served by the shared checkout page for
 * every course. AI 超級主理人 is sold there as a package with a class voucher; its older
 * sign-up page, where a date can be picked while buying, stays at /physical-classes/checkout.
 */
export default function SharedCheckout() {
  return <CourseCheckout />;
}
