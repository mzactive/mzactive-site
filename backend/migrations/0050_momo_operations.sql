ALTER TABLE user_notification_preferences ADD COLUMN momo_reminders_enabled INTEGER NOT NULL DEFAULT 1
  CHECK (momo_reminders_enabled IN (0, 1));

-- Keep a single short-lived confirmation per coach. The suggested profile content
-- stays with the coach until confirmed. D1 stores only its digest.
CREATE TABLE momo_profile_confirmations (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  profile_id TEXT NOT NULL REFERENCES provider_profiles(id) ON DELETE CASCADE,
  profile_version TEXT NOT NULL,
  change_digest TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

-- Only newly queued operational emails receive a bounded, idempotent retry.
ALTER TABLE ai_brain_outbox ADD COLUMN retry_until TEXT;
ALTER TABLE ai_brain_outbox ADD COLUMN last_attempt_at TEXT;

CREATE INDEX IF NOT EXISTS idx_coach_notification_outbox_recipient_date
  ON coach_notification_outbox(recipient, created_at);

-- Private, versioned suggestions prepared after inactivity. Only a confirmed
-- owner action copies a suggestion into the existing profile record.
CREATE TABLE momo_prepared_profiles (
  profile_id TEXT PRIMARY KEY REFERENCES provider_profiles(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  profile_version TEXT NOT NULL,
  bio_en TEXT NOT NULL,
  bio_ar TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- NULL uses the account's established public submission. Explicit opt-out
-- always wins, and opt-in still requires public visibility and eligibility.
ALTER TABLE user_notification_preferences ADD COLUMN momo_auto_publish_enabled INTEGER
  CHECK (momo_auto_publish_enabled IN (0, 1));

-- One-time owner opt-in for weekly organic posts. Ads are drafts only.
ALTER TABLE ai_brain_settings ADD COLUMN momo_community_publisher_id TEXT REFERENCES users(id) ON DELETE SET NULL;

-- Admin-targeted requests are delivered to the existing coach account.
CREATE TABLE momo_bio_requests (
  profile_id TEXT PRIMARY KEY REFERENCES provider_profiles(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  requested_by TEXT NOT NULL REFERENCES users(id),
  requested_at TEXT NOT NULL,
  completed_at TEXT
);
