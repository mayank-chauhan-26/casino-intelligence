"""Evidence-first operator registry and editorial review queue.

This is an SQLite-backed preview. The free Render filesystem is ephemeral.
Production requires a durable PostgreSQL database and real analyst identities.
"""
import hmac
import json
import os
import re
import sqlite3
import threading
from datetime import datetime, timezone
from typing import Literal
from urllib.parse import urlparse

from fastapi import APIRouter, Header, HTTPException, Query
from pydantic import BaseModel, Field, field_validator

router = APIRouter()
DB_PATH = os.environ.get("DATABASE_PATH", "/tmp/casino_intel_radar.db")
ADMIN_KEY = os.environ.get("RADAR_ADMIN_KEY", "")
mutex = threading.RLock()
ALLOWED_FIELDS = {
    "operating_company", "parent_company", "licensing_authority",
    "licence_number", "licence_status", "registered_jurisdiction",
    "restricted_countries", "supported_countries", "payment_methods",
    "minimum_withdrawal", "withdrawal_processing", "kyc_requirements",
    "responsible_gambling_tools", "support_channels", "ownership",
    "launch_year", "official_domain", "bonus_terms", "complaint_status",
    "regulatory_warning", "other"
}
SEED_OPERATORS = [
    ("stake", "Stake", "https://stake.com/", ["Crypto casino", "Sportsbook"]),
    ("chumba-casino", "Chumba Casino", "https://www.chumbacasino.com/", ["Sweepstakes"]),
    ("betmgm", "BetMGM", "https://www.betmgm.com/", ["Real-money casino", "Sportsbook"]),
    ("bet365", "bet365", "https://www.bet365.com/", ["Sportsbook", "Real-money casino"]),
    ("polymarket", "Polymarket", "https://polymarket.com/", ["Prediction market"]),
]

def utcnow():
    return datetime.now(timezone.utc).isoformat()

def db_connection():
    con = sqlite3.connect(DB_PATH, timeout=30, check_same_thread=False)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA foreign_keys=ON")
    con.execute("PRAGMA busy_timeout=30000")
    return con

def check_admin(x_admin_key: str):
    if not ADMIN_KEY or not hmac.compare_digest(ADMIN_KEY, x_admin_key):
        raise HTTPException(status_code=403, detail="Administrator key required")

def https_url(value: str):
    p = urlparse(value.strip())
    if p.scheme != "https" or not p.hostname or p.username or p.password:
        raise ValueError("A public HTTPS source URL is required")
    if p.hostname in {"localhost", "127.0.0.1", "0.0.0.0"} or p.hostname.endswith(".local"):
        raise ValueError("Local URLs are not valid evidence sources")
    return value.strip()

class EvidenceInput(BaseModel):
    operator_slug: str = Field(min_length=2, max_length=100)
    field_key: str = Field(min_length=2, max_length=80)
    claim: str = Field(min_length=1, max_length=3000)
    source_url: str = Field(min_length=12, max_length=2048)
    source_kind: Literal["official_operator", "regulator", "benchmark", "industry_publication", "other"]
    supporting_notes: str = Field(default="", max_length=1500)
    @field_validator("source_url")
    @classmethod
    def source_must_be_https(cls, v):
        return https_url(v)
    @field_validator("field_key")
    @classmethod
    def validate_field(cls, v):
        if v not in ALLOWED_FIELDS:
            raise ValueError("Unsupported field key")
        return v
    @field_validator("operator_slug")
    @classmethod
    def validate_slug(cls, v):
        if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", v):
            raise ValueError("Invalid operator slug")
        return v

class DecisionInput(BaseModel):
    decision: Literal["approved", "rejected"]
    reason: str = Field(min_length=8, max_length=1000)

class OperatorInput(BaseModel):
    slug: str = Field(min_length=2, max_length=100)
    name: str = Field(min_length=2, max_length=150)
    official_url: str = Field(min_length=12, max_length=2048)
    verticals: list[str] = Field(min_length=1, max_length=8)
    @field_validator("slug")
    @classmethod
    def valid_slug(cls, v):
        if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*",v):
            raise ValueError("Invalid slug")
        return v
    @field_validator("official_url")
    @classmethod
    def valid_url(cls, v):
        return https_url(v)
    @field_validator("verticals")
    @classmethod
    def valid_verticals(cls, v):
        valid = {
            "Real-money casino", "Crypto casino", "Sweepstakes", "Social casino", "Sportsbook",
            "Prediction market", "Poker", "Bingo", "Esports", "Lottery", "Live dealer", "Hybrid"
        }
        if any(category not in valid for category in v) or len(set(v)) != len(v):
            raise ValueError("Invalid or duplicate categories")
        return v

