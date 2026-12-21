# PermitPilot — Launch Report

Date: 2026-12-21. Branch: `claude/nice-dirac-o3b37w` (pushed, draft pull request). `main` was not touched.

**Updated after the internal audit** (`docs/INTERNAL_AUDIT.md`), which found and fixed 22 defects. Where the
audit changed a claim made here, the text below has been corrected. Read the audit's "Before you publish" list first.

Companion documents: `docs/LAUNCH_AUDIT.md` (the state before this work), `docs/INTERNAL_AUDIT.md` (independent check) and
`docs/PERMIT_DATA_VERIFICATION.md` (every town and field, with source status).

## Short version

- The app now does one job end to end: sign up, add a truck, add a town, work through a checklist, mark the permit
  sent / approved, save its end date, and see what to do next. All of it is covered by automated tests that pass.
- Sign-up and sign-in work for the general public with email and password. They no longer depend on Replit.
- **No permit data has been verified.** Official websites cannot be reached from the environment this work was
  done in, and the repo records no official source for any town. Every town is therefore shown as
  "Not yet verified — confirm with the town". This is the main thing only the owner can fix.
- Anything half-built (directory, badges, paid plan, document reading, form filling) is switched off and unreachable.
  (The audit found the pages were hidden but 29 server addresses still answered; they are now closed too.)

## How to run the tests

```
TEST_DATABASE_URL=postgresql://user:pass@localhost:5432/permit_test bash script/run-tests.sh
```

It wipes that scratch database, builds the app, starts the **production build**, runs the API tests, the start-up
and upgrade tests (these use a second scratch database, the same name with `_startup` added), then the browser
tests at a phone size (390×844, touch). Last run on this branch, after the audit fixes:

| Check | Result |
|---|---|
| `npm run check` (TypeScript) | pass |
| `npm run check:permits` (PDF template checks; permit data untouched) | 8 of 8 pass |
| API tests (`tests/api/api.test.ts`) | 45 run, 45 pass |
| Start-up and upgrade tests (`tests/startup/startup.test.ts`) | 8 run, 8 pass |
| Browser tests (`tests/e2e/run.mjs`) | 48 run, 48 pass |
| Accessibility scans (axe, inside the browser tests) | 24 screens, 0 serious or critical, 0 lesser |

## What works, and which test covers it

| Flow | Covered by |
|---|---|
| Landing page, guidance notice, no hidden features mentioned | browser: "landing page explains the product…" |
| Sign-up with clear errors; sign-in; wrong password refused; sign-out | browser: "sign-up form…", "a new person can create an account", "sign out, wrong password…"; API: accounts group |
| Signed-out visitors sent to sign in and returned to the page they wanted; no bouncing to other websites | browser: "signed-out visitor…", "sign-in cannot be used to bounce…" |
| Forgot password by email link (one hour, single use), change password | browser: "forgotten password…", "change password…"; API: accounts group |
| Too many wrong passwords are slowed down; requests from other websites refused | API: accounts group |
| Add a truck or trailer (errors, save), add, rename and remove a second one | browser: "adding a truck…", "account page…"; API: vehicles group |
| Choose a town (search, no match), choose kind of permit, checklist created | browser: "choosing a town…", "choosing the kind of permit…" |
| Unverified town data labelled, never shown as fact; stand-in fees never shown | browser: "permit page marks unverified…", "a town with no researched data…" |
| Tick the checklist, progress saved | browser: "ticking the checklist…" |
| Home screen next step at every stage (add truck → add permit → paperwork → send → waiting → add end date → renew → expired → all set) and "Due soon" | browser: nine tests from "a new person can create…" to "end date far off…" |
| Permits grouped by town with progress | browser: "permits list groups by town…" |
| Mark sent / approved, end date, expired, renewal, notes, delete with confirmation | browser: "mark as sent…", "mark as approved…", "end date…", "start a renewal…", "notes are saved", "deleting a permit…" |
| Server failure shows a plain message and a retry button | browser: "a server failure…" |
| One user cannot read or change another user's vehicles or permits | API: vehicles and permits groups |
| Staff pages closed to ordinary users; staff record a town's official source; users then see the link and "last checked" date | browser: "ordinary users cannot…", "staff record…", "a checked town shows…"; API: admin group |
| Switched-off features unreachable (pages and API) | browser: "switched-off features…"; API: feature gates group |
| File-reading hole closed; incoming-email address closed | API: uploads and inbound groups |
| Recommended tool card and page | browser: "recommended tool: shown low on home…", "recommended tool link is not on any signed-out page" |
| Keyboard use, visible focus, skip link, 44 px tap targets, no sideways scrolling | browser: "keyboard…", plus the size and scroll check run on every scanned screen |
| 404 page, privacy policy, terms | browser: "unknown address…", "privacy policy and terms pages exist" |

