---
name: lib/db composite declarations
description: Why editing lib/db schema enums can fail api-server typecheck until declarations are rebuilt
---

`lib/db` (@workspace/db) is a TypeScript composite project
(`composite: true`, `emitDeclarationOnly`, `outDir: dist`). Consuming packages
like `artifacts/api-server` typecheck against the emitted `lib/db/dist/*.d.ts`
declarations, NOT the live source — even though the package `exports` map points
runtime at `./src/index.ts`.

**Why:** After adding a value to a TS string-enum array in lib/db schema (e.g.
`COURSE_GRANT_SOURCES`), api-server typecheck still failed with the OLD union
because `dist` held stale declarations. The enum column is `text(... {enum})`
(TS-level only), so the change needs NO database migration — only a declaration
rebuild.

**How to apply:** After editing lib/db schema types, rebuild declarations with
`npx tsc -p lib/db/tsconfig.json` before relying on downstream typechecks.
