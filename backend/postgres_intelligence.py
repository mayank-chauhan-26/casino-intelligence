"""PostgreSQL-backed Clarity Intelligence operator & editorial research API.

Activate only with a DATABASE_URL starting with postgresql:// or postgres://.
Apply database/postgres_schema.sql to the designated database first.
Existing SQLite Radar scans remain separate and ephemeral until migrated.
"""
import json
import os
from urllib.parse import urlparse

import psycopg
from psycopg.rows import dict_row
from fastapi import APIRouter, Header, HTTPException
from fastapi.encoders import jsonable_encoder

from intelligence import (
    EvidenceInput, DecisionInput, OperatorInput, check_admin,
    SEED_OPERATORS, utcnow
)

router = APIRouter()
DSN = os.environ.get("DATABASE_URL", "")
VERTICAL_CODES = {
    "Real-money casino":"real_money",
    "Crypto casino":"crypto",
    "Sweepstakes":"sweepstakes",
    "Social casino":"social",
    "Sportsbook":"sportsbook",
    "Prediction market":"prediction",
    "Poker":"poker",
    "Bingo":"bingo",
    "Esports":"esports",
    "Lottery":"lottery",
    "Live dealer":"live_dealer",
    "Hybrid":"hybrid"
}
VERTICAL_LABELS = {code:label for label,code in VERTICAL_CODES.items()}

def pg():
    return psycopg.connect(DSN, row_factory=dict_row, connect_timeout=8)

def select(sql, params=()):
    with pg() as con:
        return list(con.execute(sql,params).fetchall())

def audit(con, action, kind, entity_id, context):
    con.execute("""INSERT INTO ci_editorial_audit(actor_id,action,entity_type,entity_id,context)
                   VALUES(NULL,%s,%s,%s,%s::jsonb)""",
                (action,kind,str(entity_id),json.dumps(context)))

def initialize_postgres_registry():
    """Seed only identity+category data; never invent licensing or safety claims."""
    with pg() as con:
        con.execute("SELECT 1 FROM ci_operators LIMIT 1")
        for slug,name,url,verticals in SEED_OPERATORS:
            con.execute("""INSERT INTO ci_operators(slug,name,official_url)
                           VALUES(%s,%s,%s) ON CONFLICT(slug) DO NOTHING""",
                        (slug,name,url))
            row=con.execute("SELECT id FROM ci_operators WHERE slug=%s",(slug,)).fetchone()
            for label in verticals:
                con.execute("""INSERT INTO ci_operator_verticals(operator_id,vertical_code)
                               VALUES(%s,%s) ON CONFLICT DO NOTHING""",
                           (row["id"], VERTICAL_CODES[label]))

def get_full_operator(slug):
    items=select("""SELECT id,slug,name,official_url,lifecycle_status,created_at
                    FROM ci_operators WHERE slug=%s""",(slug,))
    if not items:
        raise HTTPException(status_code=404,detail="Operator not found")
    result=items[0]
    categories=select("""SELECT vertical_code FROM ci_operator_verticals
        WHERE operator_id=%s ORDER BY vertical_code""",(result["id"],))
    result["verticals"]=[VERTICAL_LABELS.get(x["vertical_code"],x["vertical_code"]) for x in categories]
    result["status"]=result.pop("lifecycle_status")
    approved=select("""SELECT e.field_key,e.claim,s.url AS source_url,
                    s.source_kind,e.submitted_at AS captured_at,e.reviewed_at
                    FROM ci_evidence e
                    JOIN ci_sources s ON s.id=e.source_id
                    WHERE e.operator_id=%s AND e.review_status='approved'
                    ORDER BY e.reviewed_at DESC""",(result["id"],))
    result["approved_evidence"]=approved
    result["evidence_summary"]=select("""SELECT review_status AS status,COUNT(*) AS count
            FROM ci_evidence WHERE operator_id=%s GROUP BY review_status""",(result["id"],))
    result["rating"]=None
    result["licence_independently_verified"]=False
    return jsonable_encoder(result)

