# Clarity Intelligence — Project Status
Last updated: 2026-11-30

## Deployed foundation
- Brand refreshed from CasinoIntel preview to Clarity Intelligence.
- Next.js responsive editorial homepage, operator directory with search and category filter, five static operator research profiles, comparison workspace, safety centre, public research methodology and monitoring admin dashboard.
- Initial records for Stake, Chumba Casino, BetMGM, bet365 and Polymarket, with identity, broad category, recorded domain and explicit verification-pending notices.
- Five primary research benchmarks referenced publicly: Casino Guru, AskGamblers, Casino.org, Casinomeister, Gambling.com.
- Existing Render FastAPI Radar retained, with ten source targets, manually triggered scans, robots-respecting access, error reporting and stored unverified content changes.
- Source code: GitHub main. Render: free Static Site + free Python web service.
- SEO: static generated operator paths, descriptive titles, mobile-responsive pages. Robots currently set to noindex because this is a research preview.

## Verification
- Render frontend build and static export succeeded, generating home, directory, comparison, five profiles, research, safety and admin.
- Render marked the frontend deployment live. External browser requests are not independently confirmed by current execution environment.
- API was previously deployed and reported live; live crawl success and cross-source verification remain unconfirmed.

## Not implemented (despite long-term brief)
- Persistent scalable PostgreSQL database; operator records are currently curated TypeScript seed data, not database-driven.
- Operator detail pages populated from verified licence, banking, complaints or bonus facts.
- Actual independent rating calculations and evidence scores.
- Accounts, complaints submission/moderation, editorial CMS and analyst roles.
- Country-specific pages and regulatory rule engine.
- Official API integrations, structured per-field extraction, reliable scheduled crawls, durable queue, retries across workers.
- News publishing, original evidence-based review writing, realtime notifications, monetization flows.

## Risks and limitations
- Render free web filesystem is ephemeral. SQLite records may disappear after restart/redeploy.
- Manual crawler currently runs in the web server process; background threads can be lost on recycle.
- Free service may sleep, affecting scan completion and UI status.
- Admin controls rely on shared secret key, not full RBAC; site and public API read routes are publicly accessible.
- The platform is **not** an independently verified casino directory yet. No safety rating is currently published.
- Benchmark sites are research sources, not evidence that the listed operator is licensed or safe.
- User requested no paid resources; none have been intentionally provisioned.

## Priority next steps
1. Harden production foundations: secure admin auth, managed persistent PostgreSQL, durable outbox/job queue and retention.
2. Build normalized operator schema with multi-vertical memberships, per-field evidence and source provenance.
3. Add official regulator lookups and authorized benchmark evidence mapping to operators.
4. Implement admin source review, verification workflow, editorial status and audit history.
5. Expand navigation and SEO pages only when content and legal review are substantial enough to avoid thin content.
6. Recheck dependency advisories and preserve green frontend build.


## Phase 2 update — 2026-11-30

### Implemented
- SQLite-backed operator registry with separate operator-to-vertical membership, seeded from the initial five records.
- Public operator API: `GET /api/operators`, `GET /api/operators/{slug}`.
- Protected editorial evidence submissions, queue, approvals/rejections, immutable-attempt audit entries and JSON export.
- Backend input validation: field allowlist, HTTPS source references, category allowlist and duplicate-slug prevention.
- Research directory loads live API records with static seed fallback and includes a generic runtime profile for newly added operators.
- Existing SEO-friendly static operator profiles can display editorially approved source entries with citation URLs.
- Admin forms: submit evidence, approve/reject with rationale, add an operator, export registry.
- CI: GitHub Actions FastAPI endpoint tests and Next.js production build both passed after fixing the client directive.
- Durable PostgreSQL target schema prepared in `database/postgres_schema.sql`; **not deployed**.
- Render Free frontend and API deployed from commit `d1ac99a8620b7a78e69df4221c0344638634f993`; provider marked both live.

