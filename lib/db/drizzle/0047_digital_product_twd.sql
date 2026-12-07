-- Additive only. Existing USD orders and product statuses are unchanged.
BEGIN;
ALTER TABLE digital_products ADD COLUMN IF NOT EXISTS price_twd integer;
ALTER TABLE digital_purchases ADD COLUMN IF NOT EXISTS price_twd integer;
UPDATE digital_products SET price_twd = 890 WHERE slug = 'ai-employee-pack-basic' AND price_twd IS NULL;
UPDATE digital_products SET price_twd = 1980 WHERE slug = 'ai-employee-pack-advanced' AND price_twd IS NULL;
COMMIT;
