import { pgTable, text, serial, integer, timestamp } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

// 補助申辦資料：學員在「台灣企業轉型輔助」頁面研判符合資格後，依三步驟流程
// 送出的申辦資料。smebiz 註冊密碼以對稱加密儲存（smebiz_password_enc），
// 不可明文落地，僅後台管理員可解密檢視，供小幫手後續跟進與核銷。
export const subsidyApplicationsTable = pgTable("subsidy_applications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  taxId: text("tax_id").notNull(),
  companyName: text("company_name"),
  // 研判到的行業別字串（例如「服務業」「製造業」或「服務業、製造業」）。
  category: text("category").notNull().default(""),
  // smebiz 註冊密碼，AES-256-GCM 加密後的 payload。
  smebizPasswordEnc: text("smebiz_password_enc").notNull(),
  status: text("status", {
    enum: ["submitted", "processing", "completed", "cancelled"],
  })
    .notNull()
    .default("submitted"),
  note: text("note"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type SubsidyApplication = typeof subsidyApplicationsTable.$inferSelect;