### Remaining important blockers
- **Live registry writes are not durable.** Render Free SQLite in `/tmp` disappears on reboot/redeploy. Avoid entering irreplaceable manual findings until connected durable database is implemented.
- Shared secret key does not constitute full analyst accounts, RBAC, or identity attribution.
- Editorial approval does not independently validate factual accuracy; manual source checking required.
- New dynamic operator profiles use a generic query URL during static-hosting phase. Dedicated static SEO routes are generated only for the original five records.
- No independent safety ratings, no real complaint submission, no reliable scheduler or durable job queue.
- Render reports services live; separate browser-level UI and new API route checks are not yet independently confirmed by this agent.
- Render Free PostgreSQL would expire after 30 days and was deliberately **not** created.

## Phase 3: recovery and data protection (2026-11-30)

### Implemented and tested
- Added `GET /api/admin/research-health` for source-evidence counts and editorial activity.
- Added `POST /api/admin/restore` with schema-validated JSON export recovery, restricted to a fresh seed-only registry. Backup import rejects populated editorial state instead of overwriting it.
- Added admin UI for selecting a JSON export, explicitly confirming a restore, inspecting research metrics and explaining temporary storage.
- Added tests for unauthorized imports, corrupt data, idempotence/replay rejection, and recovery of a new operator plus an approved citation.
- Restricted CORS origins to configured trusted frontend origins (default production preview + local Next.js development), rather than allowing arbitrary origins.
- Research notes in `docs/benchmark-audit-2026-11-30.md` document the five required benchmark websites with source links.

### Constraints that still apply
- Backup/restore is a **temporary recovery measure**, not a durable managed database. It requires a human to download and safeguard exports; losing the filesystem before export may still destroy changes.
- RESTORE refuses backups over databases with editorial activity. Do not assume the import UI can merge records into an active database.
- This is not a true private authenticated admin portal: it uses one shared admin key in browser requests. Strong per-user authentication and server-side session management remain necessary.
- A connected permanent PostgreSQL provider (for example an eligible Supabase project) is required before migrating production records, performing recurring monitoring or storing complaints/evidence safely.
- Do not claim that live source crawling or licensing verification is complete.


## Phase 4: durable database integration readiness (2026-11-30)

### Deployed code and verified automated tests
- Added optional PostgreSQL operator data API in `backend/postgres_intelligence.py`, activated only if a PostgreSQL `DATABASE_URL` is configured.
- Tests on GitHub Actions disposable PostgreSQL 16 passed: operator registry and multi-vertical links, source-backed evidence submission, editorial approval, admin protection, status metrics, export, and repeat-safe SQLite backup migration.
- Added `backend/migrate_sqlite_export.py` and `database/POSTGRES_SETUP.md` for carefully controlled import of existing SQLite registry data.
- Improved CORS protection for the API (trusted site origins only).
- Added admin research-health metrics, safeguarded SQLite JSON backup restoration, and mode-aware disabling of SQLite restoration in PostgreSQL mode.
- Added benchmark research memo at `docs/benchmark-audit-2026-11-30.md`.
- Render frontend and API deployments from commit `f0a7c019e877ecadc0000c639b3d9b2981673668` both reported `live`.

### Not yet complete
- No permanent managed PostgreSQL database has been connected. **The live site remains on temporary SQLite.**
- Only operator/editorial records have a PostgreSQL adapter; Radar scan jobs, snapshots and change events still use temporary SQLite.
- No independently verified casino ratings, regulatory integrations, user complaint moderation, or analyst account system.
- The managed database migration requires authorized provider access, schema application, encrypted credentials and controlled transfer/verification of existing data.
- Render deployment and GitHub CI were verified; independent direct browser requests to the live endpoints failed from the execution environment, so UI interaction has not been independently verified.


## Phase 5 — existing Supabase restoration and public preview directory (2026-11-30)

