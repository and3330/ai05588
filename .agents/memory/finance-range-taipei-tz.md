---
name: Finance date-range & Taipei tz
description: How admin finance endpoints share a date range and why all day-bucketing must use Taipei tz.
---

# Finance date range & Taipei timezone

All `/admin/finance/*` analytical endpoints accept `startDate`/`endDate` (YYYY-MM-DD, Taipei) via the
shared `parseFinanceRange(req)` helper → `{ startStr, endStr, hasRange, inRange }`. Day buckets are
generated with `eachDateStr(start,end)` (capped at 3660 days). The frontend has a single global
`DateRangeBar`; every fetch appends the computed range (including expenses/income list endpoints,
which filter their `date` in JS via `inRange`).

**Why:** 每日訂單 (daily-orders) and 廣告 ROAS (ad-roas) previously disagreed on totals because one
bucketed purchases by UTC date and the other by Taipei date. Any day-bucketing of orders/purchases
MUST use `toTaipeiDate(...)` on both sides or the per-day purchase counts/amounts silently diverge.

**How to apply:** When adding or editing a finance time-series endpoint, bucket dates with
`toTaipeiDate` and reuse `parseFinanceRange` + `eachDateStr` rather than rolling a new date filter.
course-stats/project-pnl deliberately keep their 7d/30d columns relative-to-today (not range-filtered).
The drill-down modal (`/admin/finance/transactions`) reconciles a clicked figure: daily cells filter by
Taipei date + type; course cells filter by project + type=purchase (manual income has no plan code →
UNKNOWN_PROJECT, intentionally excluded from project drills).
