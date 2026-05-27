-- Per-plan welcome email templates.

CREATE TABLE IF NOT EXISTS email_templates (
  id serial PRIMARY KEY,
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  subject text NOT NULL,
  html_body text NOT NULL,
  description text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);

ALTER TABLE product_plans
  ADD COLUMN IF NOT EXISTS welcome_email_template_code text;
