# Benchmark research: 2026-11-30

This research is a reference for Clarity Intelligence product development. Third-party methodologies, claims and scores must not be treated as Clarity's own.

## Primary benchmark findings

1. **Casino Guru**: Safety Index and a review process emphasise casino safety, fairness and justified complaint history. Their new Player Protection Index is presented as part of safety coverage. See [review methodology](https://casino.guru/guide/our-casino-reviews), [casino reviews](https://casino.guru/casino-reviews) and [Player Protection Index announcement](https://casino.guru/news/gambling-industry/casino-guru-launches-player-protection-index--new-metric-in-the-safety-index-11234).
   - Clarity implication: record each responsible-gambling control as separately sourced evidence, not one opaque badge. Treat their scores as attributed third-party signals only.

2. **AskGamblers**: Complaint intake requires review, evidence gathering and status tracking; published complaint history appears in operator reviews and an intelligence dashboard. See [complaint submission](https://www.askgamblers.com/submit-complaint), [process](https://www.askgamblers.com/complaint-guidelines), and [complaints intelligence](https://www.askgamblers.com/intelligence/complaints).
   - Clarity implication: complaints must have states, redaction, verified operator replies, evidence access controls, appeal/response and distinction between allegation, resolution and substantiated finding. Do not expose unreviewed sensitive submissions.

3. **Casino.org**: A publicly described multi-step review process spans trust/security, game/product experience, withdrawals and other practical factors. See [how we rate](https://www.casino.org/how-we-rate/) and [about](https://www.casino.org/about/).
   - Clarity implication: use consistent review section hierarchy, editorial explanation, payment details, cited factual claims, and a review timestamp. Do not copy proprietary scoring processes.

4. **Casinomeister**: Accreditation is a continuing status, conditional on operator standards and player experience. See [becoming accredited](https://www.casinomeister.com/becoming-accredited/) and [accredited casinos](https://www.casinomeister.com/online-casinos/accredited/).
   - Clarity implication: distinguish verified licensing, third-party accreditation, internal assessments and open risk flags. Changes in status should create review events, not silently overwrite history.

5. **Gambling.com**: Its publicly described review methodology uses a structured process, and country-specific editions adapt content to different markets. See [India methodology](https://www.gambling.com/in/online-casinos/how-we-review) and [US methodology](https://www.gambling.com/us/online-casinos/how-we-review).
   - Clarity implication: licence and eligibility data should be jurisdiction-scoped, rather than globally extrapolated.

## Original Clarity solution

- **Evidence ledger**: claim, field, source URL, source type, captured date, reviewer rationale, editorial status.
- **Operator identity**: one record associated with multiple verticals.
- **Monitoring versus publication**: crawled text differences remain unverified until editorial review.
- **No auto-ratings**: missing evidence does not improve scores. Formal score publication requires methodology and sufficient corroboration.
- **Editorial protection**: admin tools separate from public records; public pages show only approved evidence.
- **Continuous monitoring**: consult all five benchmarks on each data audit via permitted access, log blocked sources, and prefer official regulator databases for licensing checks.

## Current limitations

This note documents publicly available descriptions of competitor methodology, not an independent audit of their actual proprietary processes. Their site content can change. The initial Clarity API has a manual evidence workflow but does **not yet** provide complaint intake, regulator verification integrations, durable storage, identity-based review accounts, or jurisdiction-specific scoring.
