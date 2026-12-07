-- Bound drafts remain private to the coach until in-app publish revalidates the connection.
ALTER TABLE athlete_programs_v2 ADD COLUMN target_connection_id TEXT;