- Existing SHIIF MEDIA free Supabase project `Casino-Intel` restored to `ACTIVE_HEALTHY`.
- Reused its existing `public.casinos`, `casino_domains`, `data_sources`, `evidence`, `casino_facts`, `audit_log` schema instead of applying the older greenfield `ci_*` schema.
- Seeded five **draft** research identities, eight vertical memberships, domains and five primary benchmark sources. No rating or licensing claim was invented.
- Added `platform_verticals` and private `platform_editorial_reviews` with RLS.
- Fixed a SECURITY DEFINER affiliate disclosure view and nine missing FK indexes; Supabase advisor no longer reports those specific warnings. Other warnings remain for a later targeted security pass.
- Deployed Supabase Edge Function `clarity-preview-registry` exposing a narrow **read-only** public research preview (only those five operator identities/domains/categories, never private evidence).
- Next.js directory now attempts to load the Supabase Edge Function with the public anon credential and falls back to the prior API/seed records if unavailable.
- Render frontend deploy `dep-dc6luf95efls7399og3g` reported `live`; the directory build passed in GitHub Actions. Edge Function reported `ACTIVE`. Full authenticated browser retrieval has not been independently confirmed.
- Added `backend/supabase_existing_intelligence.py` for the existing schema, guarded behind server-side `DATABASE_PROVIDER=supabase_existing` and `DATABASE_URL` settings. This **has not been enabled on Render**, and end-to-end administrator evidence writes through it remain unverified.
- **Private research data, scan jobs, scan snapshots and the original admin API remain on temporary SQLite on Render until secure server credentials, a controlled export/migration and integration verification are completed.** Never put PostgreSQL passwords or service-role keys in frontend/public GitHub code.
- Record of real schema changes and remaining integration tasks: `database/SUPABASE_EXISTING_ROLLOUT.md`.


## Phase 6 — 2026-11-30: research quality automation and security hardening

- Applied `clarity_harden_function_search_paths` migration, setting fixed safe search paths for 19 preexisting database functions. Afterward, Supabase security advisors returned **zero findings**. SQL tests verified the weighting utility remains usable. The public schema denies CREATE to anon and authenticated roles.
- Deployed `clarity_daily_private_research_integrity_audits` migration. Supabase Cron job `clarity-daily-research-integrity` runs at **03:15 UTC daily** and stores metrics in `public.research_quality_snapshots` with staff-only RLS.
- Inserted and verified first daily integrity snapshot: 5 platform records, all drafts; 0 missing primary domains; 0 unclassified; 5 sources; 0 missing benchmarks. These are **database completeness** checks, NOT external casino verification.
- Extended JWT-guarded `clarity-preview-registry` Edge Function (v2) to return limited **aggregated** database quality metrics alongside the five explicit research-preview operator records. No raw editorial evidence or personal information is returned.
- Implemented public `/integrity` page with timestamp, data completeness statuses, explicit uncertainty and refresh control; fixed missing mobile navigation by introducing a real mobile menu.
- GitHub frontend build, API tests and PostgreSQL integration tests all passed. Render Static Site deploy `dep-dc6m44m1egvs73filbhg` reported **live**; `/integrity` appeared in generated page list. External browser/Edge Function HTTP response cannot be independently verified from the restricted test environment.
- Verified anonymous role sees 0 draft casino records directly due to RLS.
- Technical runbook: `docs/research-integrity-operations.md`.

**Remaining:** Render private backend still uses temporary SQLite, staff-auth users and `user_roles` remain at 0; the Supabase backend adapter is not enabled because server-only credentials and live migration have not been validated. Database cron does not perform offsite crawling, verify licences or calculate player safety scores.


## Phase 7 — 2026-11-30: staff identity and durable editorial workflow

