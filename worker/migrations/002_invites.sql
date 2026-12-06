-- Invite base + SMS send scaffolding (≤3 texts per phone+event).
-- Apply: wrangler d1 execute amfab --remote --file=./migrations/002_invites.sql
-- Safe to re-run (IF NOT EXISTS).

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

CREATE UNIQUE INDEX IF NOT EXISTS idx_invites_token ON invites(token);
CREATE INDEX IF NOT EXISTS idx_invites_event ON invites(event_id);
CREATE INDEX IF NOT EXISTS idx_invites_phone_event ON invites(phone_e164, event_id);

-- Log every attempted / future SMS send for invite | nudge | locked caps.
CREATE TABLE IF NOT EXISTS sms_send_log (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  phone_e164 TEXT NOT NULL,
  kind TEXT NOT NULL,
  invite_id TEXT REFERENCES invites(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sms_phone_event ON sms_send_log(phone_e164, event_id);
CREATE INDEX IF NOT EXISTS idx_sms_created ON sms_send_log(created_at);
