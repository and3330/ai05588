---
name: Checkout success gating & transactional email delivery
description: Why the success page must read recorded payment status, the ECPay in-memory pending bug, and the Resend rate-limit drop.
---

# Checkout success must reflect RECORDED status, not the redirect

The checkout success page must only show "付款成功" when the purchase is actually
recorded paid. It now gates ALL gateways behind `info.status === "paid"`; otherwise
it renders a "付款確認中" pending screen. For ECPay there is a read-only
`GET /api/ecpay/purchase-info?trade_no=` (maps DB `completed` -> `"paid"`), and the
ECPay `ClientBackURL` + installment-return success redirect carry `&trade_no=` so
the frontend can poll it. Conversion pixels (fbq/gtag) now fire only on
paid — intended.

**Why:** ECPay installment success was shown unconditionally; a customer who paid
saw success while admin showed 等待付款.

## ECPay pending-order context lives only in memory (root cause, fix deferred)
`ecpay.ts` keeps pending-order context in an in-memory `Map`
(`ecpayPendingOrders`). On redeploy/restart/multi-instance the notify/return
callback finds no pending entry and bails ("no pending order context found") — the
order is never marked paid and never marked failed. The success page gating above
is only a frontend mitigation (shows pending instead of false success); the real
cure (persist pending orders to a DB table + fallback read in the callback) was
**deferred by the user**. Until then, genuinely-paid installment buyers can show
"處理中" and need manual activation.

## Resend throttling must not silently discard notifications
Historical production logs showed recurring `rate_limit_exceeded` (HTTP 429) from Resend during
purchase email bursts (welcome + agreement + admin notification fire near-
simultaneously). Fire-and-forget delivery silently lost these notifications.
The sender domain was verified, so a valid sender does not rule out rate limits.

**Why:** Sending several purchase notifications at once exceeded the account's
two-requests-per-second limit; changing the sender domain would not fix this.

**How to apply:** Preserve durable, throttled retries for queued business
notifications. Do not treat successful enqueue or provider acceptance as delivery
to an inbox. Follow [notification delivery policy](notification-delivery-policy.md)
for historical messages, retry boundaries and time-sensitive exceptions.
