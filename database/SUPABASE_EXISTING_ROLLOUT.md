# Supabase existing-schema rollout — 2026-11-30

## Current status

Supabase project `Casino-Intel` in organization `SHIIF MEDIA` restored to `ACTIVE_HEALTHY` on Free plan. The pre-existing schema already included casino brands, licences, regulatory data, evidence, research facts, reviews, scoring methodologies, data sources, audit logs and crawl jobs; it should be reused rather than replaced by parallel `ci_*` tables.

### Applied migrations

1. `clarity_platform_verticals_and_seed_registry`: added `public.platform_verticals` with RLS staff/public visibility rules; inserted five **draft** brand records (Stake, Chumba Casino, BetMGM, bet365, Polymarket), eight platform/category memberships, and recorded hostnames; registered Casino Guru, AskGamblers, Casino.org, Casinomeister and Gambling.com as primary external benchmark sources. Hardened the public operator policy to require at least one **published** associated casino, instead of any unpublished one.
2. `clarity_secure_affiliate_disclosure_view`: changed `public.v_affiliate_disclosures` to `security_invoker=true`, so it cannot bypass RLS as its owner.
3. `clarity_foreign_key_performance_indexes`: added nine missing foreign-key indexes reported by Supabase's advisors.
4. `clarity_editorial_review_queue_existing_evidence`: added private `public.platform_editorial_reviews` linked to the existing `casino_facts` and `evidence` tables. Status is pending, approved or rejected; review decision requires rationale. RLS allows approved staff roles only, not anonymous readers.

### Verified

Supabase SQL checked five draft brands, eight vertical memberships, five research benchmark sources, no review submissions and enabled RLS. The security advisor no longer reports the earlier SECURITY DEFINER view; other warnings about mutable function search paths and multiple permissive RLS policies remain for a separate, carefully reviewed security pass. No independently verified casino safety ratings or regulatory facts were inserted.

### Backend status

`backend/supabase_existing_intelligence.py` is a newly written adapter matching this *existing* schema; it requires both a server-only `DATABASE_URL` and `DATABASE_PROVIDER=supabase_existing`. Until these variables are configured in the Render API service, the live API uses temporary SQLite and the new Supabase records are not being served through it. **Do not expose the PostgreSQL password or URL to the browser, NEXT_PUBLIC variables, GitHub source, or chat.**

The adapter is not yet verified end-to-end against the live Supabase connection. Do **not** enable it on production before checking any existing SQLite records for export, validating database credentials and role permissions, and running the research API smoke tests. A separate scan/job migration remains necessary because the Radar endpoints still use SQLite.

### Important architecture distinction

`database/postgres_schema.sql` and `backend/postgres_intelligence.py` were an earlier greenfield `ci_*` PostgreSQL prototype. They are *not* the target for this Supabase project, which already contains a richer schema. Prefer `supabase_existing_intelligence.py` when integrating this existing project; avoid applying the older greenfield schema there.

### Project limitations

- Admin research access still uses a shared key, not per-analyst authentication.
- Editorial approval does not independently verify licence or payment assertions.
- No complaints moderation, verified safety-score publication, or scheduled cross-source crawler is ready.
- Data source references are pointers for benchmarking, not automatic external endorsements.
