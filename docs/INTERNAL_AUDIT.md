# PermitPilot — Internal Audit

Date: 2026-12-21. Branch: `claude/nice-dirac-o3b37w`.

This is an independent check of the launch-readiness work. Nothing in `docs/LAUNCH_REPORT.md` or the
tests that existed before was taken on trust. Every feature was exercised against a running copy of the
app: the production build and the development server, with real web requests, two separate user
accounts, and a real browser at phone size (390×844, and 320 wide). Where something could not be run
here, it says so in section 4 and is not marked approved.

**Overall verdict: approved for launch once the owner has done the four things listed under "Before you
publish".** 22 defects were found. 21 are fixed, each with an automated test. One (third-party
advisories) is fixed in part, and a few smaller points are left open on purpose (section 3). No permit
fact was changed.

## Before you publish

1. **Set `OWNER_EMAIL` and `OWNER_PASSWORD` in the host's secrets before the first start of this
   version.** At first start, any staff password that existed before this version is switched off
   (because the old owner password is readable in the code history). The owner account then takes
   `OWNER_PASSWORD`. Other staff use "Forgot your password", or you run
   `NEW_PASSWORD='…' npx tsx script/set-password.ts <email>`. Ordinary users are not affected.
2. **Set `APP_BASE_URL` to the real https address.** Without it password-reset emails are not sent in
   production (the link would point nowhere), and the two test-only switches are not locked out.
3. **Check `TRUST_PROXY`.** It says how many proxies sit in front of the app (default 1, the usual
   hosted set-up). It could not be confirmed from here for your host. To check: sign in wrongly 11
   times from one phone; the 11th should say there were too many attempts. If a second phone on a
   different network is then refused straight away too, raise the number by one.
4. **Take a database backup**, then after publishing confirm one existing Replit-account user can sign
   in (that sign-in path cannot be run here).

## 1. Sign-off table

Verdicts: APPROVED (worked as found) · FIXED THEN APPROVED (defect found, fixed, retested) ·
NOT APPROVED · NOT TESTABLE HERE.

