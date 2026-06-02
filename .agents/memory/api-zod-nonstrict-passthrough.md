---
name: api-zod non-strict passthrough
description: How to pass request fields that are NOT in the shared api-zod schema without regenerating codegen.
---

The shared `@workspace/api-zod` body schemas are non-strict: `.parse()` silently
**strips** any keys not declared in the schema. So adding a new request field on
the client does NOT make it appear in `parsed.data` — it vanishes.

**Rule:** to accept a field the shared schema doesn't declare (e.g. `images` for
vision tools on `GenerateAiToolBody`), read it from the **raw `req.body`**, not
from the zod-parsed object. Validate/shape it manually.

**Why:** lets you extend an endpoint's payload without touching api-zod + running
codegen + rebuilding its dist (a slow, multi-package propagation — see
api-zod-codegen-propagation.md). Good for optional, endpoint-local extras.

**How to apply:** keep the schema validating the core required fields; cast
`req.body` to read the extra key, then defensively validate it server-side
(type-guard, regex, length/count caps). For base64 image data URLs, validate
`/^data:image\/[a-zA-Z0-9.+-]+;base64,/` and cap the count before sending to ARK
as `image_url` content parts.
