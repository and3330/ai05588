---
name: Payment channel tagging & fee data quality
description: How purchases record payment channel/fees, which fields are trustworthy, and known gaps when reporting per-channel P&L.
---

When building any per-channel revenue/fee report off the `purchases` table:

**Source of truth is `payment_channel`, NOT `payment_gateway`.** `payment_gateway` defaults to `"stripe"` and is unreliable — admin manual entries leave it as `stripe` while setting the real method in `payment_channel` (e.g. `stripe/zhongzu`, `stripe/credit_installment`, `airwallex/lwallet`). Aggregate by `payment_channel`; fall back to `payment_gateway` only when channel is null, else `unknown`.

**Fees: `channel_fee_amount` is recorded for most channels but is 0/NULL for some.** bank_transfer/wechat/alipay are legitimately 0%. But organic Stripe/Airwallex checkouts (null `payment_channel`) record 0 fee even though a real fee applies. So a faithful report must estimate fees when the recorded fee is 0 and the channel normally charges. There is ONE shared fee calculator — `channelFeeFor(channel, amountCents)` in admin.ts — used by both `calculateSettlement` (manual order entry) and the channel-pnl report; keep its rate label strings (`PAYMENT_CHANNEL_FEE_LABELS`) in sync. Fees include fixed components (Airwallex 10 NTD, credit_installment 1 NTD), not just percentages — a pure-percent estimate understates fees.

**Known tagging state (verified against production):**
- 綠界分期 (ECPay installment): tagged correctly as gateway `ecpay`, channel `ecpay_installment_N`, with fees recorded.
- 現金分期 (Pay4U / 無卡分期, channel `pay4u`): ZERO records exist — either unused or purchases via that flow aren't being created. Flag this if asked about pay4u coverage.
- A chunk of completed purchases have NULL `payment_channel` (direct Stripe/Airwallex checkout) and 0 recorded fee.

**Why:** the existing `/admin/finance/summary` endpoint sidesteps all this by applying a flat 6% "Stripe fee" to ALL auto income, which is wrong per-channel. The channel-pnl endpoint instead uses recorded values + per-channel estimate fallback.
