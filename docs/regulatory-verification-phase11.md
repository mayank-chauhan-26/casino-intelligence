# Regulatory verification and extraction — Phase 11

Implemented 2026-11-30. The purpose of this phase is to prepare a **source-backed, jurisdiction-aware** research workflow rather than automatically publishing licensing claims.

## Benchmark decisions

The methodology was compared with the current documentation published by Casino Guru, AskGamblers, Casino.org, Casinomeister and Gambling.com. Relevant design choices:
- Separate editorial assessment from player feedback and complaint outcomes.
- Do not transfer competitor scores into Clarity's own rating field.
- Verify licence identity and scope using an official regulator source; brand reputation or a licence badge on a casino homepage is not enough.
- Make country or provincial availability explicit, not global.
- Record conflicting evidence and retain the source URL and date.

Useful benchmark resources:
- https://casino.guru/guide/our-casino-reviews
- https://www.askgamblers.com/online-casinos/reviews
- https://www.casino.org/how-we-rate/
- https://www.casinomeister.com/becoming-accredited/
- https://www.gambling.com/in/online-casinos/how-we-review

## Verified official regulator directories used as research references

- iGaming Ontario: https://igamingontario.ca/en/player/regulated-igaming-market
- UK Gambling Commission: https://www.gamblingcommission.gov.uk/public-register/businesses
- Malta Gaming Authority licensee hub: https://www.mga.org.mt/licensee-hub/

These are references to official registration tools. We did **not** assert that all ten tracked brands are licensed by all these regulators.

## Data structures

`public.regulatory_registers` contains three official registry references and instructions.
`public.regulatory_verification_checks` contains five Ontario-specific cases derived from source-provenance references for 888 Casino, Betway, LeoVegas, DraftKings and FanDuel. Every case starts `awaiting_manual_review`. A confirmed case requires an evidence record, registration number, named reviewer and check timestamp. No case has yet been marked confirmed.

The private `public.radar_extraction_hints` table supports six topics: licence terminology, withdrawal processing, KYC requirements, player-protection terminology, promotion terms and geographic restrictions. Its only purpose is to queue hints from successfully fetched website excerpts. The SQL function `app.extract_radar_research_hints()` runs daily by Supabase Cron at 03:40 UTC and never writes to `casino_facts`, `licences`, `casino_scores` or public reviews.

Only staff with roles in `public.user_roles` may query these tables. The source and case tables have **no direct authenticated write grant** and anonymous read privileges are revoked.

## Verification performed

- Verified three official source rows, five pending Ontario verification cases and zero independently confirmed cases.
- Verified no inferred licensing facts or casino scores were added.
- Tested the extraction function using a synthetic success observation inside a transaction. It detected terminology in four categories. The transaction was rolled back: no synthetic records remain.
- The current two production source observations were `robots_review_required`, so zero production extraction hints were generated. No result was fabricated.
- Verified anonymous users have no table-select privileges.
- Verified the daily extraction Cron job is active.
- Staff dashboard component `RegulatoryDesk` displays source references, jurisdiction-sensitive cases and any future extraction hints. The /staff UI requires a real staff account (none has been enrolled).

## Remaining required development

1. A secure, tested workflow for separate analyst submission and approver verification with evidence URLs and timestamped identities. The database currently blocks unsubstantiated confirmations but no direct writes are enabled.
2. Official licence number, legal entity and authorized domains must be compared against the live regulator record, ideally at least two independent reliable sources where appropriate. Never automatically copy a competitor assertion.
3. Build typed, jurisdiction-aware facts for payment methods, withdrawal restrictions, KYC requirements and bonus terms.
4. Introduce a scored methodology only after test cases, auditability, appeal workflow, conflict handling and editorial review. Rating absent is not rating zero.
5. Create a staff account and assign roles before expecting the private research UI to load.

Current data states are *draft*, *awaiting_manual_review*, or *unverified*. None should be presented as a licensed or safe casino.
