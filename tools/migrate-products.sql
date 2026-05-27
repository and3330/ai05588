-- Task #42 migration: crowdfunding_* -> products / product_plans, add sales_pages
-- Idempotent: safe to re-run.
BEGIN;

-- 1. Rename crowdfunding_campaigns -> products (preserves data, FK names auto-adjusted)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'crowdfunding_campaigns')
     AND NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'products') THEN
    ALTER TABLE crowdfunding_campaigns RENAME TO products;
  END IF;
END $$;

-- 2. Rename crowdfunding_plans -> product_plans
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'crowdfunding_plans')
     AND NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'product_plans') THEN
    ALTER TABLE crowdfunding_plans RENAME TO product_plans;
  END IF;
END $$;

-- 3. Rename campaign_id -> product_id on product_plans
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_name = 'product_plans' AND column_name = 'campaign_id') THEN
    ALTER TABLE product_plans RENAME COLUMN campaign_id TO product_id;
  END IF;
END $$;

-- 4. Add brand_color column to products
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'products') THEN
    ALTER TABLE products ADD COLUMN IF NOT EXISTS brand_color text;
  END IF;
END $$;

-- 5. Rename crowdfunding_plan_code -> plan_code on orders & purchases
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_name = 'orders' AND column_name = 'crowdfunding_plan_code') THEN
    ALTER TABLE orders RENAME COLUMN crowdfunding_plan_code TO plan_code;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_name = 'purchases' AND column_name = 'crowdfunding_plan_code') THEN
    ALTER TABLE purchases RENAME COLUMN crowdfunding_plan_code TO plan_code;
  END IF;
END $$;

-- 6. Create sales_pages table
CREATE TABLE IF NOT EXISTS sales_pages (
  id serial PRIMARY KEY,
  path text NOT NULL UNIQUE,
  label text NOT NULL,
  product_id integer REFERENCES products(id) ON DELETE SET NULL,
  default_plan_code text,
  notes text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sales_pages_path_idx ON sales_pages(path);

-- 7. Seed 6 sales pages (idempotent via ON CONFLICT)
-- Resolve product ids by slug; null-safe if products not yet seeded.
INSERT INTO sales_pages (path, label, product_id, default_plan_code, notes, is_active)
SELECT v.path, v.label,
       (SELECT id FROM products WHERE slug = v.product_slug),
       v.default_plan_code, v.notes, true
FROM (VALUES
  ('/',               'AI 創業家｜首頁',              'vibecoding', NULL,                '主站首頁（hardcoded NT$7,980）'),
  ('/buy',            'AI 創業家｜直購頁',            'vibecoding', NULL,                '直購頁（hardcoded NT$7,980）'),
  ('/vsl',            'AI 創業家｜VSL 短銷頁',         'vibecoding', NULL,                'VSL 短銷頁（hardcoded NT$5,999）'),
  ('/course/ai-video','AI 商業影音實戰｜課程銷售頁',   'ai-video',   'ai-video-bundle',   '募資銷售頁（讀 DB 方案）'),
  ('/global',         'Nocoding AI University｜全球版', 'vibecoding', 'global-full',       '海外版（USD 結帳）'),
  ('/ai-upgrade',     'AI 升級評估｜分析頁',           'vibecoding', NULL,                '評估漏斗，無直接結帳')
) AS v(path, label, product_slug, default_plan_code, notes)
ON CONFLICT (path) DO NOTHING;

COMMIT;
