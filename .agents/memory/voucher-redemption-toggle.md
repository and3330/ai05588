---
name: Course voucher pause policy
description: Owner-selected behavior when disabling a course's voucher redemption.
---
Turning off a course's voucher redemption pauses all unused vouchers, including already-issued ones. Turning it on restores redemption; it does not extend expiry, delete vouchers, or cancel existing registrations.

**Why:** the owner explicitly selected “暫停所有選課券兌換”, not just stopping future issuance.

**How to apply:** enforce the course-specific switch server-side for every voucher source. Do not claim this switch fixes production CHECK constraints; those are a separate deployment blocker.
