-- Cloudflare D1 schema for allmyfriendsarebusy
-- Apply: wrangler d1 execute amfab --file=./schema.sql

CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  short_code TEXT NOT NULL,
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

-- Existing D1 databases created before join-by-code:
-- ALTER TABLE events ADD COLUMN short_code TEXT;
-- UPDATE events SET short_code = lower(substr(hex(randomblob(4)), 1, 6)) WHERE short_code IS NULL OR short_code = '';
-- CREATE UNIQUE INDEX IF NOT EXISTS idx_events_short_code ON events(short_code);

CREATE TABLE IF NOT EXISTS respondents (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  passphrase_hash TEXT NOT NULL DEFAULT '',
  free_bits TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL,
  UNIQUE (event_id, display_name)
);

-- Invite tokens bound to hang + normalized name + E.164 phone (phone never in URL).
CREATE TABLE IF NOT EXISTS invites (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  token TEXT NOT NULL,
  display_name TEXT NOT NULL,
  phone_e164 TEXT NOT NULL,
  consent INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'created',
  created_at TEXT NOT NULL
);

-- Scaffolding for ≤3 SMS per phone+event (invite / nudge / locked) + daily caps later.
CREATE TABLE IF NOT EXISTS sms_send_log (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  phone_e164 TEXT NOT NULL,
  kind TEXT NOT NULL,
  invite_id TEXT REFERENCES invites(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_events_short_code ON events(short_code);
CREATE INDEX IF NOT EXISTS idx_respondents_event ON respondents(event_id);
CREATE INDEX IF NOT EXISTS idx_events_expires ON events(expires_at);
CREATE UNIQUE INDEX IF NOT EXISTS idx_invites_token ON invites(token);
CREATE INDEX IF NOT EXISTS idx_invites_event ON invites(event_id);
CREATE INDEX IF NOT EXISTS idx_invites_phone_event ON invites(phone_e164, event_id);
CREATE INDEX IF NOT EXISTS idx_sms_phone_event ON sms_send_log(phone_e164, event_id);
CREATE INDEX IF NOT EXISTS idx_sms_created ON sms_send_log(created_at);

-- STOP / opt-out numbers (Twilio inbound webhook).
CREATE TABLE IF NOT EXISTS sms_opt_outs (
  phone_e164 TEXT PRIMARY KEY,
  created_at TEXT NOT NULL
);

-- Existing D1 databases created before invites:
-- See migrations/002_invites.sql
-- Existing D1 databases created before STOP handling:
-- See migrations/003_sms_opt_outs.sql
