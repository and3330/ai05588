-- Track which crowdfunding plan a paid order/purchase belongs to, so
-- historical orders remain correctly attributed when admins edit plan
-- titles or prices. Plan code is intentionally stored as plain text (not
-- a FK) so deactivating or deleting a plan never orphans an order.
ALTER TABLE orders    ADD COLUMN IF NOT EXISTS crowdfunding_plan_code TEXT;
ALTER TABLE purchases ADD COLUMN IF NOT EXISTS crowdfunding_plan_code TEXT;

CREATE INDEX IF NOT EXISTS idx_orders_cf_plan_code_paid
  ON orders (crowdfunding_plan_code)
  WHERE crowdfunding_plan_code IS NOT NULL AND status = 'paid';

CREATE INDEX IF NOT EXISTS idx_purchases_cf_plan_code_completed
  ON purchases (crowdfunding_plan_code)
  WHERE crowdfunding_plan_code IS NOT NULL AND status = 'completed';
