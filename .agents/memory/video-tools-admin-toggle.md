---
name: Video course tools admin parity
description: VIDEO_COURSE_TOOLS must be treated as built-in tools across all admin + student tool endpoints, or admin toggles/overrides silently don't apply to them.
---

VIDEO_COURSE_TOOLS are a separate registry from AI_TOOLS. Any feature that
operates on "built-in" tools (admin all-tools list/toggle/detail/prompt/reset,
plus student `/ai-tools/available` and `resolveToolForUser` override handling)
must check BOTH `AI_TOOLS` and `VIDEO_COURSE_TOOLS` (use `getVideoToolById` for
lookups), otherwise the operation silently skips every video tool.

**Why:** video tools were originally only wired into the student `available`
list (course-gated) and had no admin management path. The shared
`aiToolOverridesTable` is keyed by toolId and works for any tool, but the code
gated each operation behind `AI_TOOLS.some(...)` only, so overrides for video
tools were never created, listed, or enforced.

**How to apply:** when touching tool visibility/prompt/override logic, treat the
two registries as one logical built-in set. Enforce the enabled override in
`resolveToolForUser` (generation path) AND the `available` endpoint (listing
path) — hiding from the list alone does not block generation.
