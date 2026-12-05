-- Preview audit events record explicit self-consent, not phone ownership or delivery permission.
-- Production intentionally does not enable the preview API or any dispatch.
CREATE TABLE athlete_whatsapp_program_consent_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  athlete_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL CHECK(purpose='whatsapp_training_program_notifications'),
  consent_version TEXT NOT NULL,
  decision TEXT NOT NULL CHECK(decision IN ('granted','revoked')),
  language TEXT NOT NULL CHECK(language IN ('en','ar')),
  recorded_at TEXT NOT NULL
);
CREATE INDEX athlete_whatsapp_program_consent_latest_idx
  ON athlete_whatsapp_program_consent_events(athlete_user_id,purpose,consent_version,id DESC);
