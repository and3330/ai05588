---
name: Drizzle correlated select expressions
description: Nested SQL in a select projection can lose table qualification.
---
Use explicitly qualified identifiers inside correlated SQL subqueries in a Drizzle select projection.

**Why:** Drizzle's single-table select rendering stripped table prefixes from interpolated column objects inside nested SQL. Inner `id` references then bound to the wrong table, producing integer/text errors or silently incorrect dependency counts.

**How to apply:** keep fixed SQL aliases and qualified columns in nested expressions; bind dynamic values as parameters. Test unrelated records as well as matching records so accidental self-correlation cannot inflate counts.