## What I could not verify, and why

| Item | Why | What it means |
|---|---|---|
| **Accuracy of any fee, required document, contact, link or town-to-health-district pairing** | Town, district and state websites are blocked here; the repo records no sources | Everything is labelled unverified. See `docs/PERMIT_DATA_VERIFICATION.md` |
| Real email delivery (password reset) | No SendGrid key; SendGrid not reachable | The reset flow is tested with emails written to a file. Sending through SendGrid is untested |
| Sign-in with a Replit account (existing users) | Replit sign-in not reachable | The code path is kept and switches on by itself on Replit (`REPL_ID`). The sign-in page then shows "Sign in the way I used to". **Test this once on Replit before launch** |
| Behaviour against the existing production database | No access | New columns and one new table are added at start-up by `server/db.ts`. The audit tested an upgrade from a database built with the original code: users, vehicles and permits kept. Staff passwords from before this version are switched off at first start (see owner step 1). Take a backup first |
| Stripe checkout, document reading, form finding, PDF filling, town-portal automation, outreach email, crawlers | No keys; services blocked | All switched off. Not tested, not fixed |
| Maps | Tile servers blocked | Only used by the switched-off directory |
| Real phones | Tested in a phone-size Chromium only | Try it on an iPhone and an Android phone before launch |
| Lighthouse on a real network | Run locally against the production build | Scores below are lab numbers |

## Speed and accessibility

Lighthouse, mobile profile, against the production build on localhost:

| Page | Performance | Accessibility | Best practices | SEO | Largest paint | Page weight |
|---|---|---|---|---|---|---|
| `/` (landing) | 99 | 100 | 100 | 100 | 2.2 s | 147 KiB |
| `/auth` | 99 | 100 | 100 | 100 | 2.3 s | 147 KiB |

Before compression and caching were added the same pages scored 90 with 392 KiB. The audit ran the signed-in
screens too: home 95 / 100 / 100 / 100, a permit page 95 / 100 / 100 / 100, the permits list 96 / 100 / 100 / 100.

What was done: pages load on demand (the first load is about 74 KB of script, compressed; staff tools and the
switched-off features are a separate 132 KB file that ordinary users never download), fonts are served from the
app instead of Google, responses are compressed, fingerprinted files are cached for a year, a 332 KB test PDF was
removed from the public folder, and the old caching service worker was retired because it could keep showing an
out-of-date app.

axe (WCAG 2.0/2.1 A and AA plus best-practice rules) on 24 screens: no findings. Zoom is no longer disabled.

## Design changes

- Light, calm theme with strong contrast. Brand name, logo and brand blue kept. Dark theme, glow effects,
  counters and slogans removed.
- Home answers "what do I do next" with one button, then "Due soon", then permits in progress.
- Permits are a checklist with a progress bar, grouped by town.
- Plain words: "Not sent yet", "Sent, waiting to hear back", "Approved", "Expired", "Turned down".
- Every screen has a loading state, an empty state and a plain error message.
- Every signed-in screen ends with "This is guidance, not legal advice. Always confirm with your town."

## What was hidden or removed

Switched off with a setting (code kept, pages and API unreachable, old look):

| Feature | Turn on with | Why it is off |
|---|---|---|
| Public truck directory, truck pages, claim a listing, edit listing, discover, map, reviews | `FEATURE_DIRECTORY=true` | Seeded with made-up details about real businesses; maps and claim flow untested |
| Badges and leaderboard | `FEATURE_BADGES=true` | Distracts from the core job; badges were handed out for saving a draft |
| Paid plan ("Pro", Stripe) | `FEATURE_BILLING=true` | Half-built and untested. **The app currently charges nothing.** The $29.99 in the database config is not shown anywhere |
| Document upload and reading, form finder, PDF autofill, portal assistant, saved portal passwords | `FEATURE_AUTOFILL=true` | Needs AI keys; untested; never finished loading without them |
| Background crawlers | `ENABLE_BACKGROUND_JOBS=true` | Wrote unreviewed data into town records |
| Sample directory listings at start-up | `SEED_DEMO_DIRECTORY=true` | Made-up data. Listings already in a production database are **not** deleted, only hidden with the directory |

Removed from the app: the "Find Spots" screen (hard-coded sample data), confidence percentages and "verified by
multiple users", the "Pioneer" wording, the long set-up wizard (replaced by one short form), the old profile
screen with its dead buttons, the hard-coded owner account and password, the "$1M per occurrence" insurance line.

The old staff screen (`/admin`) is kept for staff only and still has its earlier look and wording.

## Recommended tools (TABL)

