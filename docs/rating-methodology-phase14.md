# Phase 14: Versioned, evidence-gated rating methodology

Implementation date: 2026-12-01. This is **an experimental draft**, not a live casino safety score, validated scoring formula or gambling recommendation.

## Primary competitor benchmarks studied first

- [Casino Guru methodology](https://casino.guru/guide/our-casino-reviews): Safety Index incorporates complaints, unfair practices, casino size and player protection. **Clarity deliberately does not reproduce its formula or infer undisclosed operator revenues.**
- [AskGamblers](https://www.askgamblers.com/): CasinoRank is a separate operator score from player ratings; licensing, payment options, player protection and complaint resolution inform its assessments. **Clarity separates independently verified findings, complaint allegations and external scores.**
- [Casino.org review process](https://www.casino.org/how-we-rate/): checks banking, withdrawal times, support, privacy and wellbeing. **Clarity emphasizes traceable evidence before assigning factor values.**
- [Casinomeister accreditation](https://www.casinomeister.com/becoming-accredited/): requires player-protection standards, responsive complaint handling and licensing safeguards. **Accreditation by another publisher is not transferred to Clarity.**
- [Gambling.com review process](https://www.gambling.com/in/online-casinos/how-we-review): licensing and security may act as pre-scoring eligibility gates, while regional context matters. **Clarity explicitly blocks premature scoring.**

These sources can have affiliate relationships and distinct commercial models. All Clarity methodology weights below are our own experimental design, **not verified measures of predictive safety**.

## Draft methodology version

Supabase table `public.scoring_methodologies`, version `clarity-casino-research-0.1-draft`, status `draft`, contains the following proposed six-factor, 100-point model for **real-money casino research only**:

| Factor | Draft percentage |
|---|---:|
| Regulatory assurance | 25% |
| Withdrawal fairness | 20% |
| Ownership transparency | 15% |
| Player protection | 15% |
| Jurisdiction clarity | 15% |
| Complaint handling | 10% |
| **Total** | **100%** |

The factors and their research standards are also stored separately in `public.rating_methodology_factors`. A score, if eventually produced after full verification, would be a weighted editorial assessment, **not** the result of automatically copying website keywords, competitor ratings or unscreened player allegations.

The draft does not apply to sweepstakes, social casinos, crypto-only platforms, sportsbooks or prediction markets. Those need additional, independently reviewed vertical-specific criteria.

## Security and audit schema

- `public.rating_assessments` stores **draft** proposed assessments with a fixed methodology version and jurisdiction, author, separate reviewer, evidence confidence and rationale.
- `public.rating_assessment_factors` stores one input score and the specific current, source-linked, independently verified fact supporting each named factor.
- `public.rating_evidence_conflicts` stores unresolved/closed contradictions with source fact references and resolution rationale; by default unresolved findings block assessment approval and rating publication.
- `app.detect_potential_rating_conflicts()`, scheduled at **03:50 UTC daily**, scans current verified, source-backed fact pairs with the same operator, criterion and declared jurisdiction. It records **potential**, not definitive, contradictions. Difference of wording or source date can be a false positive requiring human review.
- All four new tables have staff-only RLS, and no direct anonymous access or browser mutations.
- `public.casino_scores` public SELECT policy now requires **published casino**, `is_current=true`, `status='rated'` and **active methodology**. Draft operator scores cannot leak through the former, broader SELECT policy.
- `app.enforce_rating_publication()` validates the existing `casino_scores` write path. It rejects a rated/current score unless the methodology is active, the six underlying evidence prerequisites are completed, a matching approved independent assessment exists with **six** verified factor inputs, and no unresolved conflict exists.
- `app.enforce_rating_assessment_decision()` blocks approving incomplete, unreviewed, contradictory or mathematically inconsistent weighted assessments. It also insists on the **exact intended jurisdiction** having a reviewed regulator record, avoids transferring a licence between markets, and requires evidence confidence of at least 0.8. The approval reviewer must be a distinct identity from the author.
- `app.validate_rating_factor_input()` rejects factor inputs without a current verified source-linked fact associated with the assessed casino and the methodology's defined factor.
- Neither rating assessment nor conflict tables currently allow direct staff writes; an independently secured editorial workflow will be required before activation.

## Verified tests and known limitations

- Confirmed draft methodology has six factors and weights total 100.
- SQL test attempted inserting a 97/100 current rated score under the draft methodology. **Rejected by database**, no record saved.
- SQL test created an assessment draft, attempted unsupported approval, and rolled back the transaction. **Approval rejected and no synthetic records retained.**
- During testing, a too-strict new constraint initially prevented draft assessments without a reviewer. Fixed: unassigned drafts are permitted; finalized assessments must have distinct identities.
- Production currently has **zero casino_scores**, **zero rating_assessments**, **zero rating_evidence_conflicts**, and **zero score-ready operators**. This is correct given the absence of verified source facts.
- The public Research page now reflects the same six-factor experimental draft (replacing the obsolete, conflicting eight-factor weights). The staff dashboard displays methodology version, proposed weights, factors, evidence confidence threshold and unresolved conflicts.
- No actual calibration studies, complaints intake or full analyst-reviewer browser flow have been completed. **A confidence value is not proof of accuracy**, and 80% is a provisional gating threshold requiring validation.

## Activation milestones

1. Collect jurisdiction-specific verified source evidence and complete an independently reviewed regulatory record for each researched market.
2. Implement controlled staff flows for factor scoring, conflict resolution, appeals, adjudication and legal review.
3. Run retrospective and blinded scoring calibration tests, investigate bias against small operators, publish factor definitions and audit examples, refine weighting as required.
4. Introduce distinct vertical-specific methodologies and score versioning.
5. Only activate/publish a rating after independent approval, public-methodology review, an opportunity for corrections and completed security testing.

Public-facing rating outputs remain **Not rated** until those criteria are met.