def initialise_registry():
    with mutex, db_connection() as con:
        con.executescript("""
        CREATE TABLE IF NOT EXISTS operators(
          id INTEGER PRIMARY KEY, slug TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
          official_url TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'research_pending',
          created_at TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS operator_verticals(
          operator_id INTEGER NOT NULL REFERENCES operators(id),
          vertical TEXT NOT NULL, PRIMARY KEY(operator_id, vertical));
        CREATE TABLE IF NOT EXISTS evidence_records(
          id INTEGER PRIMARY KEY, operator_id INTEGER NOT NULL REFERENCES operators(id),
          field_key TEXT NOT NULL, claim TEXT NOT NULL, source_url TEXT NOT NULL,
          source_kind TEXT NOT NULL, supporting_notes TEXT NOT NULL DEFAULT '',
          status TEXT NOT NULL DEFAULT 'pending', captured_at TEXT NOT NULL,
          reviewed_at TEXT, review_reason TEXT NOT NULL DEFAULT '');
        CREATE INDEX IF NOT EXISTS idx_evidence_operator ON evidence_records(operator_id,status);
        CREATE TABLE IF NOT EXISTS editorial_audit(
          id INTEGER PRIMARY KEY, action TEXT NOT NULL, object_type TEXT NOT NULL,
          object_id INTEGER NOT NULL, details TEXT NOT NULL, created_at TEXT NOT NULL);
        """)
        for slug, name, url, categories in SEED_OPERATORS:
            con.execute("""INSERT OR IGNORE INTO operators(slug,name,official_url,created_at)
                           VALUES (?,?,?,?)""",(slug,name,url,utcnow()))
            record = con.execute("SELECT id FROM operators WHERE slug=?",(slug,)).fetchone()
            for category in categories:
                con.execute("""INSERT OR IGNORE INTO operator_verticals(operator_id,vertical)
                               VALUES (?,?)""",(record["id"],category))
        con.commit()

initialise_registry()

def read(sql, args=()):
    with mutex, db_connection() as con:
        return [dict(row) for row in con.execute(sql,args).fetchall()]

def audit(con, action, object_type, object_id, details):
    con.execute("""INSERT INTO editorial_audit(action,object_type,object_id,details,created_at)
                   VALUES (?,?,?,?,?)""",(action,object_type,object_id,json.dumps(details,ensure_ascii=False),utcnow()))

def full_operator(slug):
    items = read("SELECT * FROM operators WHERE slug=?",(slug,))
    if not items:
        raise HTTPException(status_code=404,detail="Operator not found")
    item = items[0]
    item["verticals"] = [x["vertical"] for x in read(
        "SELECT vertical FROM operator_verticals WHERE operator_id=? ORDER BY vertical",(item["id"],))]
    item["approved_evidence"] = read("""SELECT field_key,claim,source_url,source_kind,captured_at,reviewed_at
          FROM evidence_records WHERE operator_id=? AND status='approved' ORDER BY reviewed_at DESC""",(item["id"],))
    item["evidence_summary"] = read("""SELECT status,COUNT(*) AS count FROM evidence_records
        WHERE operator_id=? GROUP BY status""",(item["id"],))
    item["rating"] = None
    item["licence_independently_verified"] = False
    return item

@router.get("/api/operators")
def all_operators():
    items = read("SELECT id,slug,name,official_url,status,created_at FROM operators ORDER BY name")
    for item in items:
        item["verticals"] = [x["vertical"] for x in read(
            "SELECT vertical FROM operator_verticals WHERE operator_id=? ORDER BY vertical",(item["id"],))]
        item["approved_evidence_count"] = read("""SELECT COUNT(*) AS n FROM evidence_records
          WHERE operator_id=? AND status='approved'""",(item["id"],))[0]["n"]
    return items

@router.get("/api/operators/{slug}")
def get_operator(slug: str):
    return full_operator(slug)

