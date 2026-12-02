CREATE TABLE IF NOT EXISTS homepage_featured_coaches (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  coach_ids_json TEXT NOT NULL CHECK (json_valid(coach_ids_json) AND json_type(coach_ids_json) = 'array' AND json_array_length(coach_ids_json) <= 4),
  updated_at TEXT NOT NULL
);
