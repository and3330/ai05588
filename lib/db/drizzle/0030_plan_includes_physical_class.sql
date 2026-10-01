-- Additive development schema change; production schema is applied by Publish.
ALTER TABLE product_plans
  ADD COLUMN IF NOT EXISTS includes_physical_class boolean NOT NULL DEFAULT false;