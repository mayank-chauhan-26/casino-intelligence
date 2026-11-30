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
