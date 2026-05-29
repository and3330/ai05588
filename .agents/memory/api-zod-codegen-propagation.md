---
name: api-zod codegen propagation & dist rebuild
description: How regenerated api-zod types reach api-server, and the duplicate-export trap when rebuilding its dist
---

After running `pnpm --filter @workspace/api-spec run codegen`, regenerated zod
schemas/types do NOT automatically reach api-server's typecheck. api-server reads
`@workspace/api-zod` via its **built `dist/*.d.ts`** (TypeScript project-reference
redirect), not the source — even though `package.json` `exports` points at
`./src/index.ts`. So you must rebuild the lib: `pnpm --filter @workspace/api-zod exec tsc -b`.

**Trap:** that `tsc -b` fails with TS2308 "Module ./generated/api has already
exported a member named X" for request-body names that orval emits as BOTH a zod
schema (value) in `generated/api.ts` AND a TS type in `generated/types/`. Same name,
two `export *` in `src/index.ts` → ambiguity.

**Fix (in hand-written `src/index.ts`, survives codegen):** keep both
`export *` lines, then add an explicit `export { ...colliding names... } from "./generated/api";`
The explicit re-export overrides the star ambiguity; the zod schema (value) is the
source of truth. Compute the full collision set programmatically (intersection of
`export const` names in `api.ts` with exported names in `types/`) — don't fix them
one-at-a-time. As of this writing the set was: CreateOpenaiConversationBody,
GenerateAiToolBody, ReorderAdminContentsBody, SendOpenaiMessageBody.

**Why:** the prebuilt `dist` predated those operations being added to the spec, so
the rebuild had silently been broken; the app still ran because dev runs via `tsx`
(no typecheck).
