-- Assignment only: this schema never modifies a coach profile, permissions,
-- approval, public visibility, notification preference or email queue.
CREATE TABLE IF NOT EXISTS coach_intake_assignments (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  profile_id TEXT NOT NULL REFERENCES provider_profiles(id) ON DELETE CASCADE,
  desk TEXT NOT NULL CHECK(desk='coaches'),
  assignee TEXT NOT NULL CHECK(assignee='ghanem'),
  source TEXT NOT NULL CHECK(source IN ('coach_signup','coach_application')),
  status TEXT NOT NULL CHECK(status='queued'),
  assigned_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS coach_intake_assignments_recent
  ON coach_intake_assignments(assigned_at DESC,user_id DESC);

-- Commits and rolls back with the source row, even if nobody opens Admin.
-- New registrations use the default submitted profile state. Opening a
-- private athlete-to-coach or Admin-created application inserts only a draft.
CREATE TRIGGER IF NOT EXISTS coach_intake_after_signup
AFTER INSERT ON provider_profiles
WHEN NEW.provider_type IN ('coach','bodybuilding_coach')
  AND NEW.submission_state='submitted' AND NEW.status='pending'
BEGIN
  INSERT INTO coach_intake_assignments(user_id,profile_id,desk,assignee,source,status,assigned_at)
  VALUES(NEW.user_id,NEW.id,'coaches','ghanem','coach_signup','queued',NEW.created_at)
  ON CONFLICT(user_id) DO NOTHING;
END;

CREATE TRIGGER IF NOT EXISTS coach_intake_after_first_submission
AFTER UPDATE OF submission_state,submitted_at ON provider_profiles
WHEN NEW.provider_type IN ('coach','bodybuilding_coach')
  AND OLD.submission_state='draft' AND NEW.submission_state='submitted'
  AND OLD.submitted_at IS NULL AND NEW.submitted_at IS NOT NULL
  AND NEW.status IN ('pending','approved')
BEGIN
  INSERT INTO coach_intake_assignments(user_id,profile_id,desk,assignee,source,status,assigned_at)
  VALUES(NEW.user_id,NEW.id,'coaches','ghanem','coach_application','queued',NEW.submitted_at)
  ON CONFLICT(user_id) DO NOTHING;
END;
