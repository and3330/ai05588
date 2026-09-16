---
name: Seminar count display
description: Approved display offsets versus actual enrollment data
---

The user explicitly approved a checkout display of 200 plus the existing count,
with a target of 100 and the progress bar capped at full, even above 200%.
Do not increase the denominator to make the progress bar look incomplete.

**Why:** the always-full bar is intentional, confirmed after explaining the math.

**How to apply:** keep these display values out of database records and payment
logic. The existing course statistics source counts enrollments, not exclusively
verified paid purchases; do not describe it as an audited buyer count.