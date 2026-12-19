---
name: Production CHECK constraint synchronization
description: Republishing is not proof that voucher-related CHECK changes reached production.
---
Production voucher redemption still rejected zero-cost admin grants after publication was recommended; direct read-only inspection showed old CHECK constraints while development and schema source already allowed these grants.

**Why:** a successful code publication does not establish that existing CHECK constraint changes migrated. Do not repeatedly promise republishing alone fixes this class of failure.

**How to apply:** compare production pg_constraint definitions with development after publication. If unchanged, investigate the publishing database migration review or platform support rather than altering fulfillment amounts or using runtime DDL. Preserve unredeemed vouchers and historical orders.

Same failure class seen for an added column: a PR adding `newsletter_campaigns.target_course_ids` existed in development, the app was published, yet production still lacked the column. The API returned 500 and the admin page went blank because the client mapped over the error object.

**How to apply (columns):** after publishing any schema change, read-only check `information_schema.columns` in production; admin list pages must treat non-array/non-ok responses as an explicit error state.
