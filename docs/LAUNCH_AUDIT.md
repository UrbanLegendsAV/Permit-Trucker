# PermitPilot — Launch Audit

Date of audit: 2026-12-21. Branch: `claude/nice-dirac-o3b37w` (starting commit `59fb8c0`).

This is the state of the app **before** any fixes on this branch. Later commits on the branch address many of
these items; `docs/LAUNCH_REPORT.md` says which.

## How this audit was done

- `npm ci`, `drizzle-kit push` into an empty local Postgres 16, started the app with `npm run dev`.
- Walked every screen at a phone viewport (390×844, touch) with a scripted Chromium browser, recording page text,
  HTTP errors and console errors. Screenshots: `/tmp/claude-0/s/753592418865/scratchpad/permit/shots/before/`.
- Exercised the API with `curl` as two different signed-in users, as the seeded owner account, and signed out.
- Read `server/routes.ts` (138 routes), `server/replit_integrations/auth/*`, `server/seed*.ts`, `server/db.ts`,
  and every page in `client/src/pages`.
- `npm run check` (TypeScript) passes. `npm run check:permits` passes (8/8 PDF template checks).

### What could not be exercised here

The test environment has no API keys and blocks outbound traffic to these services, so the features below were
read in code but **not run**:

| Feature | Depends on | Status |
|---|---|---|
| Document reading ("upload your documents and we fill the forms") | Google Gemini API (`GOOGLE_API_KEY`) | not run |
| Finding town forms on the web, town research, town coverage crawler | Gemini + web search + town websites | not run |
| PDF field mapping for non-fillable forms | Datalab API (`DATALAB_API_KEY`), Gemini | not run |
| Portal automation (logging in to town portals and typing for the user) | Town portals, headless browser on the server | not run |
| Subscription checkout, webhook, status refresh | Stripe (`STRIPE_*`) | not run |
| "Sign in with Google" button | Replit OIDC (`REPL_ID`, replit.com) | not run |
| Outreach emails, inbound email replies | SendGrid, Anthropic API | not run |
| Truck discovery / enrichment crawlers | Web, Anthropic API | not run |
| Maps (directory map, truck profile map, location picker) | OpenStreetMap tiles, Nominatim | tiles blocked; pages load with a grey map |
| Fonts | Google Fonts | blocked; fallback fonts shown |
| Accuracy of any permit rule, fee, deadline, contact or link | Official town / state websites | **cannot be verified from here** |

## Does the app charge money?

Yes, in code. A paid plan called "PermitPilot Pro" gates PDF autofill, the portal assistant and packet generation
(`requirePermitPilotPro`, `server/routes.ts:393`, used by 9 routes; HTTP 402 when not subscribed).

- Price shown to users: **$29.99/month**, from a seeded config row (`server/seed.ts`, `defaultConfigs`, key
  `pro_price`). The seed force-resets this value on every start, so the admin "pricing" screen cannot change it.
- Checkout uses Stripe Checkout via raw HTTPS calls (`server/lib/billing-service.ts`). With no Stripe keys the
  permit screen still shows "$29.99/month — Unlock PermitPilot Pro" and the button fails with
  "Stripe billing is not configured yet. Add STRIPE_SECRET_KEY and stripe_price_id_monthly first."
- No terms of sale, refund policy, cancel/manage-subscription screen, or receipt. Not tested against Stripe.

Verdict: payment code is half-built and unverified. It should be hidden until the owner makes a pricing decision
and tests it in Stripe test mode.

## Ranked list — what blocks a public launch

### Blockers

