-- Private athlete-entered sets for one assigned strength session.
CREATE TABLE IF NOT EXISTS athlete_strength_set_logs (
  session_id TEXT NOT NULL REFERENCES athlete_program_sessions_v2(id) ON DELETE CASCADE,
  athlete_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  entries_json TEXT NOT NULL,
  revision INTEGER NOT NULL CHECK(revision >= 1),
  updated_at TEXT NOT NULL,
  PRIMARY KEY (session_id, athlete_user_id)
);
