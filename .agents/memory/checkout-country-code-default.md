---
name: Checkout phone country-code default
description: Why HK buyers were mis-tagged 台灣 and how country detection depends on the checkout dropdown
---

# Checkout phone country-code drives region detection

The buyer's `country` is derived purely from the phone's `+` prefix
(`detectCountryFromPhone` in api-server `lib/phone-country.ts`), set at checkout
in stripe.ts / airwallexWebhookHandler / admin.ts and read by admin region-stats.

**The detection logic is correct.** The failure was at INPUT: the seminar-landing
checkout pages (`Checkout.tsx`, `CourseCheckout.tsx`) built `fullPhone =
countryCode + phone` with the country-code `<select>` defaulting to `"+886"`. HK
buyers who didn't switch the dropdown had phones saved as `+886...`, so they were
classified 台灣.

**Fix / rule:** the country-code selector must NOT silently default to a single
market. Default it to `""` with a disabled placeholder and make selection
required (added `!countryCode` to the validation that gates the payment modal —
all payment methods flow through that one gate).

**Why:** a `+886`-prefixed phone is indistinguishable from a real TW number, so
mis-saved HK records CANNOT be auto-recovered. Only the admin manual "設定地區"
override (admin.ts updates users.country) can fix historical rows.