- New `/staff` route built with password-based Supabase Auth and role-checked staff access. This is an **invite-only** preview and uses in-memory tokens rather than saving refresh credentials locally.
- Staff dashboard reads RLS-protected research quality and editorial review data under the user's Supabase JWT. Server-side authorization comes from the existing `public.user_roles` table; no user-metadata role claims are trusted.
- Deployed `SECURITY INVOKER` database RPCs `submit_research_evidence` and `decide_research_evidence` with explicit staff-role requirements, validation and transactional writes into the **existing Supabase schema**. The two RPCs are denied to anonymous database roles.
- Added a database trigger that prohibits reviewing one's own submission, changing the evidence linkage or altering an already-completed decision.
- Staff portal can submit evidence and review claim details with source links; approval does **not** make unverified casino data verified.
- Supabase advisor returned **zero security findings**; GitHub frontend, API and PostgreSQL test jobs passed. Render static site deployment `dep-dc6n90ff3r2c73ak9nug` was reported **live**.
- **Activation blocker:** No real Supabase Auth accounts or staff roles exist yet. The project owner must explicitly create a confirmed staff identity and assign the correct database role. A real user login/evidence submission/approval test has therefore **not** yet been completed.
- **Legacy migration blocker:** Existing Render `/admin` and scan processing still use the shared key and ephemeral SQLite. They remain available during migration; they are **not** yet protected by the new Supabase staff roles. No confidential database credential was added to Render.
- Setup: `docs/staff-access-activation.md`.


## Phase 9 — 2026-11-30: dependency fixes and Radar endpoint protection

### Implemented and deployed
- FastAPI Radar read routes `GET /api/websites`, `GET /api/scans/latest`, `GET /api/scans/{id}` and `GET /api/changes` now require `X-Admin-Key` with timing-safe comparison. Only `GET /health` remains public. Previously these endpoints exposed scan history and unverified content-change extracts anonymously.
- Radar admin frontend requires the operator to enter and unlock with the existing administrator key before loading private endpoints. It sends the key on all read operations and pauses polling when the key is cleared. It does not persist the key in local storage.
- Added five website monitoring targets: 888 Casino, Betway, LeoVegas, DraftKings and FanDuel. Total scanner targets: 15 (10 operator websites plus 5 research benchmarks). **No claim that all these source crawls succeeded or produced verified facts.**
- Added `backend/test_radar_auth.py` and included it in the GitHub API test job. Explicitly checks that unauthenticated and incorrect-key requests fail with HTTP 403, and authorized requests can retrieve the registry.
- Updated frontend to Next.js `16.4.6` and pinned patched PostCSS `8.5.34` via npm overrides. GitHub production build and dependency audit reported **zero npm vulnerabilities**; no automatic fix of production bugs was claimed.
- Added and committed `frontend/package-lock.json`, generated and validated on a GitHub runner. CI now uses `npm ci` with an enforced failure threshold for high and critical dependency advisories.
- Synced `frontend/tsconfig.json` with Next.js 16's React JSX runtime settings.
- Render API deploy `dep-dc6pe9navr4c739evs20` (commit `1623eb9b...`) and static frontend deploy `dep-dc6penq9lscs73d3lfqg` (same commit) both reported `live`. Backend API, frontend production build and PostgreSQL integration CI jobs passed. **Independent HTTP/browser testing of Render endpoints was unavailable**; do not claim it was done.

### Outstanding security and reliability issues
- Supabase leaked-password protection is only available on Pro and above; the user asked to avoid charges, so it has not been activated. No paid plan was provisioned.
- Legacy Radar authentication uses a shared admin key and in-memory client state, not a complete Supabase Auth-based staff RBAC/session system. The staff-auth workflow still requires a verified staff user and role assignment; `/admin` remains a temporary preview.
- Legacy Radar scanner snapshots and changes still use ephemeral SQLite on Render Free; data may disappear on a restart/redeploy. Backup/export should not be confused with automatic durable retention.
- Scanner runs in background daemon threads inside a web worker and cannot guarantee completion across process restarts.
- No publication of independent casino ratings, official licensing verification, verified player complaints or unreviewed accusations has occurred.


## Phase 10 — 2026-11-30: durable scheduled Radar monitoring

