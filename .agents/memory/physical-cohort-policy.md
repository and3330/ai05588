---
name: Physical cohort commerce boundaries
description: Confirmed scheduling, gateway parity, late payments and currency boundaries for physical classes
---

## Administrator rescheduling policy (2026-11-02)

Staff may manually release an unpaid reservation before its deadline. Keep its
order and payment reference; cancellation is not a refund or provider-side void.

**Why:** the owner wants unpaid orders not to block available class seats.

**How to apply:** serialize against settlement, require an audit reason, reject
paid rows, and send later payments to manual seat review rather than automatically
restoring the cancelled reservation.

## Universal admin vouchers (2026-11-03)

New backend cross-course purchases of AI 超級主理人 include one same-course
universal voucher, in addition to the existing course access, after successful
payment (or the explicitly configured free unlock).

**Why:** the owner wants existing students to select attendance dates in their
portal without buying again through the public checkout.

**How to apply:** preserve configured upsell pricing, issue once per student,
retain one-year validity and either-mode single redemption, and do not
retroactively add gifts to old payment callbacks lacking this benefit snapshot.

The owner chose same-course universal vouchers: physical OR live, one redemption,
one-year validity. Existing purchased mode-bound rights must not be broadened.
Unused vouchers may be revoked with an audit reason, without refunding purchases
or removing recording access; redeemed vouchers require booking handling instead.

**Why:** staff need flexible manual gifts and a way to correct issuing mistakes
without accidentally cancelling a paid booking.

**How to apply:** allow either mode only for explicitly issued universal vouchers;
retain issuance/revocation history and serialize redemption against revocation.

Production voucher redemption can fail even when dev tests pass: the managed
production DB was observed retaining legacy positive-amount/non-admin-gateway
CHECK constraints after code supporting free admin vouchers was published.

**Why:** free admin vouchers insert a zero-price registration with an admin
gateway; the legacy constraints reject that insert.

**How to apply:** compare production and dev CHECK definitions read-only when
redemption returns 500. Use Publish schema synchronization, never startup DDL,
fake paid amounts, or a payment-provider label to bypass the constraint.

The owner approved administrator-only transfers between cohorts of the same course and delivery mode. Keep the original purchase and redeemed voucher; do not grant a second seat or extend the expiry. Cross-mode/course changes require separate manual handling.

**Why:** students may need another date after booking, without cancelling and repurchasing or receiving duplicate attendance rights.

**How to apply:** validate target availability before releasing the original seat, atomically preserve the payment and entitlement records, and retain who changed the cohort and why.

The owner also confirmed that existing registrations must not prevent stopping enrollment or cancelling a cohort. Staff should be able to relocate paid learners affected by cancellation to a compatible cohort.

**Why:** closing a class is an operational decision; it must not force a refund/re-purchase merely to arrange another class.

**How to apply:** distinguish cancellation-related review from other financial issues. Resolve only the former on successful relocation; retain unrelated payment-review flags.

Physical class dates are confirmed by staff before opening enrollment. Online
courses remain independently available; enrolled students pay only the physical
fee. The user explicitly requires existing payment channels, including ATM,
rather than a Stripe-only physical-class flow.

**Why:** physical attendance is optional across course series, and users must
not repurchase online access merely to attend a class.

**How to apply:** reserve seats under a cohort lock and persist gateway context
before returning checkout. Offline payment issuance is not payment. Late paid
orders retain paid rights but require seat review rather than exceeding capacity.
Never claim cancellation refunded money or that a local hold expiry invalidated
a gateway payment link. Booked schedules are immutable; changes need a separate
explicit reschedule/notification workflow.

Existing USD global offers have no authoritative combined TWD price. Preserve
their USD checkout; physical attendance is currently a separate TWD purchase.
Do not invent a conversion to bundle them without an agreed pricing policy.

Guest checkout status uses a capability token stored in browser session storage,
not a token embedded in provider return URLs. Password-authenticated resume must
reissue the token so a different tab/browser can read its payment status.

Plans may explicitly include a physical seat in their advertised package price.
These packages require choosing a confirmed, available cohort at checkout; never
charge the cohort's standalone fee again or sell the package without its seat.
Existing online-only offers and alumni upgrade pricing remain unchanged.

**Why:** the owner wants to create complete online/physical packages rather than
present every physical class as an extra charge.

