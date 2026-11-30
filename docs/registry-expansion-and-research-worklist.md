# Clarity Intelligence — Operator research expansion and worklist

Date: 2026-11-30

## Benchmark methodology

Primary sources consulted before implementing: [Casino Guru](https://casino.guru/guide/our-casino-reviews) (safety and justified complaints), [AskGamblers](https://www.askgamblers.com/online-casinos/reviews) (editorial rank versus player feedback), [Casino.org](https://www.casino.org/how-we-rate/) (review process), [Casinomeister](https://www.casinomeister.com/becoming-accredited/) (accreditation standards), and [Gambling.com](https://www.gambling.com/in/online-casinos/how-we-review) (country-specific assessment).

Their ratings, claims and accreditation are **not** Clarity's own. Regulatory sources take precedence for licensing or jurisdiction facts.

## Initial 10-operator registry

Previously listed: Stake, Chumba Casino, BetMGM, bet365, Polymarket. Additional draft research records: 888 Casino, Betway, LeoVegas, DraftKings, FanDuel.

The five additional identities, casino/sportsbook categories and recorded *regional* site domains are sourced from the [iGaming Ontario regulated-market website directory](https://igamingontario.ca/en/player/regulated-igaming-market), which displays source accuracy information for 2026-09-01. These listings are **Ontario-specific**, not verified worldwide licensing claims. Clarity has not independently scored these brands.

Details:
- 888 Casino — 888casino.ca; Real-money casino.
- Betway — betway.ca; Real-money casino + Sportsbook.
- LeoVegas — www.leovegas.com; Real-money casino.
- DraftKings — casino.draftkings.com; Real-money casino + Sportsbook.
- FanDuel — casino.fanduel.ca; Real-money casino + Sportsbook.

Each new record is draft. A separate private `public.registry_provenance` table preserves research source name, URL, geography, reference date and caveat. Row-level security restricts direct reads to authorized staff.

## Frontend improvements

- Shared validated `usePublicRegistry()` hook fetches the allowlisted read-only Supabase Edge Function; if unavailable it falls back to the original five local preview records and identifies the fallback source.
- Homepage directory, searchable operator directory, comparison workspace and runtime operator profiles all use this source.
- Operator filters respect *every* category assigned to a platform (rather than only the first two).
- Newly added draft platforms link to dynamic profile pages instead of nonexistent static routes.
- Regional provenance is displayed on the new dynamic research profiles.
- Prevented profile pages from mixing independent Supabase research facts with unrelated temporary SQLite editorial submissions.
- The read-only Edge Function is restricted to 10 allowlisted draft records. The API key in Next.js is a low-privilege public anonymous key; the database service-role key remains only inside Supabase Edge Functions.

## Durable research worklist

Migration `clarity_durable_research_verification_worklist` created `public.research_worklist` with staff-only RLS. Daily Supabase Cron job `clarity-daily-research-worklist` runs 03:25 UTC. The job creates missing tasks for:
1. Regulatory licensing authority
2. Operating company
3. Withdrawal processing
4. Complaint status
5. Responsible-gambling controls
6. Supported jurisdictions

At rollout there are **60 open tasks for 10 draft platforms**. Tasks are **not** evidence or completed research. `clarity_require_verified_evidence_to_resolve_research_tasks` adds a database trigger rejecting resolution unless a current `verification_status='verified'` supporting fact exists.

The authenticated `/staff` page can show the queue and lets editor/admin roles set tasks to open, in-progress or deferred. No manual 'resolved' action exists. No staff account has yet been created or assigned.

## Limitations and follow-up

- This phase does not add independent safety ratings, country-specific licence verification, automatic external crawling, a player complaint intake system or a production-ready editorial CMS.
- The existing Render crawler API and shared-key `/admin` research endpoints still use ephemeral SQLite. Future migration must safely preserve any existing records.
- The read-only preview route permits viewing only a small defined set of draft identities; full publication rules and SEO require more editorial review.
- If the Edge Function fails or a browser blocks its request, static local fallback includes only the earlier five records. The UI labels its data origin.
- Supabase Auth leaked-password-protection is currently disabled and the security advisor reports a warning. This requires a project settings review before staff enrolment.
- The operator records are *not* gambling recommendations. Availability is geography-dependent.
