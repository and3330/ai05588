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

The owner wants a separately priced entrepreneur＋staff offer by delivery mode, with one year of monthly livestreams as its exclusive gift. The final instruction enables the offer in development at NT$16,800 (standalone comparison NT$21,688), without publishing. Preserve alumni prices and distinct premium SKUs.

**Why:** the owner explicitly forbids inventing benefits or deleting old commercial records. The standard new-customer course price is NT$8,888, not a mandate to flatten premium/overseas offers. The final instruction supersedes the earlier off-until-approval instruction, but still prohibits publishing.

**How to apply:** first check whether the underlying staff package already grants entrepreneur recordings; do not grant duplicate course rights. Keep gift fulfillment in the original payment snapshot, and distinguish development catalog edits from production catalog updates.

The owner later removed the cheaper online staff tier: online and onsite new-customer offers must both be NT$12,800. Retire the former NT$9,800 offer without deleting it; retain its historical orders and alumni pricing. Delivery mode alone is the verified distinction unless extra benefits are already attached to that offer.

**Why:** the user explicitly replaced the earlier two-price instruction and prohibited inventing gifts or rewriting historical purchases.

**How to apply:** use a replacement live offer for new sales, retain the retired offer for history, and keep the founder NT$8,888 course's existing monthly-live and gift rights intact.

The final sales structure has three main choices (founder, staff, recommended bundle) and a separate NT$3,600 founder introductory offer limited to its first six lessons. New staff/bundle checkouts require explicit attendance-policy consent, stored with the original order; do not require retrospective consent for old paid orders.

**Why:** the owner wants the introductory offer as a webinar entry product, not a fourth main pricing column, and requires evidence of agreeing to onsite capacity and online-attendance fallback.

**How to apply:** use the SellCase connection's verified registration URL, fail closed when unavailable, and keep the existing eWebinar integration separate. See admin-integrations-boundaries.md.
