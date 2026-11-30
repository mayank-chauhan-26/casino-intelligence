"""Clarity Intelligence adapter for the pre-existing Supabase Casino-Intel schema.

Select with DATABASE_PROVIDER=supabase_existing and a server-side DATABASE_URL.
Unlike the ci_* proof-of-concept schema, this uses the project's existing
public.casinos, casino_facts, evidence, and editorial-review tables.

Important: Editorial approval is NOT regulatory fact verification.
"""
import json
import os
from uuid import UUID
from urllib.parse import urlparse

import psycopg
from psycopg.rows import dict_row
from fastapi import APIRouter, Header, HTTPException
from fastapi.encoders import jsonable_encoder

from intelligence import EvidenceInput, DecisionInput, OperatorInput, check_admin, utcnow

router = APIRouter()
DSN = os.environ.get("DATABASE_URL", "")

SOURCE_TYPES = {
    "official_operator": "official_site",
    "regulator": "regulator_register",
    "benchmark": "third_party",
    "industry_publication": "third_party",
    "other": "document",
}

def db():
    if not DSN.startswith(("postgresql://","postgres://")):
        raise RuntimeError("Server-only PostgreSQL DATABASE_URL is required")
    return psycopg.connect(DSN, row_factory=dict_row, connect_timeout=8)

def query(sql,params=()):
    with db() as conn:
        return list(conn.execute(sql, params).fetchall())

def check_schema():
    with db() as con:
        required = [
            "public.casinos", "public.platform_verticals", "public.casino_domains",
            "public.casino_facts", "public.evidence", "public.evidence_links",
            "public.platform_editorial_reviews", "public.audit_log",
        ]
        missing = [
            name for name in required if con.execute(
                "SELECT to_regclass(%s) AS table_name",(name,)
            ).fetchone()["table_name"] is None
        ]
        if missing:
            raise RuntimeError("Missing Supabase schema tables: " + ",".join(missing))

def trace(con,action,entity_type,entity_id,data):
    con.execute("""INSERT INTO public.audit_log(action,entity_type,entity_id,after_data)
        VALUES(%s,%s,%s,%s::jsonb)""",
        (action, entity_type,entity_id,json.dumps(data)))

def get_verticals(conn,casino_id):
    return [r["vertical"] for r in conn.execute(
        "SELECT vertical FROM public.platform_verticals WHERE casino_id=%s ORDER BY vertical",
        (casino_id,)).fetchall()]

def get_site(conn,casino_id):
    row=conn.execute("""SELECT domain FROM public.casino_domains
        WHERE casino_id=%s ORDER BY is_primary DESC,first_seen_at ASC LIMIT 1""",
        (casino_id,)).fetchone()
    return "https://"+row["domain"]+"/" if row else ""

APPROVED = """SELECT f.criterion AS field_key,
        f.value->>'claim' AS claim,e.url AS source_url,
        e.kind::text AS source_kind,
        e.captured_at,e.captured_at AS captured_at,r.reviewed_at
    FROM public.platform_editorial_reviews r
    JOIN public.casino_facts f ON f.id=r.casino_fact_id
    JOIN public.evidence e ON e.id=r.evidence_id
    WHERE f.casino_id=%s AND r.status='approved'
    ORDER BY r.reviewed_at DESC"""

@router.get("/api/operators")
def operators():
    with db() as con:
        rows=con.execute("""SELECT id,slug,name,publication_status::text AS status,
                              created_at FROM public.casinos ORDER BY name""").fetchall()
        for row in rows:
            row["verticals"]=get_verticals(con,row["id"])
            row["official_url"]=get_site(con,row["id"])
            row["approved_evidence_count"]=con.execute("""SELECT count(*) AS total
                FROM public.platform_editorial_reviews r
                JOIN public.casino_facts f ON f.id=r.casino_fact_id
                WHERE f.casino_id=%s AND r.status='approved'""",
                (row["id"],)).fetchone()["total"]
        return jsonable_encoder(rows)

