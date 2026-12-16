-- Existing athletes who opt into coach onboarding keep athlete access.
ALTER TABLE provider_profiles ADD COLUMN retains_athlete_workspace INTEGER NOT NULL DEFAULT 0 CHECK (retains_athlete_workspace IN (0,1));
