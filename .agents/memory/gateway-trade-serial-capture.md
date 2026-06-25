---
name: Gateway trade serial capture
description: Where the 金流交易序號 (對帳) is captured and its inherent past-blank limitation.
---

`purchases.gateway_trade_no` stores the payment gateway's OWN transaction serial (NewebPay 交易序號 / ECPay 交易序號), distinct from our `PUR-XXXXXX` order number and from `stripeCheckoutSessionId` (which for NewebPay/ECPay actually holds OUR MerchantOrderNo/MerchantTradeNo).

Field sources (verified):
- NewebPay: decrypted `parsed.Result.TradeNo` in `/newebpay/notify`, threaded into `fulfillNewebpayOrder`.
- ECPay: `body.TradeNo` in `handleEcpayInstallmentSuccess` (set on BOTH the pre-order UPDATE and the INSERT fallback).

**Why:** admins reconcile (對帳) against the gateway dashboard by its serial, not our internal order number.

**How to apply:** captured ONLY at callback-success time, so purchases completed before this column existed remain blank — a backfill would need provider export/logs. Manual `ordersTable` has no gateway serial by design. Surfaced in admin 訂單管理 above the order number.
