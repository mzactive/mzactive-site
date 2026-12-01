CREATE TABLE IF NOT EXISTS provider_card_photos (
 provider_id TEXT PRIMARY KEY REFERENCES provider_profiles(id) ON DELETE CASCADE,
 source_updated_at TEXT NOT NULL,
 bytes BLOB NOT NULL,
 created_at TEXT NOT NULL
);