| Area | Verdict | How it was tested |
|---|---|---|
| Sign-up | FIXED THEN APPROVED (one open item, U1) | Web requests and browser. Weak passwords, staff addresses and capital-letter duplicates were accepted before (D2, D9, D12) |
| Sign-in, sign-out | FIXED THEN APPROVED | Same message for unknown email and wrong password; session number changes at sign-in; sign-out ends the session on the server. Attempt limit could be dodged (D3) |
| Forgot password by email | APPROVED; delivery NOT TESTABLE HERE | Link is 64 random characters, stored only as a fingerprint, lasts one hour, works once, cancels older links, ends all sessions, same answer whether or not the email exists. Tested with emails written to a file |
| Change password | FIXED THEN APPROVED | Did not sign out other devices or cancel reset links (D4) |
| Cookies and secure-site settings in production | FIXED THEN APPROVED | Production build behind a simulated proxy: cookie is HttpOnly, SameSite=Lax, Secure. A test switch could weaken production (D13) |
| Requests forged from another website | APPROVED | Changing requests with a foreign or empty origin answered 403 |
| Development-only sign-in shortcuts | APPROVED | None exist; searched the code and tried the production build |
| Replit sign-in (older accounts) | Off Replit: APPROVED. On Replit: NOT TESTABLE HERE | Without `REPL_ID` its addresses only send people to the sign-in page; forged headers gave no access |
| Owner account set-up, `script/set-password.ts` | FIXED THEN APPROVED | Ran the script (short password refused, unknown email refused, change then sign-in works). Old owner password survived an upgrade (D1) |
| Staff-only pages and all staff addresses | APPROVED | Every staff address: signed-out 401, ordinary user 403. Staff pages show "not found" to ordinary users |
| Return to the page you wanted after sign-in | APPROVED | Addresses pointing at other websites are ignored |
| One user reaching another user's data | FIXED THEN APPROVED | Two accounts against every one of about 130 addresses. Vehicles, permits and account details could not be read, changed or deleted across accounts. Answer wording tightened (D17) |
| Extra fields slipped into a save | APPROVED | Tried to set another owner, a role and ids when creating and updating vehicles and permits and at sign-up: ignored or refused |
| Switched-off features (directory, reviews, claims, badges, paid plan, documents, form filling, portal passwords, crawlers, incoming email) | FIXED THEN APPROVED | Pages were hidden but 29 server addresses still answered (D5) |
| Photo and file addresses | FIXED THEN APPROVED | Path tricks answer "not found"; 5 MB limit; wrong file type now a clean refusal (D18); upload closed with the directory (D5) |
| Add, rename, remove a truck or trailer | FIXED THEN APPROVED | Browser. A name could never be corrected (D21) |
| Home screen "what do I do next", due soon | FIXED THEN APPROVED | Browser, every stage. Wrong by one day in US time zones (D7) |
| Choose a town and kind of permit | APPROVED | Browser: search, no match, several towns and vehicles |
| Checklist and progress | FIXED THEN APPROVED | Browser. Wording stated rules without a source (D10); stand-in towns could show the general list as the town's own (D11) |
| Status, end date, renewal, notes, delete permit | FIXED THEN APPROVED | Browser with clocks set to New York, Los Angeles, UTC and Auckland; server run in New York, UTC and Tokyo time. Date shift (D7) and keyboard typing (D8) |
| Loading, empty and error screens | FIXED THEN APPROVED | Made the server fail mid-flow. A server fault during the sign-in check showed the sign-in page (D15) |
| Back button, refresh and direct links on every page, 404 | APPROVED | Browser |
| Phone layout: 320 wide, long names, 44 px tap targets, labels, focus, contrast, zoom | FIXED THEN APPROVED | Browser plus automated accessibility scan of 24 screens (0 findings). Long names broke the layout (D14) |
| Permit data unchanged | APPROVED | Compared every seed file with the original commit: see "Permit data" below |
| Unverified data always marked | FIXED THEN APPROVED | One public address returned towns without the marking (D6). No emails, exports or PDFs carry permit data in the launch version (those features are off and closed) |
| Recommended tool (TABL) | FIXED THEN APPROVED | Signed-in only; not on public pages or checklists; label and disclosure present; closing it is now remembered on the account (D20) |
| Upgrading an existing installation | FIXED THEN APPROVED | Built a database with the original code, added a user, vehicle and permit, started the new code on it. See "Upgrade" below (D1, D9) |
| Security headers, content policy | APPROVED | No blocked or outside requests on any user page or the staff page in the production build |
| Error messages | FIXED THEN APPROVED | No internal details, except the billing address (D19) |
| Request size limits | FIXED THEN APPROVED | 200 KB now applies everywhere unless document features are on (part of D5) |
| Passwords or personal details in logs | FIXED THEN APPROVED | No passwords or fingerprints logged. Staff addresses were printed at start-up (D16) |
| Secrets in the code and its history | APPROVED, with action 1 above | Only the old owner password (history of `server/seed.ts`, starts `Permit`). No keys found |
| Old offline cache (service worker) | APPROVED | It removes itself; a new build is shown on the next visit |
| Third-party code advisories (`npm audit`) | FIXED IN PART (U3) | 34 advisories (2 critical, 21 high) down to 10 (0 critical, 3 high) (D22) |
| Settings and documentation | FIXED THEN APPROVED | Every setting the code reads is now in `.env.example`. Production refuses to start without `SESSION_SECRET` or `DATABASE_URL` |
| Real email delivery, Stripe, document reading, maps, official websites, real phones | NOT TESTABLE HERE | Section 4 |

### Tool results (real runs, after all fixes)

| Check | Result |
|---|---|
| `npm run check` | pass |
| `npm run check:permits` | 8 of 8 pass |
| `npm run build` | builds |
| API tests | 45 run, 45 pass |
| Start-up and upgrade tests (new, `tests/startup`) | 8 run, 8 pass |
| Browser tests at phone size | 48 run, 48 pass |
| Accessibility scans | 24 screens, 0 serious or critical, 0 lesser |
| Lighthouse, mobile, signed in, production build on this machine | Home 95 / 100 / 100 / 100; permit page 95 / 100 / 100 / 100; permits list 96 / 100 / 100 / 100 (performance / accessibility / best practices / SEO) |

### Permit data