@router.get("/api/operators/{slug}")
def operator(slug: str):
    with db() as con:
        row=con.execute("""SELECT id,slug,name,publication_status::text AS status,
             created_at FROM public.casinos WHERE slug=%s""",(slug,)).fetchone()
        if not row:
            raise HTTPException(status_code=404,detail="Operator not found")
        row["verticals"]=get_verticals(con,row["id"])
        row["official_url"]=get_site(con,row["id"])
        row["approved_evidence"]=list(con.execute(APPROVED,(row["id"],)).fetchall())
        row["evidence_summary"]=list(con.execute("""SELECT r.status,count(*) AS count
            FROM public.platform_editorial_reviews r
            JOIN public.casino_facts f ON f.id=r.casino_fact_id
            WHERE f.casino_id=%s GROUP BY r.status""",(row["id"],)).fetchall())
        row["rating"]=None
        row["licence_independently_verified"]=False
        return jsonable_encoder(row)

@router.get("/api/admin/evidence")
def review_queue(x_admin_key: str = Header(default=""), status: str = "pending"):
    check_admin(x_admin_key)
    if status not in ("pending","approved","rejected","all"):
        raise HTTPException(status_code=422,detail="Invalid status")
    restriction="" if status=="all" else "WHERE r.status=%s"
    params=() if status=="all" else (status,)
    return jsonable_encoder(query(f"""SELECT r.id, c.name AS operator_name,
       c.slug AS operator_slug,f.criterion AS field_key,
       f.value->>'claim' AS claim,e.url AS source_url,e.kind::text AS source_kind,
       e.excerpt AS supporting_notes,r.status,r.submitted_at AS captured_at,
       r.reviewed_at,r.review_reason
       FROM public.platform_editorial_reviews r
       JOIN public.casino_facts f ON f.id=r.casino_fact_id
       JOIN public.casinos c ON c.id=f.casino_id
       JOIN public.evidence e ON e.id=r.evidence_id
       {restriction} ORDER BY r.submitted_at DESC LIMIT 200""",params))

@router.post("/api/admin/evidence",status_code=201)
def submit_evidence(payload: EvidenceInput,x_admin_key: str=Header(default="")):
    check_admin(x_admin_key)
    with db() as con:
        casino=con.execute("SELECT id FROM public.casinos WHERE slug=%s",
                           (payload.operator_slug,)).fetchone()
        if not casino:
            raise HTTPException(status_code=404,detail="Operator not found")
        # Raw claims are always unverified, including if later editorially approved.
        fact=con.execute("""INSERT INTO public.casino_facts
            (casino_id,criterion,value,verification_status)
            VALUES(%s,%s,%s::jsonb,'unverified') RETURNING id""",
            (casino["id"],payload.field_key,json.dumps({"claim":payload.claim}))).fetchone()
        evidence=con.execute("""INSERT INTO public.evidence
            (url,kind,title,excerpt,is_public,is_demo)
            VALUES(%s,%s::evidence_kind,%s,%s,false,false) RETURNING id""",
            (payload.source_url,SOURCE_TYPES[payload.source_kind],
             "Source for "+payload.field_key,payload.supporting_notes)).fetchone()
        con.execute("""INSERT INTO public.evidence_links
            (evidence_id,entity_type,entity_id,field,relation)
            VALUES(%s,'casino_facts',%s,%s,'supports')""",
            (evidence["id"],fact["id"],payload.field_key))
        review=con.execute("""INSERT INTO public.platform_editorial_reviews
            (casino_fact_id,evidence_id) VALUES(%s,%s) RETURNING id""",
            (fact["id"],evidence["id"])).fetchone()
        trace(con,"editorial_evidence_submitted","casino_facts",fact["id"],
              {"review_id":str(review["id"]),"operator_slug":payload.operator_slug})
        return {"id":str(review["id"]),"status":"pending",
                "message":"Submitted for editorial review; not a verified fact"}

