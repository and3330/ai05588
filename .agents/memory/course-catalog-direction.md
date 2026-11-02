---
name: Course catalog simplification
description: Owner's four-course catalog and request to eliminate overlapping administration.
---

## Central pricing direction

The owner wants every selling price editable in the administration UI, with friend discounts and coupons handling promotions rather than repeatedly changing prices in code. They explicitly confirmed that automatic alumni pricing after login must remain: central administration must support both standard and alumni prices, not replace alumni eligibility with coupons.

**Why:** repeated price changes and overlapping configuration screens have become confusing.

**How to apply:** consolidate price sources and discount administration; preserve historical orders and automatic alumni pricing. Do not assume coupons stack on alumni prices; make stacking an explicit setting.

Content-rights configuration must not overwrite the centrally administered selling price or sale activation state.

**Why:** saving monthly-live content previously reset its price to the initial annual fee; rights and pricing are separate business decisions, not synchronized defaults.
The owner defines the current offering as four courses: 創業家、影片課程、主理人、免費直播. Course creation must remain available; these are the current offerings, not a permanent hardcoded limit.

**Why:** the owner says course administration has become confusing, with repeated settings and blocked workflows, and requested an audit and redesign plan.

**How to apply:** prefer one course-centered management entry and one authoritative place for each price, included benefit, and validity setting. Separate delivery mode from course identity. Do not assume 免費直播 means the paid monthly-live add-on; do not delete historical modules, orders, or ownership merely to simplify navigation.

## Free webinar ownership
Student management must expose every course plus monthly-live benefits. Keep
ordinary enrollment controls separate from dated recording/monthly-live rights;
revoking one dated grant must not erase independent full-course ownership.

**Why:** the owner expects all learning rights in student management, but a
monthly-live gift is not a standalone course or a permanent enrollment.

**How to apply:** show expiry and distinct actions, preserve audit history, and
do not turn a timed grant into permanent access just to make it appear enrolled.

Keep the existing eWebinar integration and signup flow unchanged. Do not build a new eWebinar synchronization project unless explicitly requested again.

**Why:** after initially choosing to retain eWebinar, the owner clarified「EWEB其實已經串好不用特別修改」and redirected optimization to other backend administration.

**How to apply:** preserve the existing public signup/widget flow and leave additional API authorization/synchronization out of the current backend cleanup. Treat paid monthly livestream benefits separately; do not infer verified registrations from the public thank-you notification endpoint.

## Class-selection vouchers
The owner wants sales to issue a course-selection voucher, with students choosing their class date in the portal after purchase. Administrators must also be able to issue vouchers to specified members; selected offers can include them.

**Why:** simplify the public checkout to selling, leaving scheduling to the student portal.

**How to apply:** extend existing paid deferred-seat entitlements rather than creating a second competing seat ledger. Preserve already-purchased seat rights.

The owner confirmed new vouchers expire one calendar year after issuance. Existing seats and previously purchased pending orders retain their original rights; do not retrospectively impose this expiry.

**Why:** the new one-year rule was approved for newly issued vouchers, not a reduction of old purchases.

## Administration consolidation boundary
The owner approved consolidating admin navigation around teaching, sales, finance and members/content, while keeping AI operations separate. Treat course-scoped views and cross-course overviews as two views of the same editor, not separate settings.

**Why:** repeated entry points made it unclear which screen owned a setting. This cleanup is not permission to merge currencies, rewrite purchase rights, remove historical records or broaden sub-admin access.

**How to apply:** keep existing deep links functional, retain distinct transaction and learner records, and centralize navigation rather than copy editors. Label legacy USD upsells separately from TWD offers.

## Single sales-plan editor
The owner reiterated that course-local pricing and the separate package editor were confusing even after regrouping the menu. Course sales tabs must be read-only summaries linking to the filtered central sales-plan editor; do not embed a second editor there.

**Why:** duplicate editing surfaces, not merely navigation labels, caused the confusion. Use course names and plain-language purchased-benefit summaries rather than asking administrators to enter course codes.

**How to apply:** fixed staff package/content controls also belong in the central editor. The legacy USD course upsell remains a clearly labelled advanced exception until its distinct checkout mechanism is deliberately migrated.

## Staff sales-page webinar staging

The owner wants the staff course sidebar to become a seminar registration entry. They subsequently approved a separate SellCase OAuth/MCP connection, but not publication. Keep the existing checkout intact.

**Why:** the seminar entry and the paid order flow serve different stages; connecting a provider is not permission to change existing commerce or publish the project.

## Entrepreneur and staff combined offer

On 2026-11-02 the owner superseded prior pricing instructions: entrepreneur full NT$8,800, existing basic NT$3,280; staff onsite NT$12,800, live NT$8,800; entrepreneur＋staff bundle NT$16,800 for either mode. Preserve alumni prices and old orders.

**Why:** the owner wants only full/basic entrepreneur offers and clear delivery-based staff prices, all administratively editable rather than duplicated in code.

**How to apply:** retire superseded offers without deletion. New staff-only orders grant only staff recordings; only the combined offer grants both courses. The owner explicitly confirmed this separation. Existing snapshots retaining both courses must remain valid.

Monthly livestream access is a one-year student gift, not an exclusive bundle benefit and not a separately sold annual offer. The owner said「反正是學員都送」.

**Why:** remove a separate purchase decision without removing previously purchased rights.

**How to apply:** keep internal gift fulfillment distinct from standalone sale activation, deduplicate grants, and never shorten existing rights. Existing learners receive an additional welcome year when the new policy is applied; do not reset it on every deployment.

New staff/bundle orders retain recorded attendance-policy consent. Keep SellCase and eWebinar separate, and do not publish without approval.

The owner wants founder-only, staff-only and combined purchases completed in the same checkout page, without redirecting founder buyers to another course's checkout.

**Why:** switching checkout pages after choosing a course is confusing and adds a purchase step.

**How to apply:** share the customer/payment form; founder-only purchases must not inherit staff class dates, seats or onsite attendance consent.
