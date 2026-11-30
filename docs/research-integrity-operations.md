# Daily research integrity audits (Supabase)

Implemented on 2026-11-30 for the existing Casino-Intel Supabase project.

## Scheduled job

The Supabase `pg_cron` job `clarity-daily-research-integrity` is active at **03:15 UTC daily**. It calls `app.record_research_quality_snapshot()`, which inserts a new row into `public.research_quality_snapshots`.

An initial snapshot was captured successfully. The table uses RLS, with SELECT restricted to authenticated staff assigned the admin, editor or approver role; anonymous users cannot query the raw table.

The audit records:
- Platform total and number still in draft.
- Missing recorded primary domains and uncategorized records.
- Missing primary research benchmark registrations.
- Pending editorial evidence decisions.
- Unverified facts and evidence captured over 30 days ago.
- Queued, running and failed persistent crawl jobs.
- Published records without a current rated score.

**Important:** these are **database integrity checks**, not live casino website scrapes, fact verification, licensing searches, or a player-safety audit. Zero missing data fields does not mean the data is true.

## Public status

A narrow `clarity-preview-registry` Supabase Edge Function exposes aggregated figures, plus up to five specifically named preliminary platform records, for the public research preview. It does not expose raw private evidence, personally identifying data, complaints, or administrator identities. The function retains JWT verification and the frontend uses only the publishable legacy anonymous API key.

The new website route `/integrity` displays aggregated metrics and their collection timestamp. The public preview remains unverified, and the site is not a production casino-rating engine.

## Checks performed

- Confirmed the `pg_cron` job exists and is enabled.
- First snapshot: 5 platform records, 5 drafts, 0 missing primary domains, 0 unclassified, 5 registered sources, 0 missing primary benchmark registrations.
- Supabase security advisor reported **no findings** after hardening the `search_path` of 19 existing functions. Existing public schema is not CREATE-writable by anonymous or authenticated roles.
- Checked direct anonymous access to `public.casinos`: 0 draft records visible via RLS.
- GitHub CI build and backend integration tests completed successfully.

## Operational follow-up

Before calling this a live intelligence scanner:
1. Connect Render's private backend to Supabase using server-only credentials. Do **not** expose a database URI or service-role key to the browser or GitHub.
2. Migrate the temporary SQLite editorial and crawler state to verified durable tables, with backup and reconciliation.
3. Create a Supabase Auth administrator identity and assign scoped roles via the existing `public.user_roles` table. No admin accounts were present at implementation time.
4. Complete real permitted source checks, evidence reconciliation and official regulatory verification.
5. Review remaining performance advisor notices and plan retention for high-volume crawler history.

Documentation for running Supabase Cron: https://supabase.com/docs/guides/cron
