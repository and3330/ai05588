CREATE TABLE IF NOT EXISTS "invoices" (
  "id" SERIAL PRIMARY KEY,
  "invoice_no" TEXT NOT NULL,
  "invoice_date" TEXT,
  "random_number" TEXT,
  "buyer_name" TEXT,
  "buyer_email" TEXT,
  "buyer_identifier" TEXT,
  "item_name" TEXT NOT NULL,
  "amount" INTEGER NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'TWD',
  "source" TEXT NOT NULL DEFAULT 'manual',
  "purchase_id" INTEGER,
  "note" TEXT,
  "created_at" TIMESTAMP DEFAULT NOW() NOT NULL
);
