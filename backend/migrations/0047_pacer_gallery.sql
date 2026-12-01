CREATE TABLE IF NOT EXISTS pacer_gallery (
  pacer_id TEXT NOT NULL REFERENCES pacer_profiles(id) ON DELETE CASCADE,
  slot INTEGER NOT NULL CHECK(slot BETWEEN 1 AND 6),
  photo_bytes BLOB NOT NULL,
  content_type TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (pacer_id, slot)
);