- Shown to signed-in users only: a small closable card at the bottom of the home screen (below the next step,
  "Due soon" and "In progress"; only after a truck has been added), and a "Recommended tools" page under Account.
- Labelled "Recommended tool, not a permit requirement", with the disclosure "This is a referral link. The makers
  of PermitPilot may receive a referral bonus if you sign up." It never appears on a permit checklist or any
  signed-out page. The link opens in a new tab.
- The wording says only what the owner stated: a point-of-sale system built for food trucks, for in-person and
  public-event sales. No features, prices or integrations are claimed.
- **Where it lives:** `client/src/lib/recommended-tools.ts`. Edit the entry to change the text or link. Delete the
  entry to remove it everywhere (card, Account link and page disappear when the list is empty).
- Closing the card is saved on the person's account, so it stays closed on every device.

## Security changes

Details are in the audit. Fixed: file-reading hole, cross-user access to vehicles, the committed owner password
(removed from code; **still in git history, so it must be changed in production**), staff access for email
accounts, open incoming-email address, instant anonymous reviews, missing sign-in limits, missing security
headers, cookie settings (httpOnly, SameSite=Lax, Secure in production), cross-site request check, field
whitelists on every update route, 200 KB body limit outside document routes, staff-only server-side downloads.

Added by the internal audit: old staff passwords switched off on upgrade, staff addresses cannot be claimed by
signing up, sign-in limits that cannot be dodged with a faked header (`TRUST_PROXY`) plus a per-account count,
changing a password signs out other devices, common passwords refused, switched-off features closed on the
server, test-only switches ignored on an https site, non-breaking updates to third-party code (10 advisories
remain, none critical; see the audit).

## What the owner must provide or do

1. **Set `OWNER_EMAIL` and `OWNER_PASSWORD` before the first start of this version.** The old owner password is in
   git history, so at first start every staff password from before this version is switched off and the owner
   account takes `OWNER_PASSWORD`. Other staff use "Forgot your password" or
   `NEW_PASSWORD='…' npx tsx script/set-password.ts <email>` (add `--create` for a staff address with no account
   yet; addresses in `OWNER_EMAIL` / `ADMIN_EMAILS` cannot be registered through the sign-up page).
2. **Verified permit data, town by town** (see `docs/PERMIT_DATA_VERIFICATION.md`). Record each source under
   Account → Town sources. Until then towns stay labelled "not yet verified", which is safe to launch with but
   limits how useful the app is.
3. **Hosting settings** (`.env.example` lists all): `SESSION_SECRET`, `DATABASE_URL`, `APP_BASE_URL`,
   `OWNER_EMAIL`, `OWNER_PASSWORD`. The server refuses to start in production without `SESSION_SECRET`.
   `APP_BASE_URL` must be the real https address: without it reset emails are not sent. Check `TRUST_PROXY`
   (number of proxies in front of the app, default 1) as described in the audit.
4. **Email**: `SENDGRID_API_KEY` and `EMAIL_FROM` (a verified sender). Without them "Forgot your password" tells
   people to contact support. Send yourself one reset email to confirm delivery.
5. **`SUPPORT_EMAIL`**. Without it no contact address is shown anywhere.
6. **Legal text**. Privacy Policy and Terms are plain-language drafts marked "Draft". Have them reviewed, then set
   `LEGAL_TEXT_REVIEWED=true`.
7. **Pricing decision**. The landing page says "Create a free account" because nothing is charged today. If you
   plan to charge, decide the price and finish and test the Stripe flow before turning `FEATURE_BILLING` on.
8. **Back up the production database** before deploying, then check one existing Replit-account user can sign in.
9. Confirm the TABL wording and that you are happy for the referral disclosure to read as written.

## Known remaining defects and limits

- No reminder emails or notifications. "Due soon" only shows when the person opens the app.
- No self-service account deletion (the privacy draft says to contact support).
- Sign-up tells the person when an email is already registered (convenient, but reveals that an account exists).
- Fast taps on two checklist boxes send two saves; if they arrive out of order the earlier one could win. The
  screen shows the right state and the next tap corrects it.
- Documents are not stored in the launch version (the earlier upload stored files inside database rows; the
  server addresses for it are now closed as well).
- `server/db.ts` still contains a one-off data fix that sets one business's contact email on its directory listing.
  The personal addresses that were hard-coded next to it have been removed (the listing is now linked to the staff
  accounts named in `OWNER_EMAIL` / `ADMIN_EMAILS`).
- Ten advisories remain in third-party code (three high) that need major upgrades; see the audit, item U3.
- The staff screen `/admin` and the switched-off pages were not redesigned or accessibility-tested.
- The service's sitemap now lists only `/`. `og:image` is an SVG, which some social sites do not display.
- Connecticut only. The town list and health-district pairing are themselves unverified.
