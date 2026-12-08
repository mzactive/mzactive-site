# Connected Coach Studio programs: release checklist

The account connection replaces the phone only for Coach Studio's connected-athlete flow. Legacy/manual phone paths remain unchanged. Drafts are unassigned; the athlete sees a program only after explicit publication to the original eligible connection. The existing email notification behavior is unchanged; release verification itself must not send real email or programs.

1. Verify the active production Worker ID and inspect D1 schema metadata. Confirm migration 0100 is not already present. No fixtures, contact reads or other migrations on production.
2. Apply only the additive nullable column from 0100, no row backfill. Retain the pre-deploy Worker version and an exact diff of the new content. Verify the Worker bundle already serving production is the expected version; apply only the separate connected-program changes, retaining #210, #221, scheduled handlers and bindings.
3. Verify Worker code/deployment and public read-only health. Only then publish updated Pages. Verify exact frontend asset. Real send behavior is verified in synthetic SQLite + intercepted browsers, not by publishing to a real athlete.
4. Before UI activation the old Worker can be restored only if a narrow aggregate confirms there are no bound program rows. After activation, do not restore an unguarded Worker: revert the UI if necessary while retaining recipient and external-send guards on existing drafts, then roll forward. Leave the additive column intact.
