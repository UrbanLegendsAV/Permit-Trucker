# PermitPilot — Internal Audit

Started 2026-12-21 on branch `claude/nice-dirac-o3b37w`. This is an independent check of the
launch-readiness work: every feature was exercised against a running copy of the app (the production
build and the development server), with real HTTP calls and a real phone-size browser. Nothing in
`docs/LAUNCH_REPORT.md` or the existing tests was taken on trust.

This file is written as the audit goes, so a finding appears here as soon as it is confirmed. The
final sign-off table is at the top once the audit is complete.

## Working log of confirmed findings

(Each entry: what is wrong, how it was reproduced, how serious. The fix commit is added when fixed.)

1. **Critical — after upgrading an existing database, the owner account still accepts the password that
   was once written in the code.** Reproduced: built a database with the original code (commit
   `59fb8c0`), started the new code against it, and signed in as the owner with the password from the
   git history. The launch report only asks the owner to change it by hand.
2. **High — a stranger can become staff.** Sign-up does not prove the person owns the email address.
   If an address is listed in `ADMIN_EMAILS` (or `OWNER_EMAIL` without a usable `OWNER_PASSWORD`)
   before that person has an account, anyone can sign up with it and is promoted to owner at the next
   restart.
3. **High — the sign-in attempt limit can be side-stepped** when the server is reachable directly (no
   proxy in front): sending a made-up `X-Forwarded-For` header gives every request a new "address".
   Reproduced: 30 wrong passwords in a row, none refused.
4. **Medium — changing the password does not sign out other devices**, and a reset link that was
   requested before the change still works afterwards.
5. **Medium — switched-off features still answer on the server.** With all feature switches off, a
   normal account can still store documents (up to 20 MB per request) inside its vehicle record, use
   the data "vault", suppliers, PDF template list, form generation (answers with the $29.99 price),
   badges and town requests. The price is also readable by anyone at `/api/billing/config`.
6. **Medium — one public address returns raw town records** (`/api/health-districts/:id/towns`):
   internal crawler fields included and no "verified / not verified" marking.
7. **Medium — dates shift by one day in US time zones.** A permit that ends "today" shows as
   "Ran out yesterday" and is treated as expired on its last valid day.
8. **Medium — long truck or event names push the permit page off the side of a phone screen.**
9. **Medium — accounts made through Replit sign-in with capital letters in the email** can be
   registered a second time by anyone (email match is case-sensitive).