| # | Item | Evidence |
|---|---|---|
| B1 | **App does not start outside Replit.** Startup waits on Replit's sign-in service; with no `REPL_ID` it never serves a page. | `server/replit_integrations/auth/replitAuth.ts:70` (`client.discovery(...)` with `process.env.REPL_ID!`). Local run: process printed "Migrations applied" and nothing else. A two-line temporary patch was needed to continue the audit. |
| B2 | **Anyone on the internet can read files off the server.** The image route joins the URL into a file path without checking it. | `server/routes.ts:435`. `curl --path-as-is '/api/uploads/..%2fpackage.json'` returned the repo's `package.json` with no login. The same request can read `.env`-style files and source code. |
| B3 | **Any signed-in user can read, change and delete any other user's vehicle profile**, including their uploaded documents (stored inside the profile). | `GET/PATCH/DELETE /api/profiles/:id` have no owner check (`server/routes.ts:459, 491, 597`). Verified: user B fetched user A's profile (200), renamed it, deleted it (204). Same missing check on `/api/profiles/:id/documents/:docIndex` (607, 634), `parse-past-permit` (522), `parse-all-documents` (757), `parse-document` (913), `parsed-data/verify` (1061), `parsed-data/edit` (1100). |
| B4 | **Setup cannot be finished.** The last step of "Add your vehicle" always fails with "Failed to save. Please try again." | `PATCH /api/profiles/:id` → 500. `server/routes.ts:498` reads `(req.user as any).id`, which does not exist for any sign-in method. The same bug breaks suppliers (563–590), sync (510), PDF generation (1835–1854, always "access denied"), packet download (2386). |
| B5 | **A real owner password is committed in the code**, and a matching owner account is created on every start. | `server/seed.ts:10–11`: owner email + password literal (starts `Permit…`, 18 characters). Also in git history since commit `99da7c8` (2026-03-16). Verified it signs in. Anyone with repo access owns the production admin account. The password must be changed in production; removing the line does not un-leak it. |
| B6 | **Admin area is unreachable for email sign-in users** (including the seeded owner). | `isAdmin` / `isOwner` only read Replit claims (`server/routes.ts:346–366`). Owner signs in, `/api/me/role` says `owner`, every `/api/admin/*` call returns 401. So nobody can maintain town data once off Replit sign-in. |
| B7 | **Permit data is unsourced and shown as fact.** All 169 towns show fees and required documents. 148 of them carry the identical placeholder (`$100` yearly / `$50` temporary, same five requirements). The other 21 have specific-looking numbers with no source link or date. "Confidence 85–92%" badges and the tooltip "verified by multiple users" are not backed by anything. | `server/seed.ts:47–425`, `server/seed-ct-towns.ts:337–350`. No `source` field exists in the `towns` table. See `docs/PERMIT_DATA_VERIFICATION.md`. |
| B8 | **No way to track a permit.** The app's stated job is "figure out and track permits", but a saved permit can never be marked sent or approved and no expiry date can be entered. Every permit stays "Draft" forever, with "Applied: (today)" stamped on it even though nothing was applied for. | `client/src/pages/permit-detail.tsx` edit form has only event fields; `server/routes.ts:1393` sets `appliedDate: new Date()` on create. |
| B9 | **No password reset, no privacy policy, no terms.** "Privacy & Data", "Account Settings", "Help & Support" on the profile screen are buttons that do nothing. | `client/src/pages/profile.tsx:489–511`; no reset route in `server/replit_integrations/auth/routes.ts`. |
| B10 | **Unauthenticated endpoints that spend money or send email.** `POST /api/email/inbound` accepts mail from anyone and hands it to an AI that can send replies; `POST /api/reviews` publishes anonymous reviews instantly. | `server/routes.ts:4817` (no signature or secret; returned `ok` to a plain curl); `2964` (review saved with `status: "approved"`). |
| B11 | **Listings for real businesses with made-up details.** The directory is seeded with 12 named Connecticut businesses plus 8 "research" trucks: invented descriptions, catering prices ("$12–$18/person"), guest counts, and website addresses. Shown publicly as fact. | `server/seed.ts:445–965`. `server/db.ts:262–292` also hard-codes three personal email addresses into a startup data fix. |

### Major

