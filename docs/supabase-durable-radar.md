# Supabase Durable Radar — Deployment and operations

**Implemented:** 2026-11-30. The legacy Render SQLite Radar remains a separate preview and has **not** been migrated or removed.

## Architecture

- **Persistent targets:** public.radar_monitored_targets contains 15 allowlisted HTTPS sites (10 operator starting records and 5 primary benchmark sources).
- **Job queue:** Existing public.crawl_jobs, public.enqueue_job, public.claim_job, public.complete_job and public.fail_job. Daily Cron job clarity-durable-radar-enqueue runs at 01:05 UTC and creates one job per active target per calendar day. Jobs use idempotency keys and per-domain rate limits.
- **Worker:** Supabase Edge Function clarity-radar-worker, running at most one job per invocation, dispatched by Supabase Cron every 10 minutes. No browser credential or database password is exposed.
- **Authorization:** Cron attaches an internal 256-bit random token stored in Supabase Vault. The worker verifies it through a narrowly granted service-role-only RPC before it accesses the job queue. An unauthorized POST was tested and returned HTTP 401.
- **Robots and access:** Worker uses a limited, conservative robots.txt parser; when rules cannot be confidently evaluated, it records robots_review_required instead of crawling. It never follows redirects, requires allowed HTTPS hostnames and imposes strict response/time limits. Access-denied and network errors are recorded as technical outcomes rather than accusations.
- **Observation ledger:** Every processed job records a public.radar_observations row. Successful HTML fetches store a SHA-256 hash, title and short text excerpt. Successful previous/current hashes can create a public.radar_change_flags record with status unverified. Neither differences nor access failures are automatically published as factual operator changes.
- **Visibility:** Staff with assigned Supabase roles may read private Radar tables through RLS; anonymous users cannot. The public read-only preview function returns *aggregated* counts from up to the last 100 observations and change flags, not raw extracted text.

## Verification on rollout

1. First migration was rolled back fully by an existing crawl_jobs.kind check. Added new allowed job type clarity_radar_page without removing existing kinds.
2. Created all three private monitoring tables with RLS and seeded 15 targets.
3. The worker initially failed due to an unqualified pgcrypto digest function in an intentionally empty search_path, and then because the existing queue RPCs were not executable by service_role. Both were corrected with narrowly scoped migrations.
4. Final authorized worker invocation returned HTTP 200, reported outcome robots_review_required and completed a durable queue job. Database inspection confirmed one persisted radar_observations row and one succeeded job.
5. An unauthorized invocation returned HTTP 401.
6. Supabase pg_cron confirmed both scheduling entries active.
7. GitHub API, frontend and PostgreSQL integration jobs passed, and the new /integrity and /staff screens were built successfully.

## Important limitations

- The scheduler is installed and the first job was processed, but **ongoing scans are not guaranteed** on a free plan; monitor Supabase Cron logs and quotas.
- Website access restrictions, robots rules, blocking and anti-bot challenges mean not every target will be crawlable. Successful web access does not prove legal compliance or casino safety.
- The conservative robots parser intentionally flags ambiguous rules for manual review; it is not a full standards-compliant parser. It is appropriate to choose caution rather than bypass restrictions.
- Monitoring data in Supabase starts fresh. Existing history, if any, from the Render SQLite database has not been imported, because that would require a verified export and record reconciliation.
- No operator-specific licence, withdrawal, bonus or complaint assertions have been independently verified based on these text checks.
- Supabase security advisor reports a warning that pg_net is installed in the public schema. pg_net is nonrelocatable on this project. It was not dropped/reinstalled because doing so would interrupt the active scheduler. Auth leaked-password protection also remains unavailable under the current free-plan arrangements.
- User-authenticated staff access still requires an actual staff identity and role; no account was invented or granted privileges.
- The monitoring target allowlist is fixed to the initial 15 hosts. Any domain or rebrand change needs an explicit review and code update.
- Worker queue runs once per 10-minute interval and processes one job per dispatch; 15 daily checks usually need multiple cycles. Failures and backoffs can extend this.

## Operational links

- Supabase project: https://supabase.com/dashboard/project/dvffqttaulvnitdqmvml
- Public research-integrity summary: https://casino-intelligence-preview.onrender.com/integrity
- Staff Radar history (role required): https://casino-intelligence-preview.onrender.com/staff
- Original legacy Radar preview (shared-key controlled): https://casino-intelligence-preview.onrender.com/admin

Next steps: audit recurring job execution, improve source-specific structured extraction, build per-field source provenance and regulatory verification, create staff accounts and migrate legacy SQLite state only when verified and backed up.
