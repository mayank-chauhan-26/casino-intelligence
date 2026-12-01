# Phase 15 — Controlled assessment entry and independent editorial decisions

Date: 2026-12-01. This release adds an authenticated, **nonpublishing** internal rating workflow to Clarity Intelligence's existing Supabase project and Next.js staff portal.

## Benchmark methodology

The five mandatory sources were visited on 2026-12-01:
- Casino Guru: https://casino.guru/guide/our-casino-reviews (safety assessment and complaints).
- AskGamblers: https://www.askgamblers.com/ (CasinoRank, complaint classifications and player feedback).
- Casino.org: https://www.casino.org/how-we-rate/ (structured review checks).
- Casinomeister: https://www.casinomeister.com/becoming-accredited/ (player protection and accreditation).
- Gambling.com: https://www.gambling.com/in/online-casinos/how-we-review (jurisdiction-sensitive editorial research).

Their methods and ratings are not copied or represented as Clarity's own. Clarity's proposed six-factor `clarity-casino-research-0.1-draft` remains uncalibrated and **draft**, not an approved safety index.

## Implemented

New table `public.rating_workflow_events`: append-only via the internal RPC, recording actor, subject, event type, rationale and timestamp. RLS allows only assigned staff read access. Browser roles do not receive direct write grants.

New role-controlled RPC `public.rating_workflow` uses `SECURITY INVOKER` as an API wrapper for the privileged, unexposed `app.internal_rating_workflow`. Public/anonymous execution is explicitly revoked; authenticated users must additionally pass server-side `app.has_role` and identity checks. No service-role/database credential is exposed to the frontend.

Actions available:
1. `create`: admin/editor creates a private draft tied to an operator, versioned methodology, exact jurisdiction and analyst identity.
2. `factor`: only original analyst may enter/replace individual factor scores; each requires a **current, verified, source-linked non-demo fact** with a matching criterion for the factor. The existing factor validation trigger also applies.
3. `submit`: requires active (not draft) methodology, all six factors, score reconciliation, evidence confidence of at least 0.8, verified readiness and no unresolved conflicts. It records an `under_review` assessment but never publishes a score.
4. `approve`/`reject`: requires a distinct administrator/approver, 25-character reviewer rationale and database checks covering exact jurisdiction and independently verified sources. An internal approval never writes `casino_scores` automatically.
5. `reconcile_conflict`/`dismiss_conflict`: requires a separate reviewer where a raiser exists, an existing non-demo HTTPS evidence record **linked to one of the disputed facts**, and reasoned judgement. It preserves the original contradiction and final outcome.

Public/staff UI: `frontend/src/components/AssessmentWorkflow.tsx` on `/staff`, with draft creation, factor scoring, independent decisions, conflict evidence resolution and audit timeline. It displays missing evidence rather than guessing factor values.

## Testing

- The first synthetic transaction exposed a PL/pgSQL variable name shadowing a table alias. Fixed `app.internal_rating_workflow` and reran the same test successfully.
- In a transaction rolled back in full, an authorized existing administrator created a draft and attempted to submit it with a **draft methodology**. The submission was correctly blocked.
- A role-less authenticated caller was denied by the RPC. Anonymous callers have no execute permission.
- Confirmed no direct authenticated INSERT/UPDATE permission exists for the assessments, factor inputs or workflow event records.
- GitHub CI frontend build, API tests and isolated PostgreSQL integration checks passed. **The GitHub PostgreSQL test is not equivalent to a full live Supabase two-person review test**; role-based SQL checks were performed separately.
- No fabricated operator fact, final score, approved assessment or contradiction was saved.

## Outstanding requirements

- One verified administrator currently has a staff role. For a real two-person approval test, the owner must invite a **different trusted human reviewer** to Supabase Auth and assign them `approver`, without sharing passwords/tokens.
- The first evidence-backed assessment also needs current official regulatory information, independently verified source facts and an active calibrated methodology. No casino currently satisfies those requirements.
- Do not activate the experimental methodology or publish ratings until scoring bias tests, historical calibration, source disputes, player-safety checks and editorial governance are completed.
- The source conflict resolution flow requires a source linked to a disputed fact and should gain a further operator-level independent arbitration review before production.
- The current draft UI is a first authenticated editorial tool, not a production moderation system; real browser interactions have not yet been independently tested.

No paid infrastructure was added.
