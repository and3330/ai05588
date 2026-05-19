-- Add per-plan original price (nullable; falls back to campaign.original_price)
ALTER TABLE crowdfunding_plans
  ADD COLUMN IF NOT EXISTS original_price real;
