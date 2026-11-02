---
name: Production CHECK constraint synchronization
description: Republishing is not proof that voucher-related CHECK changes reached production.
---
Production voucher redemption still rejected zero-cost admin grants after publication was recommended; direct read-only inspection showed old CHECK constraints while development and schema source already allowed these grants.

**Why:** a successful code publication does not establish that existing CHECK constraint changes migrated. Do not repeatedly promise republishing alone fixes this class of failure.

**How to apply:** compare production pg_constraint definitions with development after publication. If unchanged, investigate the publishing database migration review or platform support rather than altering fulfillment amounts or using runtime DDL. Preserve unredeemed vouchers and historical orders.
