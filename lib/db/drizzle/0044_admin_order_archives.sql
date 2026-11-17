-- Additive administrative visibility metadata; does not alter payment records.
CREATE TABLE IF NOT EXISTS public.admin_order_archives (
  source text NOT NULL,
  record_id integer NOT NULL,
  archived_at timestamptz NOT NULL DEFAULT now(),
  archived_by integer REFERENCES public.users(id) ON DELETE SET NULL,
  PRIMARY KEY (source, record_id)
);