@router.post("/api/admin/evidence/{review_id}/decision")
def decide_evidence(review_id: str,payload: DecisionInput,x_admin_key: str=Header(default="")):
    check_admin(x_admin_key)
    try:
        parsed=UUID(review_id)
    except ValueError:
        raise HTTPException(status_code=404,detail="Review not found")
    with db() as con:
        row=con.execute("""UPDATE public.platform_editorial_reviews
            SET status=%s,review_reason=%s,reviewed_at=now()
            WHERE id=%s AND status='pending' RETURNING id""",
            (payload.decision,payload.reason,parsed)).fetchone()
        if not row:
            exists=con.execute("SELECT 1 FROM public.platform_editorial_reviews WHERE id=%s",
                               (parsed,)).fetchone()
            raise HTTPException(status_code=409 if exists else 404,
                detail="Only pending evidence may be reviewed" if exists else "Review not found")
        trace(con,"editorial_decision","platform_editorial_reviews",parsed,
              {"decision":payload.decision,"reason":payload.reason})
        return {"id":review_id,"status":payload.decision,
                "notice":"Editorial review does not establish regulatory verification"}

@router.post("/api/admin/operators",status_code=201)
def add_operator(payload: OperatorInput,x_admin_key: str=Header(default="")):
    check_admin(x_admin_key)
    with db() as con:
        row=con.execute("""INSERT INTO public.casinos(slug,name,publication_status,is_demo)
            VALUES(%s,%s,'draft',false) ON CONFLICT(slug) DO NOTHING RETURNING id""",
            (payload.slug,payload.name)).fetchone()
        if not row:
            raise HTTPException(status_code=409,detail="Slug already exists")
        host=urlparse(payload.official_url).hostname
        if not host:
            raise HTTPException(status_code=422,detail="Invalid domain")
        con.execute("""INSERT INTO public.casino_domains(casino_id,domain,is_primary,status)
            VALUES(%s,%s,true,'active')""",(row["id"],host.lower()))
        for category in payload.verticals:
            con.execute("""INSERT INTO public.platform_verticals(casino_id,vertical)
                VALUES(%s,%s)""",(row["id"],category))
        trace(con,"platform_created","casinos",row["id"],{"slug":payload.slug})
        return {"slug":payload.slug,"status":"research_pending",
                "notice":"Platform is a draft; publication requires editorial verification"}

@router.get("/api/admin/audit")
def audit_history(x_admin_key: str=Header(default="")):
    check_admin(x_admin_key)
    rows=query("""SELECT id,at AS created_at,action,entity_type AS object_type,
        entity_id AS object_id,after_data AS details
        FROM public.audit_log ORDER BY id DESC LIMIT 200""")
    return jsonable_encoder(rows)

@router.get("/api/admin/research-health")
def health(x_admin_key: str=Header(default="")):
    check_admin(x_admin_key)
    rows=query("""SELECT
        (SELECT count(*) FROM public.casinos) AS operators,
        (SELECT count(*) FROM public.casinos WHERE publication_status='draft') AS research_pending,
        (SELECT count(*) FROM public.platform_editorial_reviews WHERE status='approved') AS approved_evidence_entries""")
    result=rows[0]
    result.update({"storage":"supabase_postgresql",
        "independently_verified_ratings":0,
        "backup_recommended":True})
    return jsonable_encoder(result)

@router.get("/api/admin/export")
def export_registry(x_admin_key: str=Header(default="")):
    check_admin(x_admin_key)
    return jsonable_encoder({
        "exported_at":utcnow(),
        "storage_warning":"Durable Supabase PostgreSQL; use database-managed backups",
        "format":"supabase_existing_schema_v1",
        "operators":query("SELECT id,slug,name,publication_status FROM public.casinos ORDER BY name"),
        "operator_verticals":query("SELECT * FROM public.platform_verticals"),
        "evidence_records":query("""SELECT r.*,f.casino_id,f.criterion,f.value,e.url
           FROM public.platform_editorial_reviews r
           JOIN public.casino_facts f ON f.id=r.casino_fact_id
           JOIN public.evidence e ON e.id=r.evidence_id"""),
        "editorial_audit":query("SELECT id,action,entity_type,entity_id,after_data,at FROM public.audit_log ORDER BY id DESC LIMIT 5000")
    })

@router.post("/api/admin/restore")
def no_browser_restore(x_admin_key: str=Header(default="")):
    check_admin(x_admin_key)
    raise HTTPException(status_code=409,detail="Use controlled Supabase database backups and migrations")
