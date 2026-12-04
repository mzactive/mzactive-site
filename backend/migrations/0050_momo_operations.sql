ALTER TABLE user_notification_preferences ADD COLUMN momo_reminders_enabled INTEGER NOT NULL DEFAULT 1
  CHECK (momo_reminders_enabled IN (0, 1));

-- Keep a single short-lived confirmation per coach. The profile bio text
-- stays with the coach until confirmed. D1 stores only its digest.
CREATE TABLE momo_bio_confirmations (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  profile_id TEXT NOT NULL REFERENCES provider_profiles(id) ON DELETE CASCADE,
  profile_version TEXT NOT NULL,
  bio_digest TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

-- Only newly queued operational emails receive a bounded, idempotent retry.
ALTER TABLE ai_brain_outbox ADD COLUMN retry_until TEXT;
ALTER TABLE ai_brain_outbox ADD COLUMN last_attempt_at TEXT;