- Compared with the original commit `59fb8c0`: `server/seed-ct-towns.ts` is unchanged. In
  `server/seed.ts` the only data changes are the removal of the hard-coded owner account and the
  made-up directory listings now loading only with `SEED_DEMO_DIRECTORY=true`. **No fee, deadline,
  requirement, department, contact, form or link was changed**, by the launch work or by this audit.
- All 21 towns with detailed data, all 148 stand-in towns and all 169 town-to-health-district rows in
  `docs/PERMIT_DATA_VERIFICATION.md` were compared by script with what the running app serves: all
  match. (More than the 15 asked for.) This confirms the document describes the app. It does **not**
  confirm the data is right: no official site can be reached from here, and on a fresh database 0 of
  169 towns are verified.

### Upgrade

Old database, new code: users 3 → 3, vehicles 14 → 14, permits 2 → 2, towns 169 → 169 (contents
identical), directory rows unchanged. The old email user signed in with the old password and could read
and edit the old vehicle and permit; checklist ticks kept. Starting a second time changed nothing.
Nothing is deleted. The only deliberate change is action 1 above.

## 2. Defects found

Fix commits: `4fca6ed` (sign-in and access), `5a25c42` (dates and phone flow), `45b2ea0`
(third-party updates), `7943802` (test switches and settings), `b78cab6` (typed dates), `3cb63aa` (rename).

| # | Severity | What was wrong and how it was reproduced | Fix |
|---|---|---|---|
| D1 | Critical | After upgrading an existing database, the owner account still accepted the password that was once written in the code. Reproduced on a database built with the original code. | `4fca6ed` Old staff passwords are switched off once, at first start |
| D2 | High | A stranger could become staff. Sign-up does not prove who owns an email address, so anyone could sign up with an address listed in `ADMIN_EMAILS` (or `OWNER_EMAIL` with no password set) and be promoted at the next restart. | `4fca6ed` Those addresses cannot be registered through sign-up; staff accounts are made with `set-password.ts --create` |
| D3 | High | The limit on wrong passwords could be dodged by sending a made-up "forwarded for" line: 30 wrong passwords, none refused. | `4fca6ed` `TRUST_PROXY` setting, plus a count per account (20 in 15 minutes) |
| D4 | Medium | Changing the password left other devices signed in, and an older reset link still worked. | `4fca6ed` |
| D5 | Medium | Switched-off features were hidden on screen but still answered on the server: documents could be stored inside a vehicle record (20 MB per request), plus the data vault, suppliers, form generation, town requests, badges, photo upload, and the $29.99 price readable by anyone. | `4fca6ed` 29 addresses now answer "not found" unless the feature is switched on |
| D6 | Medium | One public address (`/api/health-districts/:id/towns`) returned raw town records with no "verified / not verified" marking. | `4fca6ed` |
| D7 | Medium | Dates were a day out in US time zones: a permit ending today showed "Ran out yesterday" and counted as expired on its last valid day. Reproduced with the browser clock in New York and Los Angeles. | `5a25c42` |
| D8 | Medium | Typing an end date on a keyboard (03/15/2028) saved the year as 0002 and threw the cursor out of the box. | `b78cab6` Saved only when complete; server refuses years outside 2000–2100 |
| D9 | Medium | Older Replit accounts whose email has capital letters could be registered a second time by anyone. | `4fca6ed` |
| D10 | Medium | Checklist help text stated rules as fact with no source (for example who "requires" a document). | `5a25c42` Reworded to "The town may ask for…" |
| D11 | Medium | For a town with only stand-in data, recording a source made the general checklist appear under "What this town asks for". | `5a25c42` Stays headed "Paperwork towns commonly ask for", with the confirm-with-the-town note |
| D12 | Medium | Passwords such as `password` and `12345678` were accepted. | `4fca6ed` |
| D13 | Medium | Two test-only switches (`ALLOW_INSECURE_COOKIES`, `EMAIL_OUTBOX_FILE`) would weaken the real site if left on by mistake: unprotected cookies, reset links written to a file. | `7943802` Ignored when the site address is https; warning printed at start |
| D14 | Medium | A long truck or event name pushed the permit page off the side of the phone (page 723 wide on a 390 screen). | `5a25c42` |
| D15 | Low | A server fault while checking sign-in showed the sign-in page, as if the person had been signed out. An ended session left the person on a broken screen. | `5a25c42` Retry screen; an ended session goes to sign-in and back |
| D16 | Low | Staff email addresses were printed in the server log, and personal addresses were hard-coded in `server/db.ts`. | `4fca6ed` Removed; the listing link uses the staff settings |
| D17 | Low | Asking for another user's permit answered "not allowed", which confirms the permit exists. | `4fca6ed` Now "not found", same as a missing one |
| D18 | Low | Uploading a wrong file type answered with a server error; staff could save a town website link that was not a web link. | `4fca6ed`, `5a25c42` |
| D19 | Low | The billing address told callers how billing was set up. Reset email was attempted in production even with no site address, so its link would point at the wrong place. | `7943802` |
| D20 | Low | Closing the recommended-tool card was remembered only in that browser. | `5a25c42` Saved on the account |
| D21 | Low | A truck name could not be corrected, and a truck with permits cannot be removed, so a typo was permanent. | `3cb63aa` Rename button on Account |
| D22 | Medium | 34 known advisories in third-party code (2 critical, 21 high). | `45b2ea0` Safe updates applied; 10 remain (U3) |

