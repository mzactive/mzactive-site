-- Coach-only planning dates; these do not schedule or send anything.
CREATE TABLE IF NOT EXISTS coach_week_deadlines (
  coach_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  connection_id TEXT NOT NULL REFERENCES coach_connections(id) ON DELETE CASCADE,
  week_start TEXT NOT NULL,
  due_date TEXT,
  revision INTEGER NOT NULL CHECK(revision >= 1),
  updated_at TEXT NOT NULL,
  PRIMARY KEY (coach_user_id,connection_id,week_start)
);
