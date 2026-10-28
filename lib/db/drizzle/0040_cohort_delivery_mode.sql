ALTER TABLE physical_cohorts
  ADD COLUMN IF NOT EXISTS delivery_mode text NOT NULL DEFAULT 'physical'
  CHECK (delivery_mode IN ('physical', 'live'));
