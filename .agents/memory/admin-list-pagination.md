---
name: Admin list pagination boundaries
description: Server-side paging must not silently change search, selection, or financial scope.
---
Admin user/order list searches must cover all records before pagination; course-rights/progress hydration must be limited to returned users.

**Why:** the owner reports the browser freezing when entire student and order lists are loaded. Hiding rows after downloading everything does not solve it.

**How to apply:** keep batch selections page-local and clear them on filter/page changes. Label page-only financial summaries and exports explicitly; never present page sums as whole-business totals. Keep legacy array consumers compatible until deliberately migrated, rather than silently truncating unrelated pickers.
