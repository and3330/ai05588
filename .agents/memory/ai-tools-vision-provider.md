---
name: AI tools vision provider split
description: /ai-tools/generate uses two LLM providers — ARK for text-only, Claude for image input — so provider availability checks must be branch-specific.
---

`/ai-tools/generate` streams from two different providers depending on input:
- text-only → ARK (Doubao/BytePlus, `ark-client.ts`)
- image input (useVision) → Claude vision (`anthropic-client.ts`, via Replit AI
  Integrations proxy env vars `AI_INTEGRATIONS_ANTHROPIC_BASE_URL/API_KEY`)

**Why:** the default ARK endpoint was unreliable for image-to-prompt tools and
returned "AI 生成失敗" on image input; the user chose Claude for recognition.

**How to apply:** never gate the whole route on a single provider's key. Check
only the provider that will handle the request (Anthropic vars when useVision,
ARK key otherwise), and reserve credits only after that check passes. Both paths
emit the same SSE shape (`{content}` deltas, `{done,...}` end, `{error}` on fail)
and feed the same calculateCredits/settleCredits billing from token usage —
Claude usage comes from `await stream.finalMessage().usage`
(input_tokens/output_tokens). Image data URLs must be split into Anthropic
base64 image blocks; only jpeg/png/gif/webp are accepted.
