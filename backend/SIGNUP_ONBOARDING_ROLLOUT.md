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
