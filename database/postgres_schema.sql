-- Clarity Intelligence target PostgreSQL schema
-- Prepared for a durable managed PostgreSQL provider. NOT YET DEPLOYED.
-- Deliberately separate editorial outcomes from affiliate relationships.

BEGIN;

CREATE TABLE IF NOT EXISTS ci_operators (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text NOT NULL,
  official_url text NOT NULL CHECK (official_url LIKE 'https://%'),
  lifecycle_status text NOT NULL DEFAULT 'research_pending'
    CHECK (lifecycle_status IN ('research_pending','active','closed','rebranded','unknown')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ci_verticals (
  code text PRIMARY KEY,
  label text NOT NULL
);

INSERT INTO ci_verticals (code,label) VALUES
 ('real_money','Real-money casino'),('crypto','Crypto casino'),
 ('sweepstakes','Sweepstakes'),('social','Social casino'),
 ('sportsbook','Sportsbook'),('prediction','Prediction market'),
 ('poker','Poker'),('bingo','Bingo'),('esports','Esports'),
 ('lottery','Lottery'),('live_dealer','Live dealer'),('hybrid','Hybrid')
ON CONFLICT (code) DO NOTHING;

CREATE TABLE IF NOT EXISTS ci_operator_verticals (
  operator_id uuid NOT NULL REFERENCES ci_operators(id) ON DELETE CASCADE,
  vertical_code text NOT NULL REFERENCES ci_verticals(code),
  PRIMARY KEY(operator_id,vertical_code)
);

CREATE TABLE IF NOT EXISTS ci_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  url text NOT NULL UNIQUE CHECK (url LIKE 'https://%'),
  publisher text NOT NULL,
  source_kind text NOT NULL CHECK (source_kind IN
    ('official_operator','regulator','benchmark','industry_publication','other')),
  robots_status text NOT NULL DEFAULT 'unchecked',
  last_checked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ci_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  operator_id uuid NOT NULL REFERENCES ci_operators(id) ON DELETE CASCADE,
  field_key text NOT NULL,
  claim text NOT NULL,
  source_id uuid NOT NULL REFERENCES ci_sources(id),
  source_observed_at timestamptz,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  review_status text NOT NULL DEFAULT 'pending'
    CHECK(review_status IN ('pending','approved','rejected','conflicting','outdated')),
  reviewed_at timestamptz,
  reviewer_id uuid,
  review_rationale text,
  confidence smallint CHECK(confidence BETWEEN 0 AND 100),
  citation_excerpt text,
  content_sha256 char(64)
);

CREATE INDEX IF NOT EXISTS idx_ci_evidence_operator ON ci_evidence(operator_id, review_status);
CREATE INDEX IF NOT EXISTS idx_ci_evidence_source ON ci_evidence(source_id);
CREATE INDEX IF NOT EXISTS idx_ci_evidence_field ON ci_evidence(field_key);

CREATE TABLE IF NOT EXISTS ci_scan_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  state text NOT NULL DEFAULT 'queued'
    CHECK (state IN ('queued','running','completed','completed_with_errors','failed','cancelled')),
  requested_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  finished_at timestamptz
);

CREATE TABLE IF NOT EXISTS ci_scan_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES ci_scan_jobs(id) ON DELETE CASCADE,
  source_id uuid NOT NULL REFERENCES ci_sources(id),
  state text NOT NULL DEFAULT 'queued',
  attempts integer NOT NULL DEFAULT 0,
  last_error text,
  locked_at timestamptz,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(job_id,source_id)
);

CREATE INDEX IF NOT EXISTS idx_ci_scan_items_queue ON ci_scan_items(state,next_attempt_at);

CREATE TABLE IF NOT EXISTS ci_source_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id uuid NOT NULL REFERENCES ci_sources(id),
  scan_item_id uuid REFERENCES ci_scan_items(id),
  fetched_at timestamptz NOT NULL DEFAULT now(),
  content_sha256 char(64) NOT NULL,
  extracted_text text,
  http_status integer,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS ci_change_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id uuid NOT NULL REFERENCES ci_sources(id),
  prior_snapshot_id uuid REFERENCES ci_source_snapshots(id),
  current_snapshot_id uuid REFERENCES ci_source_snapshots(id),
  detected_at timestamptz NOT NULL DEFAULT now(),
  review_status text NOT NULL DEFAULT 'pending',
  analyst_summary text
);

CREATE TABLE IF NOT EXISTS ci_operator_ratings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  operator_id uuid NOT NULL REFERENCES ci_operators(id),
  overall_score numeric(5,2) CHECK(overall_score BETWEEN 0 AND 100),
  evidence_confidence numeric(5,2) CHECK(evidence_confidence BETWEEN 0 AND 100),
  methodology_version text NOT NULL,
  assessment jsonb NOT NULL,
  approval_status text NOT NULL DEFAULT 'draft'
    CHECK(approval_status IN ('draft','approved','superseded','withdrawn')),
  assessed_at timestamptz NOT NULL DEFAULT now(),
  approved_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_ci_ratings_history ON ci_operator_ratings(operator_id,assessed_at DESC);

CREATE TABLE IF NOT EXISTS ci_complaints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  operator_id uuid NOT NULL REFERENCES ci_operators(id),
  submitter_id uuid,
  allegation text NOT NULL,
  status text NOT NULL DEFAULT 'submitted'
    CHECK(status IN ('submitted','under_review','awaiting_evidence',
    'awaiting_operator_response','resolved','unresolved','rejected')),
  is_independently_verified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);
-- Do not add public policies exposing allegations or evidence attachments.

CREATE TABLE IF NOT EXISTS ci_editorial_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id uuid,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text NOT NULL,
  context jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE ci_operators ENABLE ROW LEVEL SECURITY;
ALTER TABLE ci_operator_verticals ENABLE ROW LEVEL SECURITY;
ALTER TABLE ci_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE ci_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE ci_scan_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE ci_scan_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE ci_source_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE ci_change_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE ci_operator_ratings ENABLE ROW LEVEL SECURITY;
ALTER TABLE ci_complaints ENABLE ROW LEVEL SECURITY;
ALTER TABLE ci_editorial_audit ENABLE ROW LEVEL SECURITY;

-- No public INSERT/UPDATE/DELETE policies. Use server-controlled credentials
-- and explicitly reviewed, minimal public SELECT views once authentication is configured.
COMMIT;
