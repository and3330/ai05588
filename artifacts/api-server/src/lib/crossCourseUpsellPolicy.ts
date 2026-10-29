export type CrossCourseUpsellCourse = {
  isActive: boolean;
  upsellPriceUsd: number | null;
  crossCourseUpsellEnabled?: boolean;
};

export type CrossCourseUpsellEligibility =
  | {
      ok: true;
      priceUsd: number;
    }
  | {
      ok: false;
      status: 400 | 401 | 403 | 404;
      message: string;
    };

/**
 * Resolve the server-side upsell price. The request only selects a course;
 * it never supplies the amount used for checkout.
 */
export function resolveCrossCourseUpsellPrice(
  upsellPriceUsd: number | null | undefined,
): number {
  if (upsellPriceUsd === 0) return 0;
  if (typeof upsellPriceUsd === "number" && Number.isFinite(upsellPriceUsd) && upsellPriceUsd > 0) {
    return upsellPriceUsd;
  }
  return 99;
}

/**
 * Validate the immutable payment snapshot embedded in the Checkout session.
 * Stripe reports `amount_total` in cents while our metadata stores USD dollars.
 */
export function validateCrossCourseUpsellPaymentSnapshot(input: {
  metadataAmountUsd: unknown;
  sessionCurrency: unknown;
  sessionAmountTotal: unknown;
}): { amountUsd: number; amountCents: number } {
  if (typeof input.metadataAmountUsd !== "string" || !input.metadataAmountUsd.trim()) {
    throw new Error("Cross-course upsell is missing immutable amountUsd metadata");
  }

  const amountUsd = Number(input.metadataAmountUsd);
  if (!Number.isFinite(amountUsd) || amountUsd <= 0) {
    throw new Error("Cross-course upsell has invalid immutable amountUsd metadata");
  }

  const amountCents = Math.round(amountUsd * 100);
  if (!Number.isSafeInteger(amountCents) || amountCents <= 0) {
    throw new Error("Cross-course upsell has an unchargeable immutable amountUsd metadata value");
  }

  if (typeof input.sessionCurrency !== "string" || input.sessionCurrency.toLowerCase() !== "usd") {
    throw new Error("Cross-course upsell Checkout currency must be USD");
  }

  if (!Number.isSafeInteger(input.sessionAmountTotal) || input.sessionAmountTotal !== amountCents) {
    throw new Error(
      `Cross-course upsell Checkout amount does not match immutable amountUsd metadata (${amountCents} cents)`,
    );
  }

  return { amountUsd, amountCents };
}

/**
 * Pure eligibility policy for the student-portal cross-course upsell.
 * Course existence/activity and enrollment are evaluated from server data.
 */
export function evaluateCrossCourseUpsellEligibility(input: {
  userId: unknown;
  courseSlug: string;
  course: CrossCourseUpsellCourse | null | undefined;
  enrolledSlugs: ReadonlySet<string>;
}): CrossCourseUpsellEligibility {
  if (!input.userId) {
    return { ok: false, status: 401, message: "未登入" };
  }
  if (!input.course || !input.course.isActive) {
    return { ok: false, status: 404, message: "找不到此課程" };
  }
  if (input.enrolledSlugs.has(input.courseSlug)) {
    return { ok: false, status: 400, message: "您已擁有此課程" };
  }
  if (input.course.crossCourseUpsellEnabled === false) {
    return { ok: false, status: 403, message: "此課程目前不開放跨課加購，請選擇一般銷售方案" };
  }
  if (input.enrolledSlugs.size === 0) {
    return {
      ok: false,
      status: 403,
      message: "學員加購優惠僅限既有學員，請先購買任一門課程",
    };
  }

  return {
    ok: true,
    priceUsd: resolveCrossCourseUpsellPrice(input.course.upsellPriceUsd),
  };
}