# Service add-ons and service checkout API contract

Service money (`Service.price`) and order-line money are integer minor units
(for example, `120000` means TWD 1,200.00). Existing course
`product_plans.price` remains the legacy major-unit DB price (for example,
`1200` means TWD 1,200); its public response remains unchanged. The server is
the source of truth for prices, currency, plan eligibility, and ownership.
Client supplied prices, currency, user IDs, and entitlement fields are ignored.
IDs are numeric database IDs, not `plan_123` or `svc_123` strings.
Authenticated routes use the existing learner/admin session authentication.

## Public catalogue

`GET /api/services`

Returns active standalone services only:

```json
{
  "services": [{
    "id": 123,
    "slug": "website-design",
    "name": "Website design",
    "description": "…",
    "price": 120000,
    "currency": "TWD"
  }]
}
```

Existing public course product-plan responses additionally expose
`allowedServiceIds` (an array of active service IDs; omitted mappings are an
empty array). A selected add-on is valid only when its ID is in this array.

## Course basket checkout

`POST /api/checkout/course`

This is the Stripe-only course-with-add-ons path; `addonIds` is required and
non-empty. Plain course checkout continues to call its existing gateway
endpoint and does not call this endpoint, so its payment behaviour is
unchanged. The course-plan request shape is:

```json
{
  "productSlug": "course-slug",
  "planId": 123,
  "addonIds": [456],
  "email": "buyer@example.com",
  "name": "Buyer",
  "password": "six-or-more-characters",
  "phone": "0900000000",
  "contractVersion": "v1.2",
  "signatureData": "data:image/png;base64,...",
  "partnerCode": "OPTIONAL",
  "referralCode": "OPTIONAL",
  "source": "OPTIONAL"
}
```

`email`, `name`, `password`, and `phone` are required for a guest exactly as
in the existing course checkout; an already-authenticated learner may omit
them. `contractVersion` is required for every course-with-add-ons checkout and
the server persists the agreement bound to both the order and Stripe session.
`signatureData`, `partnerCode`, `referralCode`, and `source` are optional.
Partner discounts are validated server-side against the selected plan before
the order total is calculated; referral/source/discount attribution is
snapshotted with the order. `planId` is required; the server verifies it belongs to
the active product whose slug exactly matches an active course slug. `addonIds`
must be unique, active, mapped to the selected active plan, and use the
selected plan currency. The endpoint returns a Stripe Checkout redirect
response:

```json
{ "checkoutUrl": "https://checkout.stripe.com/...", "orderId": 123, "paymentProvider": "stripe" }
```

The endpoint retains existing guest course account-creation and contract
agreement validation. It never accepts a `userId` as ownership evidence.

## Standalone service checkout

`POST /api/services/checkout` (authenticated learner)

```json
{ "serviceIds": [123, 456] }
```

Services must be unique, active, and all share one currency. Returns the same
Stripe Checkout shape as course add-on checkout. Services are paid by credit
card through Stripe Checkout. A successful checkout creates a paid immutable
order and service-purchase records; it does not schedule a consultation or
grant course/tier access.

## Learner services

`GET /api/my-services` (authenticated learner)

```json
{ "purchases": [{
  "id": 123, "serviceId": 456, "serviceName": "Website design",
  "status": "paid", "purchasedAt": "2026-03-27T00:00:00.000Z",
  "orderId": 789
}]}
```

## Checkout status and reconciliation

Course add-on Checkout returns the learner to
`/checkout/success?commerce_session_id={CHECKOUT_SESSION_ID}`. Standalone
service Checkout returns to
`/student-portal/services?commerce_session_id={CHECKOUT_SESSION_ID}`.

`GET /api/commerce/checkout-status?session_id=cs_…` accepts the high-entropy
Stripe Checkout Session ID as a guest-safe capability and returns no PII. When
called by an authenticated learner, the order must additionally belong to that
learner:

```json
{
  "orderId": 789,
  "status": "pending",
  "paymentProvider": "stripe",
  "paymentStatus": "unpaid"
}
```

It returns 404 for another user's authenticated session ID (and never returns
PII). The
endpoint retrieves the Stripe Checkout Session server-side and invokes the
same idempotent verified fulfilment path used by the webhook when Stripe says
`payment_status: "paid"`. `status` is `pending`, `paid`, `failed`, or
`refunded`; `paymentStatus` is Stripe's current payment status.

## Admin service catalogue

All routes below require the existing admin authorization.

* `GET /api/admin/services` → `{ "services": Service[] }` (includes inactive)
* `POST /api/admin/services` body
  `{ "slug","name","description?","price","currency","active?" }` → `Service`
* `PATCH /api/admin/services/:serviceId` accepts any creation fields plus
  `{ "active": boolean }` → `Service`
* `DELETE /api/admin/services/:serviceId` is rejected for services referenced
  by an order; otherwise removes it.
* `PUT /api/admin/plans/:planId/services` body
  `{ "allowedServiceIds": [123] }` replaces that plan's mappings and returns
  `{ "planId": 123,"allowedServiceIds": [123] }`. Inactive services cannot be
  mapped. `allowedServiceIds` is required; send the explicit empty array
  `{ "allowedServiceIds": [] }` to clear all mappings.

`Service` returned by admin routes is
`{ id,slug,name,description,price,currency,active,createdAt,updatedAt }`;
timestamps are ISO-8601 strings. No service records are seeded by this work.

## Admin paid-service fulfilment

* `GET /api/admin/service-purchases` → `{ "purchases": ServicePurchase[] }`
* `PATCH /api/admin/service-purchases/:purchaseId` body
  `{ "status": "paid" | "in_progress" | "fulfilled" | "cancelled" }` →
  `ServicePurchase`

`ServicePurchase` is
`{ id,orderId,userId,serviceId,serviceName,status,purchasedAt,updatedAt }`;
timestamps are ISO-8601 strings.

Only the verified existing Stripe webhook marks Stripe orders paid. It verifies
the checkout session, order/session binding, exact total and currency before a
single transaction writes paid purchases and any course entitlement. Course
grant/slotted-lesson snapshots are captured in immutable order lines before
Stripe Checkout opens, so later plan/level edits or archives cannot change
paid rights. Replayed callbacks are no-ops; failed/pending orders never
fulfil.