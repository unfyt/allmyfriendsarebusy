-- Cloudflare D1 schema for allmyfriendsarebusy
-- Apply: wrangler d1 execute amfab --file=./schema.sql

CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  dates_json TEXT NOT NULL,
  start_hour INTEGER NOT NULL,
  end_hour INTEGER NOT NULL,
  slot_minutes INTEGER NOT NULL DEFAULT 30,
  availability_mode TEXT NOT NULL DEFAULT 'hours',
  timezone TEXT NOT NULL,
  preferred_window_slots INTEGER,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  locked_slot_index INTEGER,
  locked_at TEXT,
  requires_passphrase INTEGER NOT NULL DEFAULT 0
);

-- Existing D1 databases created before days mode:
-- ALTER TABLE events ADD COLUMN availability_mode TEXT NOT NULL DEFAULT 'hours';

CREATE TABLE IF NOT EXISTS respondents (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  passphrase_hash TEXT NOT NULL DEFAULT '',
  free_bits TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL,
  UNIQUE (event_id, display_name)
);

CREATE INDEX IF NOT EXISTS idx_respondents_event ON respondents(event_id);
CREATE INDEX IF NOT EXISTS idx_events_expires ON events(expires_at);