## 3. Left unfixed, and why

| # | What | Why it was left | Risk |
|---|---|---|---|
| U1 | Sign-up says when an email already has an account. | The proper cure is confirming email addresses before an account works, which needs working email delivery and changes sign-up for everyone. That is a product decision. | Low: someone can learn that an address is registered. Attempts are rate-limited |
| U2 | While someone is guessing a person's password, that person's own sign-in is paused too (20 wrong tries in 15 minutes). | This is the trade-off of counting per account. People already signed in are not affected, and "Forgot your password" still works. The number is `AUTH_LOGIN_MAX_PER_ACCOUNT`. | Low |
| U3 | 10 third-party advisories remain (3 high: the database library and the form-checking library; 7 moderate, in code used by switched-off features and the page styling tools). | Each needs a major-version upgrade that could break saving and validation. Should be its own piece of work. | Low to medium. No way to exploit them through the launch features was found |
| U4 | `/api/logout` also works as a plain link, so another website could sign a visitor out. | Kept because the older sign-in uses it. Nuisance only. | Very low |
| U5 | Anyone listed in `ADMIN_EMAILS` gets full owner rights; there is no lesser staff role. | Design decision for the owner. Now explained in `.env.example`. | Keep the list short |
| U6 | Recording a source marks the whole town as verified. If staff edit the town's data later, it stays "verified". | Needs a per-field design. | Staff must re-check after editing |
| U7 | Two quick taps on checklist boxes can save out of order. | Already in the launch report; the screen corrects itself on the next tap. | Very low |
| U8 | One data fix in `server/db.ts` still sets a business email on one directory listing. | It edits production data and is a business address; the owner should decide. Directory is off. | None for launch |
| U9 | Older accounts keep a slightly weaker (still sound) password scramble until they next change password. The staff screen `/admin` keeps its old look and was not accessibility-tested. No reminder emails. No self-service account deletion. | Outside a fix pass; none breaks what the launch version promises. | Low |

## 4. Could not be tested here

| Item | Why | What to do |
|---|---|---|
| Whether any permit fact is correct | Official websites are blocked here; the repo records no sources | Verify town by town; until then every town shows "Not yet verified — confirm with the town" |
| Real email delivery | No email key; the service is blocked | Send yourself one reset email after publishing |
| Replit sign-in for older accounts, including an older account whose email matches a newer email account | Replit's sign-in service is not reachable | Test one such account after publishing |
| The real number of proxies on the host (`TRUST_PROXY`) | Depends on the host | Action 3 at the top |
| Your real production database | No access | Tested on a database built with the original code instead. Back up first |
| Stripe, document reading, form filling, portal automation, crawlers, maps | No keys; services blocked. All are switched off and closed on the server | Test each before switching it on |
| Real phones (the iPhone date picker in particular) | Phone-size desktop browser only | Try adding an end date on an iPhone and an Android phone |
| Lighthouse over a real network | Run on this machine only | Numbers above are lab numbers |
