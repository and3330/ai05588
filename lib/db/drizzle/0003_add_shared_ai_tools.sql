CREATE TABLE IF NOT EXISTS "shared_ai_tools" (
  "id" serial PRIMARY KEY NOT NULL,
  "creator_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "name" text NOT NULL,
  "description" text NOT NULL,
  "system_prompt" text NOT NULL,
  "fields" jsonb NOT NULL,
  "price_per_use" real NOT NULL DEFAULT 5,
  "status" text NOT NULL DEFAULT 'draft',
  "rejection_reason" text,
  "usage_count" integer NOT NULL DEFAULT 0,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "shared_tool_earnings" (
  "id" serial PRIMARY KEY NOT NULL,
  "tool_id" integer NOT NULL REFERENCES "shared_ai_tools"("id") ON DELETE CASCADE,
  "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "creator_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "total_amount" real NOT NULL,
  "creator_share" real NOT NULL,
  "platform_share" real NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);
