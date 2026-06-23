---
name: Async ATM (NewebPay/虛擬帳號) fulfillment durability
description: Why async bank-transfer payments must be DB-linked before payment starts and strictly amount-validated before granting access.
---

For async virtual-account / ATM payments (NewebPay MPG VACC, and similar), payment confirmation arrives via server-to-server callback that can land **days later**, after server restarts. Fulfillment must be entirely DB-driven keyed by the merchant order number — never an in-memory pending map (that pattern, used by the older ECPay flow, loses orders across restarts).

**Rule 1 — link before you charge.** The checkout endpoint MUST refuse to hand back payment params unless it has durably tagged exactly one pending purchase row with the merchant order number (verify via `.returning()` length === 1). A buyer who pays against an untagged order produces an unfulfillable orphan real-money payment. Make the pre-order id mandatory; do not "log and continue".

**Rule 2 — strict positive amount match before granting.** At fulfillment, require `paidAmount > 0 && paidAmount === expectedAmount`. A truthy-guarded check (`if (paid && expected && paid !== expected)`) silently passes when the callback amount is missing/zero and then completes using a fallback amount. Refuse and flag for manual review instead.

**Why:** real charges; ATM is fully async and survives restarts only if the order linkage and grant decision both come from the DB, and only if amount is verified strictly.

**How to apply:** any new async/offline payment channel (ATM, CVS code, bank transfer). The grant must happen ONLY in the NotifyURL handler on SUCCESS+PayTime; VACC issuance-only callbacks (account number issued, no PayTime) must ack without granting.

**Multi-method MPG (CREDIT+VACC+CVS in one TradeInfo):** the single robust grant rule is `Status===SUCCESS && PayTime present && amount matches`. PayTime is the discriminator: issuance callbacks (ATM account / CVS code generated) are SUCCESS but have NO PayTime; credit-card success and actual ATM/CVS payment all carry PayTime. So `!PayTime => issuance-only, do not grant` generalizes correctly across all methods — do NOT branch per PaymentType for the grant decision.

**Webhook-confirmed card gateways need the same guard.** Airwallex hosted checkout confirms via webhook that can land after the buyer leaves, so its `/airwallex/landing-checkout` MUST also link-before-URL: require `preOrderId`, look up the user case-insensitively (`lower(email)=lower(...)` — emails stored verbatim), then strict-tag exactly one pending row (`.returning().length===1`) and fail fast otherwise. The intent is created before the tag (needed for its id); an unpaid orphan intent is harmless, an untagged payable order is not. Both seminar Checkout and ai-video CourseCheckout always pre-create the pre-order, so mandatory preOrderId is safe.

**Payment channel is only known at notify time.** Checkout (hosted method picker) cannot know which method the buyer picks, so the pre-order defaults paymentChannel=bank_transfer; fulfillment must overwrite it from the callback PaymentType (CREDIT->newebpay_credit, CVS/BARCODE->newebpay_cvs, VACC/WEBATM->bank_transfer). Any new channel value must be registered in admin's VALID_PAYMENT_CHANNELS + all label/fee maps or admin edits reject it and labels fall back to the raw code.
