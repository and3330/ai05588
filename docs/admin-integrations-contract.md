# Admin MCP and SellCase interface

New APIs are additive; existing authentication, eWebinar and commerce remain unchanged.
All admin endpoints use existing cookie session. Mutations require same-origin.

## Browser contract

- GET `/api/admin/mcp/apps`: `{ apps: [{ id, clientName, scope, createdAt, revokedAt }], mcpUrl, configured, role }`; own grants only, admin/sub_admin.
- POST `/api/admin/mcp/apps/:id/revoke`: `{ ok: true }`; own grants.
- GET `/api/admin/mcp/drafts`: `{ drafts: [{id, postId, content, createdAt, status}] }`; admin only.
- POST `/api/admin/mcp/drafts/:id/confirm`: `{ok:true, replyId}`; explicit admin confirmation, idempotent.
- GET `/api/admin/mcp/audit`: `{events:[{id,action,outcome,createdAt,userId,clientId}]}`; admin only, last 100; never tool arguments, tokens or PII.
- GET `/api/admin/sellcase`: `{configured, missingSettings: string[], connection: null | {id,webinarId,webinarTitle,registrationUrl,canRegister,status,updatedAt}, message}`; admin only, own connection, no tokens.
- POST `/api/admin/sellcase/connect`: `{authorizationUrl}`; assign location to this URL; also used for reselecting.
- POST `/api/admin/sellcase/refresh`: same response as GET; fail closed on provider failure.
- POST `/api/admin/sellcase/disconnect`: `{ok:true}`; remove tokens and public binding.
- POST `/api/admin/sellcase/publish`: `{ok:true}`; select own connected webinar as the single public staff-course CTA; explicit confirmation needed, no other page touched.
- GET `/api/sellcase/registration`: `{canRegister,registrationUrl: string|null,webinarTitle: string|null,reason: string|null}`; never user or tokens, revalidate before display; unknown/failed provider hides CTA.

## Frontend routes

`/student-portal/admin/integrations` for own authorized applications; admin additionally sees reply drafts, audit and SellCase. Sidebar available admin/sub_admin without broadening other access.
OAuth consent is server rendered at `/oauth/authorize`, uses existing `/student-portal/login?returnTo=...` with same-origin return. No frontend login changes.
SellCase callback redirects to `/student-portal/admin/integrations?sellcase=connected|error`.

StaffWebinarButton consumes public registration API. Pending or disconnected displays reason instead of active button. Once canRegister true, render external HTTPS registration link. No direct widget script loaded.

All visible UI Traditional Chinese; accessible loading/errors/empty states; no tokens in frontend.