| # | Item | Evidence |
|---|---|---|
| M1 | "Sign in with Google" actually sends people to Replit's sign-in, and is dead off Replit. | `client/src/pages/auth.tsx:38`, `/api/login`. |
| M2 | Sign-in cookie is `secure: true` with no `sameSite`; no CSRF protection on any state-changing route; logout does not clear the cookie. | `replitAuth.ts:35–41`. |
| M3 | No limit on sign-in attempts (12 wrong passwords in a row all answered normally). General limiter is 200 requests / 15 min per IP for all of `/api`, which a normal session on a shared network can hit. | `server/lib/rate-limiter.ts`. |
| M4 | No security headers (no CSP, frame, sniff or referrer headers; `X-Powered-By: Express` exposed). | `curl -I /`. |
| M5 | Any field can be overwritten on update routes ("mass assignment"): `PATCH /api/permits/:id` (can set `userId`, `status`), `PATCH /api/profiles/:id` (can set `userId`), `PATCH /api/vault/field` (any column name), `PATCH /api/directory/:slug` (verification score, opt-out flags), `PATCH /api/public-profiles/:profileId`. | `server/routes.ts:1511, 493, 3694, 4344, 2901`. |
| M6 | Request bodies up to 50 MB are accepted on every route; documents are stored as base64 inside one database row per vehicle. Large uploads will slow every profile query and can exhaust memory. | `server/index.ts:59–67`; `profiles.uploads_json`. |
| M7 | Background crawlers start automatically on boot (truck discovery, enrichment, town coverage every 30 minutes) and write AI-found data into town records without review. | `server/lib/background-jobs-service.ts:79–`; `server/index.ts:137`. |
| M8 | Any signed-in user can trigger server-side downloads and AI work: `fetch-pdf` (server fetches a stored URL), `discover-forms`, `generate-mappings`; and `GET /api/towns/:id/forms` auto-starts a crawl. Cost and abuse risk; `fetch-pdf` is also a server-side request risk if a bad URL gets stored. | `server/routes.ts:1569–1787, 4148`. |
| M9 | Home screen does not answer "what do I do next". It shows eight vanity counters ("Permit load", "Momentum", "Territory"), marketing lines ("Keep the machine learning from you") and badges. | Screenshot `11-dashboard-empty.png`, `48-dashboard-with-permit.png`. |
| M10 | Permit detail screen opens with a red "0% Complete — Missing Required Information (9)" wall, then a paywall, then "Searching for official forms… may take up to 30 seconds" which never resolves without AI keys. | Screenshots `45*.png`. |
| M11 | Setup wizard loses work: the wizard step is saved in the browser but the draft vehicle id is not, so a refresh mid-way leaves the user on step 4 with "No draft profile". Going back to step 2 and forward again creates a duplicate vehicle. | `client/src/pages/onboarding.tsx:61, 220`. |
| M12 | `/admin/test-parsing` is visible to every signed-in user (no role check in the page). | Screenshot `18-admin-test-parsing-nonadmin.png`. |
| M13 | Sign-in redirect accepts any `next` address (`/auth?next=https://evil.example`). | `client/src/hooks/use-auth.ts:103, 112`. |
| M14 | "Find Spots — AI Location Optimizer" is hard-coded sample data about real businesses with invented ratings and "traffic predictions". | `client/src/pages/spots.tsx:35–72` (`MOCK_SPOTS`). |
| M15 | Public marketing claims the product cannot back up: "File food truck permits for every Connecticut town automatically." | `client/index.html:7, 17, 26`. |
| M16 | `SESSION_SECRET` missing is only a warning ("using auto-generated secret") but nothing generates one; the session layer then fails on first request. Portal passwords are encrypted with the session secret if no dedicated key is set, with a fixed salt. | `server/index.ts:41`, `replitAuth.ts:31`, `portal-automation-service.ts:7–13`. |
| M17 | Accessibility: zoom is disabled (`user-scalable=no`), bottom-nav and icon buttons are below 44 px, the permit list's download button only appears on mouse hover, dark theme only by default. | `client/index.html:5`, `permits.tsx:164`. |

### Minor

