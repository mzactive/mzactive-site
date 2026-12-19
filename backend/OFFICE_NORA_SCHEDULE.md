# Nora Operations: bounded automatic review

Off by default. Neither committed Wrangler environment config sets `OFFICE_NORA_DAILY_REVIEW`. Setting it to exactly `true` in a reviewed environment opts that environment into a single persisted `isak.operations_review.v1` run per Doha date for the existing Operations desk. No permission change, browser, user click, model/provider, outbound mail, or paid service is used by this review. Existing unrelated scheduled routines are unchanged.

- Existing Cloudflare hourly cron: normal tick 07:00 Doha. Allow 08:00 and 09:00 catch-up; no replay of earlier dates and no enqueue at other hours. Stale deliveries aged 3+ hours are ignored; original manual queue recovery still runs. Very late/no deliveries or unresolved active task may mean no result that day.
- Generation is deterministic D1 primary key `office-nora-operations:YYYY-MM-DD` and uses the existing atomic claim. A recorded blocked or completed result is not rerun automatically that day. The owner GET shows `trigger: automatic` or `manual` and persisted state only.
- No migrations. Verify against isolated Preview D1 with synthetic owner and seeded counts on a scheduled tick, no POST/browser, then verify the owner endpoint and duplicate suppression. Disable the flag to stop new automatic tasks; already queued work may still be recovered by the existing queue.
- Unit/integration: `node --test backend/office-desk.test.js`. No direct Cloudflare/production run is part of the branch.