**How to apply:** match eligible cohorts to the plan's granted courses, not the
product's marketing slug. A differently named or multi-course product is valid.
Do not invent package prices or activate example offers on the owner's behalf.

Dual-course sales use two independent course selections, not a separate offer
for every online/physical combination. Both physical seats must be reserved
atomically, and overlapping sessions are rejected across all reservation paths.
The shared order owns payment; child seat registrations must never initiate
independent charges or have their parent totals summed.

**Why:** a buyer can choose either or both physical classes, but pays once for
the complete selection. Partial seat reservation or separate child payments
would misrepresent that purchase.

**How to apply:** apply the configured dual discount once against course-plan
prices only, never against service add-ons or on top of a partner coupon.
Zero configured discount means no advertised savings. Preserve course-local
rights for paid guests rather than raising global account tier to grant access.

For AI 超級主理人 cohorts specifically, enrollment in ANY backend course qualifies
for the alumni/add-on price, verified against the authenticated buyer. A bare
account without course rights does not qualify. Other courses retain their
matching-course policy; existing checkout snapshots are not repriced.

**Why:** the owner explicitly broadened this new course's offer to existing
backend students, including AI創業家 and video-course alumni.

**How to apply:** keep displayed eligibility and server pricing aligned for
both live and physical cohorts of this course.

AI 超級主理人 now sells two packages: online content plus one physical class,
or online content plus one live class. Each has independent new/alumni pricing.
The buyer commits to the delivery mode at payment, and may choose the date now
or later. A deferred package grants online access only after verified payment,
then allows one free booking of that same course and delivery mode.

**Why:** the owner explicitly chose “先買套裝，之後免費選班” and
“先選授課方式，之後選日期”; physical and live prices differ.

**How to apply:** do not reserve capacity for an undated purchase, charge again
on redemption, or permit free switching between physical/live. Redeem under
capacity locks; no available dates means retain the paid entitlement. Do not
invent expiration rules or publish prices without the owner's configuration.
Historical standalone orders keep their original terms; do not retroactively
grant package rights from an old attendance-only purchase.

AI 超級主理人 packages must not automatically include the recurring monthly
live classes. The owner specified a separate alumni add-on priced at 300 per
month, purchased one year at a time, with a real entitlement expiry.

**Why:** the owner distinguishes the package's one-time physical/live workshop
from the ongoing monthly live-class service.

**How to apply:** model and gate the recurring live-class entitlement separately
from workshop seat redemption and recorded-course access. Do not shorten old
learner rights or treat a display-only account expiry as access enforcement.

New AI 超級主理人 packages include AI 創業家 recorded content, NOT the separate
AI 商業影音實戰班. The owner clarified “就是課程購買後一年內有效”:
the purchased course-content rights must be valid for one year, not merely
the optional monthly-live add-on.

**Why:** the owner explicitly selected AI 創業家的影音內容 and clarified that
the course purchase itself has a one-year validity period.

**How to apply:** implement purchase-scoped, server-enforced content expiry;
exclude monthly-live content unless separately purchased. Preserve independently
owned historical rights. Do not infer a workshop-seat expiry from the
course-content validity rule without confirming it separately.

The owner authorized implementing the one-year content package and separate
annual monthly-live add-on. Monthly live is NT$3,600 paid upfront (300/month),
without automatic recurring charges. Renewals retain unexpired time.

Public registration must not display alumni price amounts to guests. Offer a
student login next to pricing, return to registration after login, then show
alumni pricing only for eligible students.

**Why:** the owner wants public-facing new-student pricing, not a public price comparison.

**Why:** annual upfront purchase was the agreed offer; a subscription autocharge
or renewal that discards remaining days would change those terms.

**How to apply:** maintain purchase-specific expiry, preserve other ownership,
and require staff to confirm recorded/live content classification before enabling
new package sales. A workshop livestream is not the recurring monthly-live service.

Optional physical add-on restrictions apply to the plan being bought, not to
already-held course rights. Alumni pricing requires an existing enrollment in
the corresponding course before this checkout; buying another course or
self-identifying as alumni is insufficient. Included-seat packages still owe
no physical surcharge.

**Why:** plan restrictions must not retroactively remove historical alumni
rights, while a new purchase must not qualify itself for the alumni discount.

**How to apply:** determine eligibility server-side before fulfillment and keep
the quoted price immutable for existing/resumed orders. Show both independently
configurable prices; default new-student/alumni amounts are NT$10,000/NT$8,000.

