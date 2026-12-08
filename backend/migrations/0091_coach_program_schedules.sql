-- Isolated schedule preparation; no migration of, or automatic action on, existing programs.
CREATE TABLE coach_program_schedules (
  id TEXT PRIMARY KEY NOT NULL,
  program_id TEXT NOT NULL REFERENCES athlete_programs_v2(id) ON DELETE CASCADE,
  coach_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  athlete_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK(channel='email'),
  scheduled_for TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('prepared','cancelled')),
  reviewed_program_updated_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  cancelled_at TEXT,
  CHECK(coach_user_id<>athlete_user_id),
  CHECK((status='prepared' AND cancelled_at IS NULL) OR (status='cancelled' AND cancelled_at IS NOT NULL))
);
CREATE UNIQUE INDEX coach_program_one_prepared_schedule_idx ON coach_program_schedules(program_id) WHERE status='prepared';
CREATE INDEX coach_program_schedules_listing_idx ON coach_program_schedules(coach_user_id,status,scheduled_for);