@router.get("/api/operators")
def operators():
    values=select("""SELECT id,slug,name,official_url,lifecycle_status AS status,created_at
                 FROM ci_operators ORDER BY name""")
    for row in values:
        cats=select("""SELECT vertical_code FROM ci_operator_verticals WHERE operator_id=%s
                       ORDER BY vertical_code""",(row["id"],))
        row["verticals"]=[VERTICAL_LABELS.get(x["vertical_code"],x["vertical_code"]) for x in cats]
        row["approved_evidence_count"]=select("""SELECT COUNT(*) AS n FROM ci_evidence
                            WHERE operator_id=%s AND review_status='approved'""",(row["id"],))[0]["n"]
    return jsonable_encoder(values)

@router.get("/api/operators/{slug}")
def operator(slug:str):
    return get_full_operator(slug)

@router.get("/api/admin/evidence")
def evidence_queue(x_admin_key:str=Header(default=""),status:str="pending"):
    check_admin(x_admin_key)
    if status not in ("pending","approved","rejected","all"):
        raise HTTPException(status_code=422,detail="Invalid review status")
    where="" if status=="all" else "WHERE e.review_status=%s"
    args=() if status=="all" else (status,)
    results=select(f"""SELECT e.id,o.name AS operator_name,o.slug AS operator_slug,
         e.field_key,e.claim,s.url AS source_url,s.source_kind,
         e.review_status AS status,e.submitted_at AS captured_at,
         e.reviewed_at,e.review_rationale AS review_reason
         FROM ci_evidence e JOIN ci_operators o ON o.id=e.operator_id
         JOIN ci_sources s ON s.id=e.source_id {where}
         ORDER BY e.submitted_at DESC LIMIT 200""",args)
    for x in results:
        x["supporting_notes"]=""
    return jsonable_encoder(results)

@router.post("/api/admin/evidence",status_code=201)
def submit_evidence(payload:EvidenceInput,x_admin_key:str=Header(default="")):
    check_admin(x_admin_key)
    with pg() as con:
        operator=con.execute("SELECT id FROM ci_operators WHERE slug=%s",(payload.operator_slug,)).fetchone()
        if not operator:
            raise HTTPException(status_code=404,detail="Operator not found")
        publisher=urlparse(payload.source_url).hostname or "unknown"
        con.execute("""INSERT INTO ci_sources(url,publisher,source_kind)
           VALUES(%s,%s,%s) ON CONFLICT(url) DO NOTHING""",
             (payload.source_url,publisher,payload.source_kind))
        src=con.execute("""SELECT id,source_kind FROM ci_sources WHERE url=%s""",
            (payload.source_url,)).fetchone()
        if src["source_kind"]!=payload.source_kind:
            raise HTTPException(status_code=409,detail="Existing source has a different classification")
        result=con.execute("""INSERT INTO ci_evidence
         (operator_id,field_key,claim,source_id,citation_excerpt)
         VALUES(%s,%s,%s,%s,%s) RETURNING id""",
         (operator["id"],payload.field_key,payload.claim,src["id"],
          payload.supporting_notes)).fetchone()
        audit(con,"evidence_submitted","evidence",result["id"],
             {"operator_slug":payload.operator_slug,"field":payload.field_key})
        return {"id":str(result["id"]),"status":"pending",
                "message":"Recorded for editorial review, not independently verified"}

