-- STOP / opt-out list for Twilio inbound webhook.
-- Apply: wrangler d1 execute amfab --remote --file=./migrations/003_sms_opt_outs.sql
-- Safe to re-run (IF NOT EXISTS).

CREATE TABLE IF NOT EXISTS sms_opt_outs (
  phone_e164 TEXT PRIMARY KEY,
  created_at TEXT NOT NULL
);