| # | Item | Evidence |
|---|---|---|
| m1 | 404 page says "Did you forget to add the page to the router?" | `client/src/pages/not-found.tsx`. |
| m2 | Bell icon in the header does nothing. | `top-header.tsx:59`. |
| m3 | New-permit screen flashes "Add a Vehicle First" while vehicles are still loading; no sign-in redirect on that page. | `new-permit.tsx:163`. |
| m4 | Errors use `alert()` in places; server error text is shown raw (`500: {"message":…}`). | `permits.tsx:171`, `queryClient.ts:6`. |
| m5 | `client/public/west-hartford-test.pdf` (332 KB test file) is shipped to every visitor's server. | file listing. |
| m6 | Service worker caches `/` forever under a fixed cache name; a new release can be hidden behind a stale page. | `client/public/sw.js`. |
| m7 | Jargon throughout: "vault", "sync", "Pioneer", "confidence score", "QFO", "COI", "data vault 85%". | all screens. |
| m8 | `AUDIT_REPORT.md` and `replit.md` describe things that are not true of the code (e.g. "Authentication: Good", "Demo data: remove before production", 23 towns). | compared against code. |
| m9 | `logs/` and `uploads/` are written inside the app folder; on autoscale hosting uploaded images disappear on redeploy. | `server/routes.ts:61`, `error-log-service.ts`. |
| m10 | States other than CT are listed as "Coming Soon" in a dropdown. | `new-permit.tsx:356`. |

## Screen by screen

Status key: **works**, **half-built**, **broken**, **confusing**.

| Screen (route) | Status | Notes |
|---|---|---|
| Landing, signed out (`/`) | confusing | Shows the food-truck **directory** ("The most focused place to find food trucks in Connecticut"), not the permit tool. A food-truck owner looking for permit help sees a customer-facing listing site. `landing.tsx` (the permit pitch) exists but is not routed. |
| Sign in / register (`/auth`) | half-built | Email + password register and sign-in work. No reset, no terms/privacy consent, Google button is mislabeled (M1). |
| Setup wizard (`/onboarding`) | broken | Steps 1–5 render; document upload silently does nothing without AI; **Finish always fails** (B4). Step 4 pre-suggests specific stores as suppliers. |
| Home (`/dashboard`) | confusing | Loads. Does not say what to do next (M9). |
| Permits list (`/permits`) | works | List and filters work. Everything is permanently "Draft" (B8). Download button is hover-only. |
| New permit (`/new-permit`) | half-built | Type → town → requirements → save works and creates a permit. Shows unsourced fees as "Estimated Fees" and a "85%" confidence badge (B7). "AI Portal Assistant" asks for the user's town-portal password. "Digital Signature" is collected but not used for anything a town would accept. Save drops the user on the home screen, not on the permit. |
| Permit detail (`/permits/:id`) | half-built / confusing | Loads. No status or expiry controls (B8). Paywall + endless "searching for forms" (M10). PDF generation would return "access denied" for every user (B4). Delete works. |
| Printable packet (inside new permit) | confusing | Prints an "application" PermitPilot invented, with "Permit Fee: $150", "Confidence Score: 85%", "Last Verified: Not verified". Not a town form; a town will not accept it. |
| Directory (`/directory`, `/`) | half-built | Loads 8–20 seeded listings (B11). Map tiles need internet. |
| Truck profile (`/directory/:slug`) | half-built | Loads. Seeded content is invented (B11). Reviews are anonymous and auto-published (B10). |
| Edit listing (`/directory/:slug/edit`) | works (gated) | Non-owners get "Access denied". Owner path needs an approved claim; could not be completed without an admin (B6). |
| Claim flow (`/claim/:slug`) | half-built | Step 1 renders. Creates a vehicle profile and a claim request; approval needs the admin area (B6). |
| Discover (`/discover`) | works | Just redirects to `/directory?view=map`. |
| Spots (`/spots`) | broken (fake) | Hard-coded sample results (M14). |
| Badges (`/badges`) | works | Three badges are awarded for saving a first draft ("Speed Demon", "Cuisine Expert", "First Steps"). Distracts from the job; "Leaderboard" exposes user counts. |
| Profile (`/profile`) | half-built | Vehicle list loads. "Sync Permit Data" fails (B4). Settings buttons are dead (B9). Sign out works. |
| Admin (`/admin`) | broken | Page gate shows for owner but every data call is 401 (B6). 2,530-line screen: pricing, towns, forms, users, reviews, claims, crawler, outreach, orchestrator. |
| Admin test parsing (`/admin/test-parsing`) | broken | Open to all users (M12); needs Gemini. |
| Not found | confusing | Developer wording (m1). |

## API routes (138 in `server/routes.ts`, 4 in auth)

