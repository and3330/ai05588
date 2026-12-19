import { pgTable, text, timestamp, varchar } from "drizzle-orm/pg-core";
export const sellcaseHandoffsTable = pgTable("sellcase_handoffs", {
  digest: text("digest").primaryKey(),
  ownerHash: text("owner_hash").notNull(),
  state: text("state").notNull(),
  encryptedResult: text("encrypted_result"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  // Ad attribution at registration (drizzle/0051). Cleaned by the API; all optional.
  utmSource: varchar("utm_source", { length: 255 }),
  utmMedium: varchar("utm_medium", { length: 255 }),
  utmCampaign: varchar("utm_campaign", { length: 255 }),
  utmContent: varchar("utm_content", { length: 255 }),
  utmTerm: varchar("utm_term", { length: 255 }),
  fbclid: varchar("fbclid", { length: 255 }),
  fbc: varchar("fbc", { length: 255 }),
  fbp: varchar("fbp", { length: 255 }),
});
