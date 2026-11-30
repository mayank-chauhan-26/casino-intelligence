# Phase 13 — independent regulatory evidence decisions
**Implemented:** 2026-11-30. **Status:** database workflow installed; staff frontend releasing; human two-person round-trip still needs a second authorized account.

## Benchmarking
We consulted the five default primary casino review benchmarks first:
- Casino Guru: https://casino.guru/guide/our-casino-reviews — reasoned treatment of complaints and source research.
- AskGamblers: https://www.askgamblers.com/complaint-guidelines — distinct player complaints and source evidence.
- Casino.org: https://www.casino.org/editorial-guidelines/ — editorial independence, useful evidence.
- Casinomeister: https://www.casinomeister.com/becoming-accredited/ — ongoing player protection and accreditation standards.
- Gambling.com: https://www.gambling.com/in/online-casinos/how-we-review — region-specific licence and other criteria.

Clarity's approach differs: regulator-submitted source excerpts stay private; a second staff identity is required before adopting a jurisdiction-specific regulatory finding. No competitor score or accreditation is presented as Clarity's own.

## Durable database records
- `public.regulatory_evidence_submissions`: immutable source-backed proposals linked to existing jurisdiction-specific regulator cases and a private `public.evidence` row. Holds proposed outcome (confirmed, not_found or inconclusive), legal entity, registration number, domain, analyst rationale and source observation time.
- `public.regulatory_review_decisions`: immutable one-decision-per-submission audit ledger, with reviewer identity and rationale.
- The five earlier `public.regulatory_verification_checks` remain the authoritative jurisdiction-specific verified-check rows. They do **not** change when an analyst submits research.
- Existing `public.casino_rating_readiness` sees a confirmed regulatory outcome only **after a separate reviewer approves** the source-backed submission.
- No direct public data exposure: both new tables have staff-only RLS and no anonymous read grants.

## Atomic staff RPCs
- `public.submit_regulatory_evidence`: restricted to authenticated `admin` or `editor` users via `app.has_role`. Only accepts HTTPS sources hosted on the recorded official regulator domain or a subdomain; the date cannot be in the future or more than 90 days old. For a proposed positive confirmation it requires a legal entity, registration number and matching recorded operator domain. Creates a private, non-demo evidence record and pending submission together.
- `public.decide_regulatory_evidence`: restricted to a different authenticated `admin` or `approver` identity. Requires at least 15 characters of rationale, prevents self-review, locks the pending proposal and records the decision atomically. Approval updates the existing jurisdiction-specific case; rejection leaves it unconfirmed.
- The public-facing `submit_regulatory_evidence` and `decide_regulatory_evidence` RPCs are **SECURITY INVOKER** wrappers with `PUBLIC`/`anon` execution revoked. Their privileged, fully role-checked implementations live in the unexposed `app` schema as `app.internal_submit_regulatory_evidence` and `app.internal_decide_regulatory_evidence`. The private functions require a valid JWT-linked staff role from `public.user_roles`; the review function also enforces a distinct reviewer. Tables still deny direct browser mutations. Supabase's exposed SECURITY DEFINER warning was cleared after this change. Independent production security review is still recommended.
- Existing evidence-immutability trigger and a new regulatory submission trigger prevent revising original submissions, editing recorded outcomes or self-approval outside the authorized workflow.

## Verification so far
- Database confirms functions exist with fixed empty search paths, anonymous callers have no EXECUTE, and direct authenticated INSERT/UPDATE on the critical tables are denied.
- No regulatory submissions or decisions were fabricated. The database still contains zero confirmed regulator cases and zero Clarity casino scores.
- One confirmed Supabase administrator account and role exist; no second reviewer account is assigned. It is therefore not possible to validate the entire two-person flow with real user credentials yet.
- Tested a synthetic valid analyst submission using an existing administrator JWT claim in a single SQL rollback transaction, and confirmed the author could not approve their own submission. The test left no source, submission or decision records behind. This exercises database authorization logic, **not a real browser sign-in or separate-account approval test**.
- Fixed an empty-search-path role enum qualification bug (`::public.app_role`) found by negative authorization testing.
- Frontend includes the new `RegulatoryEvidenceWorkflow` component inside `/staff`, showing official source links, analyst submissions, independent review queue and decision history.
- GitHub frontend, API and PostgreSQL integration tests passed; live browser login/RPC interaction has not been independently tested.

## Remaining work before publishing regulatory status or ratings
1. Enroll a second confirmed staff account with the `approver` role, distinct from the submitting admin/editor.
2. Run a real submission, rejection and approval test using documented non-sensitive test cases in a staging environment; validate immutable source and audit records.
3. Independently verify current operator legal entities, registration numbers, listed site domains and jurisdictional scope directly with the authoritative registers.
4. Implement signed-in staff sessions and a formal evidence-conflict/appeal workflow.
5. Develop a versioned scoring methodology with explainable factors, confidence, appeals, and publication gates. Until supported by real cases, all operators stay **Not rated**.

## Outstanding Supabase security advisor warnings
- `pg_net` extension installed in public schema (currently non-relocatable in this project).
- Supabase leaked-password protection disabled under the Free plan.
- Privileged implementations are now private-schema only; no public SECURITY DEFINER RPC warning remains.