Checked each for: requires sign-in, checks the record belongs to the caller, admin gating.

| Group | Routes | Sign-in | Ownership / role | Result |
|---|---|---|---|---|
| Auth (`/api/auth/*`) | 4 | n/a | n/a | Register/login/logout work. No rate limit, no reset. |
| Uploads (`/api/upload`, `/api/uploads/:filename`) | 2 | upload only | none on read | **Path traversal (B2).** Images only, 5 MB, extension taken from the client's filename. |
| Profiles + documents + parsing (`/api/profiles*`, `/api/documents/parse-gemini`) | 14 | yes | **missing on 11** | **IDOR (B3)**, 500s (B4). |
| Suppliers | 3 | yes | by user id (broken id) | 500 (B4). |
| Permits (`/api/permits*`) | 8 | yes | yes | Works. Mass assignment (M5). Download broken (B4). |
| Validation, portal-assist | 2 | yes | portal-assist does not check `profileId` owner | paywalled. |
| Town forms / discovery / generation (`/api/towns/:townId/forms*`, `/api/pdf-templates`) | 9 | yes | generation checks owner with the broken id | M8, B4. |
| Towns, health districts, leaderboard | 5 | public | n/a | Works. Returns unsourced data (B7). |
| Badges, portal mappings | 2 | yes | by user | Works. |
| Public profiles, reviews | 7 | mixed | yes on writes | Reviews unauthenticated and auto-approved (B10). |
| Billing | 5 | yes (config public, webhook signed) | by user | Unverified; fails cleanly without keys. Webhook rejects unsigned calls. |
| Vault (`/api/vault*`) | 5 | yes | yes | `PATCH /api/vault/field` takes any column name (M5). |
| Submissions / portal credentials / automation | 11 | yes | yes | Not runnable here. Stores users' town-portal passwords. |
| Directory + claims + map pins | 8 | mixed | yes on writes | `GET /api/directory` returns every column, including contact emails and internal flags. |
| Town requests | 1 (+5 admin) | yes | by user | Creating one auto-starts AI research. |
| Admin (`/api/admin/*`) | 47 | yes | admin/owner — **unreachable for email users (B6)** | Non-admins correctly get 401/403. |
| Inbound email webhook | 1 | **none** | none | B10. |

## Security findings (summary)

1. Arbitrary file read, unauthenticated (B2).
2. IDOR on profiles and their documents (B3).
3. Committed owner credential: type = account password; location = `server/seed.ts:11` and git history from
   `99da7c8`; first 6 characters `Permit`. No API keys, tokens or private keys were found in the tree or in
   history (searched for Stripe, SendGrid, Anthropic, Google key patterns, PEM blocks, and password/secret
   literals across all 61 commits).
4. Personal email addresses hard-coded in `server/seed.ts:10` and `server/db.ts:281–285`.
5. No CSRF defence, no `sameSite` on the session cookie (M2).
6. No brute-force limit on sign-in (M3). Passwords are hashed with bcrypt (cost 10) — good.
7. No security headers (M4).
8. Mass assignment on five update routes (M5).
9. Unauthenticated inbound-email webhook and reviews (B10).
10. 50 MB JSON bodies on all routes (M6); file-type check on image upload trusts the browser's MIME type.
11. Admin user list (`/api/admin/users`) selects named columns only — password hashes are not exposed (good).
12. User-supplied review text is stripped of HTML server-side (good); no `dangerouslySetInnerHTML` outside the
    chart component.

## Data-loss and data-quality risks

- Deleting a vehicle (`DELETE /api/profiles/:id`) has no confirmation of ownership (B3) and permits keep a
  dangling reference.
- Uploaded documents live as base64 inside the profile row; one bad PATCH replaces all of them (the wizard sends
  the whole list each time).
- Uploaded images are written to local disk (`uploads/`), which is not persistent on autoscale hosting (m9).
- Schema changes are applied by ad-hoc SQL at startup (`server/db.ts`) plus `drizzle-kit push`; there are no
  migration files, so there is no rollback path.
- The seed runs on every start and overwrites directory listings and the price config.
- Background crawlers can overwrite town coverage fields without review (M7).
