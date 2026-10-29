import { pgTable, text, integer, serial, timestamp, jsonb, boolean } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

const time = (name: string) => timestamp(name, { withTimezone: true });
export const mcpClientsTable = pgTable("mcp_clients", {
  id: text("id").primaryKey(), name: text("name").notNull(),
  redirectUris: jsonb("redirect_uris").$type<string[]>().notNull(),
  tokenEndpointAuthMethod: text("token_endpoint_auth_method").notNull().default("none"),
  clientSecretHash: text("client_secret_hash"),
  createdAt: time("created_at").defaultNow().notNull(),
});
export const mcpGrantsTable = pgTable("mcp_grants", {
  id: text("id").primaryKey(), clientId: text("client_id").notNull().references(() => mcpClientsTable.id),
  userId: integer("user_id").notNull().references(() => usersTable.id),
  scope: text("scope").notNull(), createdAt: time("created_at").defaultNow().notNull(), revokedAt: time("revoked_at"),
});
export const mcpCodesTable = pgTable("mcp_codes", {
  hash: text("hash").primaryKey(), grantId: text("grant_id").notNull().references(() => mcpGrantsTable.id),
  redirectUri: text("redirect_uri").notNull(), challenge: text("challenge").notNull(), resource: text("resource").notNull(),
  expiresAt: time("expires_at").notNull(),
});
export const mcpTokensTable = pgTable("mcp_tokens", {
  hash: text("hash").primaryKey(), grantId: text("grant_id").notNull().references(() => mcpGrantsTable.id),
  kind: text("kind").notNull(), expiresAt: time("expires_at").notNull(), usedAt: time("used_at"),
});
export const integrationAuditTable = pgTable("integration_audit", {
  id: serial("id").primaryKey(), userId: integer("user_id"), clientId: text("client_id"),
  action: text("action").notNull(), outcome: text("outcome").notNull(),
  createdAt: time("created_at").defaultNow().notNull(),
});
export const mcpForumDraftsTable = pgTable("mcp_forum_drafts", {
  id: text("id").primaryKey(), postId: integer("post_id").notNull(), userId: integer("user_id").notNull().references(() => usersTable.id),
  clientId: text("client_id").notNull(), content: text("content").notNull(),
  status: text("status").notNull().default("draft"), replyId: integer("reply_id"),
  createdAt: time("created_at").defaultNow().notNull(), confirmedBy: integer("confirmed_by"),
});
export const integrationRateLimitsTable = pgTable("integration_rate_limits", {
  key: text("key").primaryKey(), count: integer("count").notNull(), expiresAt: time("expires_at").notNull(),
});
export const sellcaseConnectionsTable = pgTable("sellcase_connections", {
  id: text("id").primaryKey(), userId: integer("user_id").notNull().unique().references(() => usersTable.id),
  sellcaseUserId: text("sellcase_user_id").notNull(), accessToken: text("access_token").notNull(),
  refreshToken: text("refresh_token").notNull(), tokenExpiresAt: time("token_expires_at").notNull(),
  webinarId: text("webinar_id").notNull(), webinarTitle: text("webinar_title").notNull(),
  registrationUrl: text("registration_url"), canRegister: boolean("can_register").default(false).notNull(),
  status: text("status").notNull(), reason: text("reason"),
  updatedAt: time("updated_at").defaultNow().notNull(),
});
export const integrationOAuthStatesTable = pgTable("integration_oauth_states", {
  hash: text("hash").primaryKey(), userId: integer("user_id").notNull().references(() => usersTable.id),
  verifier: text("verifier").notNull(), expiresAt: time("expires_at").notNull(),
});
export const integrationSettingsTable = pgTable("integration_settings", {
  key: text("key").primaryKey(), value: text("value").notNull(),
});
