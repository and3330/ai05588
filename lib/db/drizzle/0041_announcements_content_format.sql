-- Rollback (loses format metadata): ALTER TABLE public.announcements DROP COLUMN content_format;
ALTER TABLE public.announcements ADD COLUMN IF NOT EXISTS content_format text NOT NULL DEFAULT 'text';
