---
name: AI upgrade industry analyzer (seminar-landing)
description: /ai-upgrade/analyze returns a single big JSON consumed 1:1 by AiUpgrade.tsx; backend validation and the frontend interface must change together.
---

The seminar-landing "AI 產業轉型分析" page (`pages/AiUpgrade.tsx`) posts a free-text
industry to `POST /api/ai-upgrade/analyze` (api-server `routes/ai-upgrade.ts`,
ARK/Doubao chat, returns one strict JSON object). The route hard-validates required
fields and returns 500 "AI 回應格式不完整" if any are missing.

**Why:** the JSON shape is a tight contract — the route's prompt schema, its
validation block, and the `AnalysisResult` TypeScript interface in AiUpgrade.tsx
are three copies of the same shape. Adding/removing a field means editing all
three, or you get either spurious 500s or blank UI.

**How to apply:**
- When adding a sub-object, validate only presence + non-empty arrays (not every
  nested key) to avoid false 500s; make truly optional fields (e.g. headline,
  note) optional in both validation and the TS interface with UI fallbacks.
- Content policy: rule 6 globally forbids fabricated outcome numbers (income,
  customer counts, growth %). The revenueBlueprint ("100天賺到100萬拆解書") is the
  one scoped exception — its 100萬 target and product-ladder price tiers are a
  *teaching framework/公式*, allowed, but it must still avoid claiming the user's
  past results and must include a "results vary" disclaimer.

**Output truncation:** the Traditional-Chinese JSON can exceed 8192 output
tokens (finish_reason=length) → truncated JSON → SyntaxError → intermittent
"AI 回應格式錯誤". The ARK endpoint accepts max_tokens=16384; keep both the
initial and retry calls at that budget, and log finish_reason + text length on
every parse failure so truncation vs malformed output is distinguishable.
