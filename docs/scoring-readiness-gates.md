# Rating readiness: evidence checks, not ratings

This is a conservative **pre-scoring eligibility** workflow added on 2026-11-30.

## Purpose

The database holds zero Clarity safety scores. The new read-only `public.casino_rating_readiness` SQL view shows whether a casino has source-backed documentation for six research pillars before a human analyst may assess a score:

1. Confirmed regulator-specific check with linked source evidence and named reviewer.
2. Verified, source-linked ownership/operating-company fact.
3. Verified, source-linked withdrawal-processing information.
4. Verified, source-linked responsible-gambling controls.
5. Verified, source-linked supported-country information.
6. Verified, source-linked complaint-status assessment.

The view outputs `satisfied_checks`, `required_checks=6`, six booleans and a readiness status. It does not calculate a score, set a confidence score, publish a casino, convert a draft fact into a verified fact or presume that completing these checks makes a casino safe.

## Current result

On rollout, there are ten tracked platform records. **Zero** meet the pre-scoring eligibility conditions; there are zero confirmed regulator checks and zero independently verified structured facts. The application must display **Not rated** rather than a misleading zero or artificially favorable number.

## Security and sourcing

- The view is `security_invoker=true` and read-only, granting SELECT only to authenticated staff roles through underlying RLS.
- Anonymous SELECT privileges on the view are revoked.
- The view reads `casino_facts`, `evidence`, `evidence_links`, `regulatory_verification_checks` and `casinos`, not competitor scores.
- A source URL and recorded verification status are still not sufficient to establish legal compliance or player safety; a separately approved, explainable rating methodology is required.
- Different verticals, such as sportsbooks and prediction markets, may require separate factor models; this checklist is deliberately a general preliminary gate, not a final universal formula.

## Follow-up

Implement analyst/approver workflow with independently evidenced regulator outcomes, resolve conflicts, specify score weights and confidence bands through a published methodology, test with historical cases and introduce an appeal/revision process. Only then enable rated scores in the public interface.

The private staff interface includes `ScoringReadiness`, listing missing documentation per platform.