@router.get("/api/admin/evidence")
def review_queue(x_admin_key: str = Header(default=""), status: Literal["pending","approved","rejected","all"] = Query(default="pending")):
    check_admin(x_admin_key)
    if status=="all":
        query, args = "", ()
    else:
        query, args = "WHERE e.status=?", (status,)
    return read(f"""SELECT e.id,o.name AS operator_name,o.slug AS operator_slug,e.field_key,
          e.claim,e.source_url,e.source_kind,e.supporting_notes,e.status,e.captured_at,
          e.reviewed_at,e.review_reason FROM evidence_records e
          JOIN operators o ON o.id=e.operator_id {query} ORDER BY e.id DESC LIMIT 200""",args)

@router.post("/api/admin/evidence",status_code=201)
def submit_evidence(payload: EvidenceInput,x_admin_key: str = Header(default="")):
    check_admin(x_admin_key)
    with mutex, db_connection() as con:
        op = con.execute("SELECT id FROM operators WHERE slug=?",(payload.operator_slug,)).fetchone()
        if not op:
            raise HTTPException(status_code=404,detail="Operator not found")
        cursor = con.execute("""INSERT INTO evidence_records
          (operator_id,field_key,claim,source_url,source_kind,supporting_notes,captured_at)
          VALUES (?,?,?,?,?,?,?)""",(op["id"],payload.field_key,payload.claim,payload.source_url,
          payload.source_kind,payload.supporting_notes,utcnow()))
        audit(con,"evidence_submitted","evidence",cursor.lastrowid,
              {"operator_slug":payload.operator_slug,"field":payload.field_key})
        con.commit()
        return {"id":cursor.lastrowid,"status":"pending","message":"Recorded for editorial review; not published"}

@router.post("/api/admin/evidence/{evidence_id}/decision")
def decide_evidence(evidence_id: int,payload: DecisionInput,x_admin_key: str = Header(default="")):
    check_admin(x_admin_key)
    with mutex, db_connection() as con:
        row = con.execute("SELECT * FROM evidence_records WHERE id=?",(evidence_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404,detail="Evidence record not found")
        if row["status"] != "pending":
            raise HTTPException(status_code=409,detail="Only pending records can be decided")
        con.execute("""UPDATE evidence_records SET status=?,reviewed_at=?,review_reason=? WHERE id=?""",
          (payload.decision,utcnow(),payload.reason,evidence_id))
        audit(con,"editorial_decision","evidence",evidence_id,
              {"decision":payload.decision,"reason":payload.reason})
        con.commit()
    return {"id":evidence_id,"status":payload.decision,
            "notice":"Editorial approval is not independent regulatory verification"}

@router.post("/api/admin/operators",status_code=201)
def add_operator(payload: OperatorInput,x_admin_key: str = Header(default="")):
    check_admin(x_admin_key)
    with mutex, db_connection() as con:
        existing=con.execute("SELECT 1 FROM operators WHERE slug=?",(payload.slug,)).fetchone()
        if existing:
            raise HTTPException(status_code=409,detail="Operator slug already exists")
        cur = con.execute("""INSERT INTO operators(slug,name,official_url,created_at)
                           VALUES (?,?,?,?)""",(payload.slug,payload.name,payload.official_url,utcnow()))
        for vertical in payload.verticals:
            con.execute("INSERT INTO operator_verticals(operator_id,vertical) VALUES (?,?)",(cur.lastrowid,vertical))
        audit(con,"operator_created","operator",cur.lastrowid,{"slug":payload.slug})
        con.commit()
    return {"slug":payload.slug,"status":"research_pending",
            "notice":"New operator requires independent source verification"}

@router.get("/api/admin/audit")
def audit_history(x_admin_key: str = Header(default="")):
    check_admin(x_admin_key)
    return read("SELECT * FROM editorial_audit ORDER BY id DESC LIMIT 200")

@router.get("/api/admin/export")
def export_registry(x_admin_key: str = Header(default="")):
    check_admin(x_admin_key)
    return {"exported_at":utcnow(),"storage_warning":"Ephemeral SQLite on Render Free: save this export off-server.",
      "operators":read("SELECT * FROM operators"),
      "operator_verticals":read("SELECT * FROM operator_verticals"),
      "evidence_records":read("SELECT * FROM evidence_records"),
      "editorial_audit":read("SELECT * FROM editorial_audit")}
