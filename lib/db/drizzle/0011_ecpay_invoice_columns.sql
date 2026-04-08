ALTER TABLE purchases ADD COLUMN IF NOT EXISTS ecpay_invoice_no TEXT;
ALTER TABLE purchases ADD COLUMN IF NOT EXISTS ecpay_invoice_date TEXT;
ALTER TABLE purchases ADD COLUMN IF NOT EXISTS ecpay_invoice_random_number TEXT;
ALTER TABLE purchases ADD COLUMN IF NOT EXISTS ecpay_invoiced_at TIMESTAMP;
ALTER TABLE purchases ADD COLUMN IF NOT EXISTS customer_identifier TEXT;
