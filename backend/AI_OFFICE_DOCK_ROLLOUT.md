# Private MZActive AI Office and Mac Dock release

Scope: the combined Office operations read-only preset and direct owner-only Mac entry. This is not a release of the full animated office, coach intake routing, paid advertising, or unattended AI execution.

1. Pin the reviewed full head and require static/backend checks. Run `node --test tests/admin-ai-office.test.cjs tests/office-dock-entry.test.cjs backend/office-desk.test.js`.
2. Validate with isolated current-schema data and synthetic accounts. A super-admin opens `/admin.html?app=office` directly, including after refresh and legitimate sign-in. Anonymous and limited users must not receive an Office result. Merely opening the office must not start work. Run one actual bounded operations preset; verify the persisted result on reopening. Use no external communications or production test records.
3. Preserve the existing Worker bindings, secrets, flags, triggers and last known good version. Release Worker then matching static files; verify the precise URL, auth gate, and freshness. Roll back static entry first, then Worker if needed.
4. At the verified live URL in Safari, use File > Add to Dock with name MZActive AI Office. Launch the standalone window, confirm valid session reuse and secure expiry, quit/reopen and record actual behavior. Do not inject tokens or indicate passwordless cold-launch if it was not verified. No placeholder icon on a page that falls back to generic Admin.
