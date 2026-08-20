-- Consultation inbox: add scheduling/communication fields to consultation_bookings
-- and create consultation_messages table. All statements are idempotent.

ALTER TABLE consultation_bookings
  ADD COLUMN IF NOT EXISTS official_website_url text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS confirmed_start_at timestamptz,
  ADD COLUMN IF NOT EXISTS confirmed_duration_minutes integer,
  ADD COLUMN IF NOT EXISTS confirmed_timezone text,
  ADD COLUMN IF NOT EXISTS meeting_url text,
  ADD COLUMN IF NOT EXISTS confirmed_by_user_id integer REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS confirmed_at timestamptz,
  ADD COLUMN IF NOT EXISTS communication_status text NOT NULL DEFAULT 'waiting_staff',
  ADD COLUMN IF NOT EXISTS last_student_read_at timestamptz,
  ADD COLUMN IF NOT EXISTS last_staff_read_at timestamptz,
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

CREATE TABLE IF NOT EXISTS consultation_messages (
  id serial PRIMARY KEY,
  booking_id integer NOT NULL REFERENCES consultation_bookings(id) ON DELETE CASCADE,
  sender_user_id integer REFERENCES users(id) ON DELETE SET NULL,
  sender_type text NOT NULL,
  body text NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS consultation_messages_booking_created_idx
  ON consultation_messages (booking_id, created_at);
