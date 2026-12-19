import { pgTable, text, serial, integer, timestamp, boolean, jsonb, uniqueIndex } from "drizzle-orm/pg-core";

export const newsletterSubscribersTable = pgTable("newsletter_subscribers", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name"),
  tags: text("tags").array().default([]),
  status: text("status", { enum: ["subscribed", "unsubscribed", "bounced"] }).notNull().default("subscribed"),
  source: text("source"),
  userId: integer("user_id"),
  metadata: jsonb("metadata"),
  subscribedAt: timestamp("subscribed_at").defaultNow().notNull(),
  unsubscribedAt: timestamp("unsubscribed_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const newsletterCampaignsTable = pgTable("newsletter_campaigns", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  subject: text("subject").notNull(),
  fromName: text("from_name").notNull().default("AI大學|AI University"),
  fromEmail: text("from_email").notNull().default("onboarding@resend.dev"),
  replyTo: text("reply_to").default("Service@cms-edu.com"),
  htmlContent: text("html_content").notNull().default(""),
  targetTags: text("target_tags").array().default([]),
  // When set, the campaign goes to the current owners of these courses and the tags are ignored.
  targetCourseIds: integer("target_course_ids").array().default([]),
  status: text("status", { enum: ["draft", "scheduled", "sending", "sent", "failed", "cancelled"] }).notNull().default("draft"),
  scheduledAt: timestamp("scheduled_at"),
  // A scheduled campaign is only sent once an admin has approved it in the back office.
  approvedAt: timestamp("approved_at"),
  approvedBy: integer("approved_by"),
  // "mcp" when an agent drafted or last edited it through MCP.
  draftedBy: text("drafted_by"),
  // Send lease, so only one worker sends a campaign at a time.
  lockedUntil: timestamp("locked_until"),
  sentAt: timestamp("sent_at"),
  totalRecipients: integer("total_recipients").default(0),
  totalSent: integer("total_sent").default(0),
  totalFailed: integer("total_failed").default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const newsletterSendLogsTable = pgTable("newsletter_send_logs", {
  id: serial("id").primaryKey(),
  campaignId: integer("campaign_id").references(() => newsletterCampaignsTable.id, { onDelete: "cascade" }),
  sequenceStepId: integer("sequence_step_id"),
  subscriberId: integer("subscriber_id").references(() => newsletterSubscribersTable.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  status: text("status", { enum: ["sent", "failed", "bounced"] }).notNull(),
  resendId: text("resend_id"),
  errorMessage: text("error_message"),
  sentAt: timestamp("sent_at").defaultNow().notNull(),
});

export const newsletterSequencesTable = pgTable("newsletter_sequences", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  isActive: boolean("is_active").notNull().default(false),
  autoEnroll: boolean("auto_enroll").notNull().default(false),
  autoEnrollTags: text("auto_enroll_tags").array().default([]),
  // Auto-enrolment only takes subscribers created after it was switched on; earlier ones are added by hand.
  autoEnrollSince: timestamp("auto_enroll_since"),
  totalEnrolled: integer("total_enrolled").default(0),
  totalCompleted: integer("total_completed").default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const newsletterSequenceStepsTable = pgTable("newsletter_sequence_steps", {
  id: serial("id").primaryKey(),
  sequenceId: integer("sequence_id").notNull().references(() => newsletterSequencesTable.id, { onDelete: "cascade" }),
  stepOrder: integer("step_order").notNull(),
  delayDays: integer("delay_days").notNull().default(1),
  subject: text("subject").notNull(),
  htmlContent: text("html_content").notNull().default(""),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const newsletterSequenceEnrollmentsTable = pgTable("newsletter_sequence_enrollments", {
  id: serial("id").primaryKey(),
  sequenceId: integer("sequence_id").notNull().references(() => newsletterSequencesTable.id, { onDelete: "cascade" }),
  subscriberId: integer("subscriber_id").notNull().references(() => newsletterSubscribersTable.id, { onDelete: "cascade" }),
  currentStep: integer("current_step").notNull().default(0),
  status: text("status", { enum: ["active", "completed", "paused", "cancelled"] }).notNull().default("active"),
  nextSendAt: timestamp("next_send_at"),
  // Failed tries of the current step; the enrolment is paused after three.
  attempts: integer("attempts").notNull().default(0),
  lastError: text("last_error"),
  startedAt: timestamp("started_at").defaultNow().notNull(),
  completedAt: timestamp("completed_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (t) => ({
  // Nobody is put through the same sequence twice.
  onePerSubscriber: uniqueIndex("newsletter_sequence_enrollment_uniq").on(t.sequenceId, t.subscriberId),
}));
