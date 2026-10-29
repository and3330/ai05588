import assert from "node:assert/strict";
import test from "node:test";
import {
  evaluateCrossCourseUpsellEligibility,
  resolveCrossCourseUpsellPrice,
  validateCrossCourseUpsellPaymentSnapshot,
} from "./crossCourseUpsellPolicy";

const course = (upsellPriceUsd: number | null, isActive = true) => ({
  isActive,
  upsellPriceUsd,
});

test("explicit opt-out rejects both free and paid new cross-course upsells", () => {
  for (const price of [null, 0, 99]) {
    const result = evaluateCrossCourseUpsellEligibility({
      userId: 1, courseSlug: "target",
      course: { ...course(price), crossCourseUpsellEnabled: false },
      enrolledSlugs: new Set(["other"]),
    });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.status, 403);
    assert.equal(evaluateCrossCourseUpsellEligibility({
      userId: 1, courseSlug: "target",
      course: { ...course(price), crossCourseUpsellEnabled: true },
      enrolledSlugs: new Set(["other"]),
    }).ok, true);
  }
});

test("uses configured upsell prices and preserves the null fallback/free price", () => {
  assert.equal(resolveCrossCourseUpsellPrice(168), 168);
  assert.equal(resolveCrossCourseUpsellPrice(99), 99);
  assert.equal(resolveCrossCourseUpsellPrice(null), 99);
  assert.equal(resolveCrossCourseUpsellPrice(undefined), 99);
  assert.equal(resolveCrossCourseUpsellPrice(0), 0);
});

test("eligibility rejects an unauthenticated request, without touching course data", () => {
  const result = evaluateCrossCourseUpsellEligibility({
    userId: null,
    courseSlug: "target",
    course: course(168),
    enrolledSlugs: new Set(["owned"]),
  });
  assert.deepEqual(result, { ok: false, status: 401, message: "未登入" });
});

test("eligibility rejects an inactive or missing target before pricing", () => {
  for (const target of [null, course(168, false)]) {
    const result = evaluateCrossCourseUpsellEligibility({
      userId: 7,
      courseSlug: "target",
      course: target,
      enrolledSlugs: new Set(["owned"]),
    });
    assert.deepEqual(result, { ok: false, status: 404, message: "找不到此課程" });
  }
});

test("eligibility requires an existing enrollment and rejects an already-owned target", () => {
  const noEnrollment = evaluateCrossCourseUpsellEligibility({
    userId: 7,
    courseSlug: "target",
    course: course(168),
    enrolledSlugs: new Set(),
  });
  assert.deepEqual(noEnrollment, {
    ok: false,
    status: 403,
    message: "學員加購優惠僅限既有學員，請先購買任一門課程",
  });

  const alreadyOwned = evaluateCrossCourseUpsellEligibility({
    userId: 7,
    courseSlug: "target",
    course: course(168),
    enrolledSlugs: new Set(["target"]),
  });
  assert.deepEqual(alreadyOwned, { ok: false, status: 400, message: "您已擁有此課程" });
});

test("the checkout amount comes from the selected course, not request fields", () => {
  const trustedCourse = course(168);
  const result = evaluateCrossCourseUpsellEligibility({
    userId: 7,
    courseSlug: "target",
    course: trustedCourse,
    enrolledSlugs: new Set(["owned"]),
  });
  assert.deepEqual(result, { ok: true, priceUsd: 168 });

  // This models a forged body field. The policy has no request-price input and
  // therefore cannot replace the DB-backed course amount.
  const forgedRequest = {
    userId: 7,
    courseSlug: "target",
    course: trustedCourse,
    enrolledSlugs: new Set(["owned"]),
    requestedPriceUsd: 1,
  };
  assert.deepEqual(
    evaluateCrossCourseUpsellEligibility(forgedRequest),
    { ok: true, priceUsd: 168 },
  );
});

test("webhook payment snapshot requires USD and the exact immutable metadata amount", () => {
  assert.deepEqual(
    validateCrossCourseUpsellPaymentSnapshot({
      metadataAmountUsd: "168",
      sessionCurrency: "usd",
      sessionAmountTotal: 16800,
    }),
    { amountUsd: 168, amountCents: 16800 },
  );
  assert.deepEqual(
    validateCrossCourseUpsellPaymentSnapshot({
      metadataAmountUsd: "99",
      sessionCurrency: "USD",
      sessionAmountTotal: 9900,
    }),
    { amountUsd: 99, amountCents: 9900 },
  );

  assert.throws(
    () => validateCrossCourseUpsellPaymentSnapshot({
      metadataAmountUsd: "99",
      sessionCurrency: "usd",
      sessionAmountTotal: 16800,
    }),
    /does not match immutable amountUsd metadata/,
  );
  assert.throws(
    () => validateCrossCourseUpsellPaymentSnapshot({
      metadataAmountUsd: "99",
      sessionCurrency: "twd",
      sessionAmountTotal: 9900,
    }),
    /currency must be USD/,
  );
});

test("legacy or malformed sessions missing amount snapshots fail explicitly", () => {
  for (const metadataAmountUsd of [undefined, "", "not-a-number", "0", "-1"]) {
    assert.throws(
      () => validateCrossCourseUpsellPaymentSnapshot({
        metadataAmountUsd,
        sessionCurrency: "usd",
        sessionAmountTotal: 9900,
      }),
      /immutable amountUsd metadata/,
    );
  }
  assert.throws(
    () => validateCrossCourseUpsellPaymentSnapshot({
      metadataAmountUsd: "99",
      sessionCurrency: "usd",
      sessionAmountTotal: null,
    }),
    /does not match immutable amountUsd metadata/,
  );
});