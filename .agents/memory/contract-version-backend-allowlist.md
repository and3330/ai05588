---
name: Contract version is gated by a backend allow-list
description: Why bumping the purchase-agreement contract version can silently break all checkouts.
---

`CONTRACT_VERSION` lives in seminar-landing `components/PurchaseAgreement.tsx`
and is sent with every checkout as `contractVersion`.

**Rule:** every payment gateway route in api-server independently validates it
against a hardcoded `VALID_CONTRACT_VERSIONS` array and 400s if the value is not
listed. When you bump `CONTRACT_VERSION`, you MUST add the new value to that array
in ALL gateway routes (stripe, ecpay, newebpay, airwallex, pay4u) — stripe.ts has
two separate checks (standard + global). Miss one and that payment method breaks.

**Why:** the allow-list is duplicated per route (not a shared constant), so a
frontend-only version bump passes typecheck and renders fine but every checkout
POST is rejected server-side. Old versions are kept in the list so previously
issued/in-flight agreements still validate.

**How to apply:** changing the agreement legal text is a material change → bump
the version (so signed records map to the right terms) AND extend every gateway's
allow-list in the same change. Mirror text edits across the three agreement copies:
PurchaseAgreement.tsx (checkout, zh+en), seminar-landing Terms.tsx, and
student-portal admin-agreements.tsx.