- Implemented native Supabase PostgreSQL Radar data model: `radar_monitored_targets`, `radar_observations`, `radar_change_flags`; enabled staff-only RLS and no anonymous table access.
- Reused the existing `crawl_jobs` and its lease/claim/complete/fail functions; extended the job-kind constraint for `clarity_radar_page`, preserving the original allowed kinds. Seeded 15 sites (10 operator domain records, 5 primary benchmarks).
- Added daily idempotent enqueue job `clarity-durable-radar-enqueue` at 01:05 UTC. Added authenticated Edge Function dispatch job `clarity-radar-worker-dispatch` every 10 minutes, with one source check per invocation.
- Deployed `clarity-radar-worker` Supabase Edge Function. Its dispatch token is generated and stored only in Supabase Vault. A tightly restricted service-role-only RPC validates the token. A request without the token returned HTTP 401.
- Crawler uses fixed HTTPS host allowlist, explicit no-redirect policy, response size and timeout limits and conservative robots.txt checks. Any blocked, ambiguous or inaccessible source is recorded as an access outcome, never as a safety accusation.
- Verified an authorized end-to-end invocation returned HTTP 200, saved one `robots_review_required` observation in Supabase and successfully completed one durable job. Remaining jobs will be eligible for scheduled processing. No verified casino finding is claimed.
- New private Radar history component in `/staff` reads source outcomes with user JWT and staff-only RLS; public `/integrity` displays a narrow aggregated summary returned by the read-only Supabase Edge Function.
- GitHub CI frontend, backend API and PostgreSQL tests passed for the new dashboard build. Dedicated runbook: `docs/supabase-durable-radar.md`.
- The previous Render FastAPI/SQLite Radar remains a **separate legacy preview**, not migrated. Persistent monitoring jobs and observations are now in Supabase, but earlier ephemeral scan history is not imported.
- Supabase security advisor warns about `pg_net` installed in public (the extension is nonrelocatable) and disabled paid-tier leaked-password protection. Neither was hidden or changed without justification.


## Phase 11 — 2026-11-30: source-backed regulatory research and extraction

- Consulted Casino Guru, AskGamblers, Casino.org, Casinomeister and Gambling.com review methodologies and official regulator registers. Competitor ratings are not reused as Clarity scores.
- Added `public.regulatory_registers` with three verified official research references: iGaming Ontario, UK Gambling Commission business register and Malta Gaming Authority licensee hub.
- Added `public.regulatory_verification_checks` with five Ontario-specific manual review cases attached to existing sourced draft records. The schema requires reviewer identity, regulator evidence, check date and a registration number before any case may be marked confirmed. **Zero cases were confirmed.**
- Added private `public.radar_extraction_hints` for licence, withdrawal, KYC, player-protection, promotional terms and country-restriction terminology. Function `app.extract_radar_research_hints()` generates unverified keyword hints from successful Radar source observations, not published facts or scores.
- Scheduled `clarity-daily-extraction-hints` at 03:40 UTC. Tested the extractor with a synthetic observation inside a rolled-back transaction; four categories matched and all test records were discarded. Actual production hints remain 0 because the two existing source observations needed robots review.
- All three tables have RLS, staff-only reads and no anonymous direct access. Supabase privilege checks confirmed anonymous SELECT is denied.
- New `frontend/src/components/RegulatoryDesk.tsx` integrated into the authenticated /staff page, showing official sources, pending jurisdiction cases and candidate hints without claiming that they are verified.
- CI frontend production build, API tests and PostgreSQL integration tests all passed. Render frontend release `dep-dc6pr9pksfps73f7o3t0` triggered; check deployment status before describing it as live.
- Supabase advisor still warns about nonrelocatable pg_net installed in public and disabled leaked-password screening. No subscription upgrade was made. No staff account was invented.
- Documentation: `docs/regulatory-verification-phase11.md`.

Outstanding: build actual analyst/approver regulator evidence decision workflow under Supabase Auth; verify exact licence numbers, legal entities and authorized domains from live regulator records; collect structured payment/KYC data; test a transparent safety rating methodology before publishing any ratings.


## Phase 12 — 2026-11-30: source-backed rating readiness (no calculated ratings)

