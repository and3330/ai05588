-- Tag each expense with the crowdfunding campaign (project) it belongs to,
-- so admin can produce per-course P&L. NULL means "shared / common cost"
-- and will be allocated by revenue ratio when computing per-project profit.
-- Stored as plain text (not a FK) so deleting/renaming a campaign never
-- orphans expense rows.
ALTER TABLE expenses ADD COLUMN IF NOT EXISTS project_code TEXT;

CREATE INDEX IF NOT EXISTS idx_expenses_project_code
  ON expenses (project_code)
  WHERE project_code IS NOT NULL;
