CREATE TABLE IF NOT EXISTS "announcements" (
  "id" serial PRIMARY KEY,
  "title" text NOT NULL,
  "content" text NOT NULL,
  "pinned" boolean NOT NULL DEFAULT false,
  "published" boolean NOT NULL DEFAULT true,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "resources" (
  "id" serial PRIMARY KEY,
  "title" text NOT NULL,
  "description" text,
  "category" text NOT NULL DEFAULT 'file',
  "file_url" text,
  "file_name" text,
  "file_size" integer,
  "external_url" text,
  "credit_cost" real NOT NULL DEFAULT 0,
  "download_count" integer NOT NULL DEFAULT 0,
  "published" boolean NOT NULL DEFAULT true,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);