- Created `public.casino_rating_readiness` with `security_invoker=true`. It checks six prerequisite evidence dimensions: confirmed regulator review; source-backed ownership, withdrawal rules, player protection, country availability and complaint research.
- Reads the existing verified fact and evidence-link records, but does not calculate, recommend or publish any safety score. The status `ready_for_manual_scoring_review` is only a qualification for subsequent human assessment.
- Database queries confirmed 10 tracked platforms, **0** eligible for scoring, and 0 completed evidence prerequisites. No score record has been fabricated.
- Revoked anonymous SELECT and exposed read-only readiness information solely through existing staff RLS; added `ScoringReadiness` to the authenticated /staff research workspace.
- The UI explicitly labels unmet checks `Not verified`, not 0/100 or a poor/unsafe casino judgement.
- Methodology design notes: `docs/scoring-readiness-gates.md`.
- Remaining: independently documented regulator outcomes and verified structured facts, two-person editorial review, a published versioned scoring formula, confidence and appeal controls, and differentiated evaluation by online gaming vertical.


## Phase 13 — 2026-11-30: two-person regulatory evidence review

- Implemented two durable, staff-restricted records: `regulatory_evidence_submissions` stores original source-backed proposed findings; `regulatory_review_decisions` stores a permanent independent decision log.
- Added atomic, role-gated `submit_regulatory_evidence` and `decide_regulatory_evidence` Supabase RPCs. Original records require the official regulator host, observation date, analyst rationale and, when proposing confirmation, the legal entity, registration number and matched recorded website domain.
- Separate reviewer `admin`/`approver` must not be the source author. Approvals update `regulatory_verification_checks` only after a second-person decision; rejections do not mark a licence verified. Direct staff table writes are denied; an immutability trigger protects the submission and decision state.
- New `RegulatoryEvidenceWorkflow` on authenticated `/staff` provides proposal form, review source links, 15-character rationale requirement, approval/rejection controls and decision history.
- Checked anonymous function execution is denied, direct authenticated update/insert to verification tables is denied, and persistent submissions/decisions remain 0; no verified licence or score was fabricated.
- Current Supabase project has **one confirmed administrator account and one admin role** (updated since Phase 12). A second distinct reviewer account is still necessary for true two-person sign-off; real-user sign-in and approval round trip is not yet verified.
- Supabase security advisor flags the two authenticated-executable SECURITY DEFINER functions. They contain explicit staff-role checks and fixed search paths, but need independent security review before public production. Existing pg_net schema and leaked-password warnings persist.
- GitHub frontend, API and PostgreSQL integration tests passed on the implementation. Deployment status to be confirmed before calling it live.
- Complete runbook: `docs/regulatory-two-person-review-phase13.md`.


### Phase 13 hardening and regression tests (2026-11-30)
- Refactored both regulatory submission and independent-decision entry points into public **SECURITY INVOKER** wrappers calling private-schema, tightly role-gated `app.internal_*` implementations. Anonymous callers cannot execute these entry points or mutate the underlying tables.
- Fixed an unqualified `app_role` enum reference under the hardened empty SQL search path that was discovered by negative authorization testing.
- After hardening, Supabase security advisor no longer reports the new authenticated-executable public SECURITY DEFINER warning. Two pre-existing warnings remain: pg_net extension placement and disabled leaked-password screening.
- Tested role-less authenticated calls are denied. An authorized synthetic proposal and same-author review denial were tested in a **rolled-back database transaction**, and row counts confirm 0 surviving proposals, decisions, source evidence or safety scores.
- These are SQL-level security tests, not a substitute for a real separate-account staff UI approval test. No new user was invented; a confirmed admin role already exists and a distinct approver is still needed.


## Phase 14 — 2026-12-01: proposed, versioned and evidence-gated rating methodology

