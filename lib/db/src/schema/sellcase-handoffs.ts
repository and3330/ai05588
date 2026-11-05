import { pgTable, text, timestamp } from "drizzle-orm/pg-core";
export const sellcaseHandoffsTable = pgTable("sellcase_handoffs", {
  digest: text("digest").primaryKey(),
  ownerHash: text("owner_hash").notNull(),
  state: text("state").notNull(),
  encryptedResult: text("encrypted_result"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});