Public standalone physical enrollment is sold without online-course access.
Show both AI創業家 and AI影音實戰, even when a course has no open cohorts.
Existing-student discounts require authenticated ownership of the matching
online course, not merely a submitted email.

**Why:** the owner separately promotes physical classes to new buyers and
existing students; physical payment must not silently grant online rights.

**How to apply:** keep standalone fulfillment separate from online bundles,
use configured regular/alumni prices, and retain original guest/account
verification rather than public email-existence checks.

AI創業家 physical-class positioning: online 1.0 teaches full website/system
construction with community Q&A; physical 2.0 starts with an existing website.
The workshop develops business model → short-term goals → AI employee
job descriptions → implemented AI roles, targeting the next 30–90 days of
operations. This curriculum is not a description of the video course.

**Why:** the owner supplied this course positioning for the public landing page.

**How to apply:** preserve the 1.0/2.0 distinction and course scope; present
autonomy as a learning/implementation goal, not a guaranteed unattended outcome.

The current public course name is “AI 超級主理人｜打造你的第一支 AI 數位軍團” and the subtitle is
“一人指揮 AI 大軍，從埋頭苦幹到帶隊開賺！”, a one-day live-online
course using GORKBOT (owner's exact spelling and stated current system) to
build independent AI employees. Keep the rich introduction separate from
the next-page registration form. Bottom navigation is mobile-only, with
「查看課程梯次」 on the left and 「登入學員系統」 on the right; no desktop bottom bar.

**Why:** the owner explicitly requested AI-employee-focused positioning and
separate introduction/registration steps rather than a long embedded form.
They later rejected the section-navigation pill and requested the AI創業家-style
two-action mobile bar instead.

**How to apply:** retain the four outcomes: business model, employee job
descriptions, implementable employee setup, and 30–90 day short-term goals.
Do not infer backend/live-delivery changes from sales-copy requests: the owner
explicitly deferred backend changes while repositioning this sales page.

The owner subsequently authorized per-cohort backend delivery settings: staff
choose live or physical for each cohort, rather than assigning delivery by course.
Historical cohorts remain physical unless an eligible, unbooked cohort is
explicitly edited. Do not infer Zoom from a course slug.

**Why:** the owner wants both delivery types configurable from the existing
cohort admin, without changing historical registrations or pricing.

**How to apply:** preserve purchased delivery promises; changes to booked
delivery require a separate rescheduling/notification workflow.

Teaching details supplied by the owner: Zoom, Chinese instruction, 09:30–16:30
online teacher-guided practice. Live sessions subsequently become video lessons
in the student portal so students who miss live teaching can learn afterward.

**Why:** the owner clarified delivery and replay availability after the initial
six-hour description; avoid conflicting duration claims.

**How to apply:** describe one-day practice and display the time with Taipei
timezone. Do not invent replay publication deadlines or access expiry, and do
not imply that changing sales copy configures Zoom or uploads recordings.

Sales-page redesigns must retain AI大學 branding rather than importing an
unrelated look from a reference. The owner requested Taste Skill as UI/UX
guidance and a top banner space for their own artwork, not generated imagery.

**Why:** the owner rejected the earlier generic sales-page styling and explicitly
asked for a brand-consistent redesign with space for their supplied banner.

**How to apply:** preserve brand purple and readable Traditional Chinese
typography; leave a clear, modest banner slot until artwork is supplied.

The AI員工 sales page's left content must follow AI創業家's clean card-and-border
presentation, with concise copy rather than dense editorial blocks.

**Why:** the owner explicitly rejected the text-heavy left column and repeated
that it should look like AI創業家, not just share its two-column layout.

**How to apply:** favor short summaries, white/pale cards and clear grouping;
retain factual qualifications and real student-work attribution when shortening.
## Local payment retries

Never replay ECPay or NewebPay forms for a pending class or bundle order, including after a payment-method switch. Stop if the parent order and enrollment disagree; verify both before advising another payment.

**Why:** A real ATM order was marked paid in the order ledger while its linked bundle remained pending. Neither the local hold timeout nor an unpaid response proves the original transaction cannot settle.

**How to apply:** Require confirmed terminal failure or cancellation before replacing a submitted reference. Keep ATM issuance separate from settlement and route inconsistent records to manual reconciliation.
