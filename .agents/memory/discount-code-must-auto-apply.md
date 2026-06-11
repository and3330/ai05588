---
name: Discount/partner code must auto-apply at checkout
description: Why a typed-but-unapplied 折扣碼 silently charged full price, and the required submit-time auto-apply guard.
---

Rule: a partner/discount code that the user TYPED into the box must be validated
and applied at checkout submit time. Do NOT gate the discount solely on the user
having clicked the separate "套用合作碼" (Apply) button.

**Why:** Users report "輸入折扣碼後還是原價結帳". The backend payment routes
(ecpay/newebpay/airwallex/stripe/pay4u) all apply the discount correctly via
validatePartnerCode — prod logs prove this (orders show both full and discounted
amounts). The bug was purely frontend: checkout gated on `partnerApplied` state,
which is null until the Apply button is clicked. A typed-but-unapplied code was
silently dropped → full price charged.

**How to apply:** In the submit handler, if `hasPartnerCode && codeInput.trim()
&& !partnerApplied`, run validation first. On invalid → block checkout with an
error (never fall through to full price). On valid → apply it. Use a LOCAL
`effectivePartner` (not the just-set React state, which is stale in the same
closure) when building the order/pre-order body. If a pre-order already exists
but the code just changed, recreate it (track `partnerCodeJustApplied`) instead
of reusing the old one. Both seminar Checkout.tsx and CourseCheckout.tsx share
this pattern — fix them together.
