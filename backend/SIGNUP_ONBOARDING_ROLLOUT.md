# Arabic signup receipts: rollout checklist

The feature is off by default. The combined release requires D1 migration 0103
for shared athlete/coach access, applied before Worker deployment. No new mail
provider, sender change, backfill, or per-message owner approval is required. The welcome receipt does not
approve, publish, or grant a role. Existing approval email and administrator
summaries are separate. Later profile reminders omit the welcome introduction
when the signup receipt was already sent.

1. Run `node --test backend/signup-onboarding-email.test.js` (Node 22+). The
   suite uses an in-memory database and intercepts every outbound request.
2. In an authorized preview, confirm the existing Resend configuration
   (`EMAIL_FROM` must be the already verified sender and `RESEND_API_KEY` an
   existing valid secret). Then opt in with `SIGNUP_ONBOARDING_EMAILS=true`.
   Do not add or switch senders for this rollout.
3. Verify controlled athlete, coach and pacer preview fixtures against the
   mocked transport first. If an authorized delivery smoke test is later
   requested, use only test addresses controlled by the owner, never existing
   users. Confirm one row per fixture and role in `coach_notification_outbox`
   (event keys start with `momo-signup-profile/`) and the correct Arabic role,
   destination and stable Resend idempotency key. `sent` means Resend accepted
   the message, not inbox delivery.
4. With owner-approved Cloudflare deployment, enable the same flag on production
   after verifying the preview. New signups atomically save the text alongside
   account or profile creation before automatic sending. Retried sends use the
   same key for at most 23 hours within Resend's 24-hour deduplication window.
   Check aggregate pending, sent and failed counts by event prefix; do not
   expose recipient rows in reports. Disabling the flag stops new receipts and
   retries; no historic signups are backfilled.

Signup validates address format but does not prove mailbox ownership. These
receipts contain no submitted name, profile information, token or password.
Treat separate verification and personalized greetings as a future opt-in
improvement. The signed-in athlete-to-coach self-service route saves its coach receipt
atomically with the private draft. Staff-created drafts and historic accounts are
not enrolled automatically; this avoids sending role receipts for actions the
recipient did not perform, including any manual communication already made.

## Staged production activation

1. Confirm authorization for the exact complete candidate and email rollout.
   In a clean checkout at its full SHA, run `npm run deploy:production` from
   `backend/` with `MZACTIVE_PRODUCTION_RELEASE=approved` and the actual
   `MZACTIVE_PRODUCTION_COMMIT`. This is a check only. Verify the authenticated
   Wrangler account owns the existing Worker and dedicated D1 instance. Record
   the last good deployment.
2. Use Wrangler's remote D1 migration listing for binding `DB` and the
   committed production config. If anything besides
   `0103_shared_coach_athlete_workspace.sql` is pending, stop and reconcile.
   Apply only when the listing contains precisely the authorized migration,
   then verify the ledger and `retains_athlete_workspace` column. If already
   present, verify and do not reapply. This additive column can remain on
   application rollback.
3. Re-run the preflight and deploy the approved Worker before the frontend.
   Preserve existing dashboard variables (Wrangler `--keep-vars`), secrets,
   verified sender, database binding, and scheduled trigger. Do not rotate or
   replace credentials for this release.
4. For the first mail smoke, set `SIGNUP_ONBOARDING_EMAILS=true` and
   `SIGNUP_ONBOARDING_TEST_EMAIL` to the approved owner-controlled alias as a
   private runtime setting, never in Git. Only that normalized canonical
   address can queue or receive mail during the test. Other registrations
   still succeed without a receipt and are not backfilled. Invalid canary
   values fail closed. Confirm one Arabic receipt arrived, with the correct
   role, and that replay produces no second event or email. Do not send a
   smoke message to any athlete, coach, or pacer using a non-owner address.
   After a successful test, remove the canary setting entirely (not empty)
   only if the owner approved opening automatic mail to new users.
5. Publish the identical approved frontend only after Worker and binding
   checks pass. Verify owner login, athlete and coach workspace switches,
   private coach draft status, and pacer navigation. Use aggregate outbox
   counts only. For mail issues disable the rollout flag first; roll back the
   Worker or frontend to their verified last good release if needed.
