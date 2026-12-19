ALTER TABLE disputes
  ADD COLUMN IF NOT EXISTS subject varchar(120),
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE disputes DROP CONSTRAINT IF EXISTS disputes_status_check;
ALTER TABLE disputes ADD CONSTRAINT disputes_status_check CHECK (status IN ('open','under_review','resolved','rejected'));

CREATE TABLE IF NOT EXISTS reliability_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  cycle_id uuid REFERENCES cycles(id),
  event_type varchar(32) NOT NULL CHECK (event_type IN ('on_time_contribution','late_contribution','missed_contribution','dispute_upheld','dispute_rejected')),
  points_delta smallint NOT NULL CHECK (points_delta BETWEEN -30 AND 10),
  explanation varchar(240) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, cycle_id, event_type)
);
CREATE INDEX IF NOT EXISTS reliability_events_user_idx ON reliability_events(user_id,created_at DESC);

CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type varchar(40) NOT NULL,
  title varchar(120) NOT NULL,
  body varchar(500) NOT NULL,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS notifications_user_created_idx ON notifications(user_id,created_at DESC);