@router.post("/api/admin/evidence/{evidence_id}/decision")
def decide_evidence(evidence_id:str,payload:DecisionInput,x_admin_key:str=Header(default="")):
    check_admin(x_admin_key)
    with pg() as con:
        try:
            row=con.execute("""UPDATE ci_evidence SET review_status=%s,reviewed_at=now(),
                      review_rationale=%s WHERE id=%s::uuid AND review_status='pending'
                      RETURNING id""",(payload.decision,payload.reason,evidence_id)).fetchone()
        except psycopg.errors.InvalidTextRepresentation:
            raise HTTPException(status_code=404,detail="Evidence record not found")
        if not row:
            exists=con.execute("SELECT 1 FROM ci_evidence WHERE id=%s::uuid",(evidence_id,)).fetchone()
            raise HTTPException(status_code=409 if exists else 404,
                 detail="Only pending records can be decided" if exists else "Evidence record not found")
        audit(con,"editorial_decision","evidence",evidence_id,
              {"decision":payload.decision,"reason":payload.reason})
    return {"id":evidence_id,"status":payload.decision,
            "notice":"Editorial approval is not independent regulatory verification"}

@router.post("/api/admin/operators",status_code=201)
def add_operator(payload:OperatorInput,x_admin_key:str=Header(default="")):
    check_admin(x_admin_key)
    with pg() as con:
        row=con.execute("""INSERT INTO ci_operators(slug,name,official_url)
                  VALUES(%s,%s,%s) ON CONFLICT(slug) DO NOTHING RETURNING id""",
                  (payload.slug,payload.name,payload.official_url)).fetchone()
        if not row:
            raise HTTPException(status_code=409,detail="Operator slug already exists")
        for label in payload.verticals:
            con.execute("""INSERT INTO ci_operator_verticals(operator_id,vertical_code)
                   VALUES(%s,%s)""",(row["id"],VERTICAL_CODES[label]))
        audit(con,"operator_created","operator",row["id"],{"slug":payload.slug})
    return {"slug":payload.slug,"status":"research_pending",
            "notice":"Requires source verification"}

@router.get("/api/admin/audit")
def audit_history(x_admin_key:str=Header(default="")):
    check_admin(x_admin_key)
    return jsonable_encoder(select("""SELECT id,action,entity_type AS object_type,
                        entity_id AS object_id,context AS details,created_at
                        FROM ci_editorial_audit ORDER BY id DESC LIMIT 200"""))

@router.get("/api/admin/export")
def export_registry(x_admin_key:str=Header(default="")):
    check_admin(x_admin_key)
    return jsonable_encoder({"exported_at":utcnow(),"storage_warning":"Durable Postgres mode. Keep independent encrypted exports.",
       "operators":select("SELECT * FROM ci_operators"),
       "operator_verticals":select("SELECT * FROM ci_operator_verticals"),
       "evidence_records":select("SELECT * FROM ci_evidence"),
       "editorial_audit":select("SELECT * FROM ci_editorial_audit")})

@router.get("/api/admin/research-health")
def research_health(x_admin_key:str=Header(default="")):
    check_admin(x_admin_key)
    count=select("SELECT COUNT(*) AS count FROM ci_operators")[0]["count"]
    pending=select("SELECT COUNT(*) AS count FROM ci_operators WHERE lifecycle_status='research_pending'")[0]["count"]
    approved=select("SELECT COUNT(*) AS count FROM ci_evidence WHERE review_status='approved'")[0]["count"]
    statuses=select("SELECT review_status AS status,COUNT(*) AS count FROM ci_evidence GROUP BY review_status")
    recent=select("""SELECT created_at,action,entity_type FROM ci_editorial_audit
                     ORDER BY id DESC LIMIT 10""")
    return jsonable_encoder({
      "operators":count,"research_pending":pending,
      "evidence_by_status":{r["status"]:r["count"] for r in statuses},
      "approved_evidence_entries":approved,
      "independently_verified_ratings":0,
      "storage":"postgresql","last_editorial_actions":recent,
      "backup_recommended":True
    })

@router.post("/api/admin/restore")
def no_restore_on_postgres(x_admin_key:str=Header(default="")):
    check_admin(x_admin_key)
    raise HTTPException(status_code=409,
       detail="JSON recovery is only available for fresh SQLite preview databases. Use controlled PostgreSQL migrations and backups.")
