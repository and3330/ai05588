---
name: Payment wallet opt-in
description: Keep generic NewebPay checkout compatible with merchant-enabled services.
---

Generic NewebPay checkout must not automatically enable digital wallets. Wallet methods require explicit selection and verified merchant support.

**Why:** Requesting Apple Pay on a merchant without that service can reject the whole checkout, including customers who intended to pay by ordinary credit card.

**How to apply:** Preserve ordinary credit-card and eligible offline methods for generic checkout. When adding wallet support, verify merchant activation independently; passing callback or mocked gateway tests does not establish activation.