- Studied the five mandatory benchmark methodologies (Casino Guru, AskGamblers, Casino.org, Casinomeister, Gambling.com); deliberately avoided copying rating scores or blacklisting outcomes.
- Introduced **one experimental draft** methodology, `clarity-casino-research-0.1-draft`, stored in existing `scoring_methodologies` with six proposed factors: regulatory assurance 25%, withdrawal fairness 20%, ownership transparency 15%, player protection 15%, jurisdiction clarity 15%, complaints 10%. This draft is intended for real-money casino calibration, not other online gaming verticals.
- Added `rating_methodology_factors`, `rating_assessments`, `rating_assessment_factors`, `rating_evidence_conflicts` with staff-only RLS and no direct public edits. Future assessments need independently verified linked facts, explicit region, factor-by-factor reasoning and a distinct human reviewer.
- Tightened the existing `casino_scores` public-read policy: **only current rated scores for published operators using active methodology** can become publicly accessible. Prevents a draft operator rating from leaking via the earlier permissive policy.
- Added SQL gates to reject published scores from draft/inactive methodologies, missing evidence, wrong jurisdiction, incomplete six-factor input, mathematically inconsistent weighting, absent separate reviewer, low confidence or unresolved source conflicts. Draft assessment creation and invalid approval were exercised in a rolled-back SQL test.
- Added idempotent, source-backed **potential contradiction** detection for verified facts in the same operator, criterion and jurisdiction. Scheduled `clarity-daily-rating-conflicts` at 03:50 UTC. Differences require human review; no automatic accusations or safety conclusions.
- During negative testing, a constraint incorrectly rejected unassigned draft assessments because both reviewer UUIDs were NULL. Fixed the constraint and reran the rollback test successfully.
- Updated `/research` to display the same six-factor draft as the database, replacing an outdated conflicting eight-factor display. Added a staff-only `RatingMethodologyDesk` with weights, version, conflict queue and publication requirements.
- SQL verification confirms **one draft methodology, zero assessment records, zero conflict records, zero rating records, zero score-ready operators**. A synthetic attempted 97/100 current score was rejected and no test records remained.
- Supabase security advisor has only two pre-existing warnings: pg_net extension in public (nonrelocatable), and leaked-password screening disabled. No new paid plan or service added.
- Details, criteria, test scope and required calibration work: `docs/rating-methodology-phase14.md`.

**Next:** End-to-end analyst/approver workflow for six factor inputs under verified, jurisdiction-specific evidence; calibrated historical test cases, contradiction appeal/resolution and explicit methodology activation controls. No Clarity safety ratings should appear until that work is complete.


## Phase 15 — 2026-12-01: authenticated assessment drafts and independent review

- Added private `rating_workflow_events` table for timestamped, role-protected editorial events. Staff clients have SELECT but not direct table mutation grants.
- Deployed role-checked `public.rating_workflow` SECURITY INVOKER wrapper around `app.internal_rating_workflow` in the unexposed app schema. Anonymous callers cannot execute the RPC; verified staff roles and JWT identities are required inside the privileged implementation.
- Implemented draft assessment creation for admin/editor; analyst-only, independently verified source-backed factor entry; submission requiring active methodology, six inputs, readiness, confidence ≥0.8 and no unresolved conflicts; and independent admin/approver decisions. These actions never directly publish `casino_scores`.
- Implemented source-conflict resolution and dismissal with a separate authorized reviewer, rationale and an HTTPS non-demo citation **linked to one of the disputed facts**. The original conflict record remains available.
- Added `AssessmentWorkflow` component to `/staff` with author drafts, factor inputs, reviewer decisions, conflict evidence and a private audit timeline. Users without verified factor facts are shown that evidence is missing rather than invited to invent ratings.
- Fixed a PL/pgSQL variable-shadowing issue found by a transactional SQL smoke test. Retested a real authorized staff role in a **rolled-back transaction**: draft creation succeeded and attempted submission under the experimental methodology was blocked. A role-less authenticated account was also denied.
- Supabase check confirms zero current assessments, factors, workflow events, conflicts and ratings after tests. All synthetic inputs were rolled back.
- GitHub frontend build, API tests and PostgreSQL integration jobs passed for the initial integration commit. Final combined commit verification and Render deployment must be checked separately.
- Outstanding: an independent second approver account; actual verified licensing and operator facts; controlled activation and calibration of versioned methodology; full two-user browser testing and appeal mechanisms.
- Documentation: `docs/rating-assessment-workflow-phase15.md`.
