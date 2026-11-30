"""Protected recovery endpoint for the ephemeral Clarity Intelligence preview.

A backup can be restored only into a fresh seed-only registry. This prevents
silent overwrites or merging incompatible editorial history.
"""
import hmac
import json
import re
import sqlite3
import threading
from collections import Counter
from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Header, HTTPException
from pydantic import BaseModel, Field, model_validator

from intelligence import (
    ADMIN_KEY, ALLOWED_FIELDS, SEED_OPERATORS, db_connection,
    check_admin, read, mutex, utcnow,
)

router = APIRouter()
MAX_EVIDENCE = 5000
MAX_OPERATORS = 5000
MAX_AUDIT = 10000
VALID_STATUSES = {"pending", "approved", "rejected"}
VALID_SOURCES = {"official_operator", "regulator", "benchmark", "industry_publication", "other"}
VALID_VERTICALS = {
    "Real-money casino", "Crypto casino", "Sweepstakes", "Social casino",
    "Sportsbook", "Prediction market", "Poker", "Bingo", "Esports",
    "Lottery", "Live dealer", "Hybrid"
}

class ImportPayload(BaseModel):
    operators: list[dict[str, Any]] = Field(max_length=MAX_OPERATORS)
    operator_verticals: list[dict[str, Any]] = Field(max_length=10000)
    evidence_records: list[dict[str, Any]] = Field(max_length=MAX_EVIDENCE)
    editorial_audit: list[dict[str, Any]] = Field(max_length=MAX_AUDIT)
    exported_at: str

    @model_validator(mode="after")
    def check_structure(self):
        names = set()
        operator_ids = set()
        for row in self.operators:
            slug, original_id = row.get("slug"), row.get("id")
            if not isinstance(slug,str) or not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*",slug):
                raise ValueError("Invalid operator slug in backup")
            if not isinstance(original_id,int) or original_id <= 0 or original_id in operator_ids:
                raise ValueError("Invalid or duplicate operator id in backup")
            if slug in names:
                raise ValueError("Duplicate operator slug in backup")
            names.add(slug)
            operator_ids.add(original_id)
            if not isinstance(row.get("name"),str) or not (2 <= len(row["name"]) <= 150):
                raise ValueError("Invalid operator name")
            url = row.get("official_url")
            if not isinstance(url,str) or not url.startswith("https://") or len(url)>2048:
                raise ValueError("Invalid operator URL")
        for row in self.operator_verticals:
            if row.get("operator_id") not in operator_ids or row.get("vertical") not in VALID_VERTICALS:
                raise ValueError("Unknown operator or category in backup")
        for row in self.evidence_records:
            if row.get("operator_id") not in operator_ids:
                raise ValueError("Orphaned evidence in backup")
            if row.get("field_key") not in ALLOWED_FIELDS:
                raise ValueError("Unknown field in backup")
            if row.get("source_kind") not in VALID_SOURCES or row.get("status") not in VALID_STATUSES:
                raise ValueError("Unknown evidence classification in backup")
            if not isinstance(row.get("claim"),str) or len(row["claim"]) > 3000:
                raise ValueError("Invalid claim length")
            url = row.get("source_url")
            if not isinstance(url,str) or not url.startswith("https://") or len(url) > 2048:
                raise ValueError("Invalid source URL")
        return self

@router.get("/api/admin/research-health")
def research_health(x_admin_key: str = Header(default="")):
    check_admin(x_admin_key)
    counts = read("""SELECT COUNT(*) AS total,
      COALESCE(SUM(CASE WHEN status = 'research_pending' THEN 1 ELSE 0 END),0) AS research_pending
      FROM operators""")[0]
    evidence = read("""SELECT status,COUNT(*) AS count FROM evidence_records GROUP BY status""")
    scores = read("""SELECT COUNT(*) AS count FROM evidence_records
                     WHERE status='approved'""")[0]["count"]
    recent = read("""SELECT created_at,action,object_type AS entity_type FROM editorial_audit
                      ORDER BY id DESC LIMIT 10""")
    return {
        "operators":counts["total"],
        "research_pending":counts["research_pending"],
        "evidence_by_status":{row["status"]:row["count"] for row in evidence},
        "approved_evidence_entries":scores,
        "independently_verified_ratings":0,
        "storage":"ephemeral_sqlite",
        "last_editorial_actions":recent,
        "backup_recommended":True
    }

@router.post("/api/admin/restore")
def restore_backup(payload: ImportPayload,x_admin_key: str = Header(default="")):
    check_admin(x_admin_key)
    # Never apply a backup over nonempty editorial work.
    with mutex,db_connection() as con:
        con.execute("BEGIN IMMEDIATE")
        record_count=con.execute("SELECT COUNT(*) FROM evidence_records").fetchone()[0]
        audit_count=con.execute("SELECT COUNT(*) FROM editorial_audit").fetchone()[0]
        existing=con.execute("SELECT slug FROM operators").fetchall()
        existing_slugs={r["slug"] for r in existing}
        seed_slugs={r[0] for r in SEED_OPERATORS}
        if record_count or audit_count or existing_slugs != seed_slugs:
            raise HTTPException(status_code=409,detail="Restore allowed only into a fresh registry with no prior editorial changes. Export existing data first.")
        original_to_new={}
        for row in payload.operators:
            slug=row["slug"]
            if slug not in seed_slugs:
                con.execute("""INSERT INTO operators(slug,name,official_url,status,created_at)
                               VALUES(?,?,?,?,?)""",(
                  slug,row["name"],row["official_url"],
                  "research_pending",row.get("created_at") or utcnow()))
            target=con.execute("SELECT id FROM operators WHERE slug=?",(slug,)).fetchone()
            original_to_new[row["id"]]=target["id"]
        for row in payload.operator_verticals:
            con.execute("INSERT OR IGNORE INTO operator_verticals(operator_id,vertical) VALUES (?,?)",
                      (original_to_new[row["operator_id"]],row["vertical"]))
        restored_ids={}
        for row in payload.evidence_records:
            cursor=con.execute("""INSERT INTO evidence_records
                (operator_id,field_key,claim,source_url,source_kind,supporting_notes,status,
                 captured_at,reviewed_at,review_reason)
                VALUES(?,?,?,?,?,?,?,?,?,?)""",(
                  original_to_new[row["operator_id"]],
                  row["field_key"],row["claim"],row["source_url"],row["source_kind"],
                  str(row.get("supporting_notes") or "")[:1500],row["status"],
                  row.get("captured_at") or utcnow(),row.get("reviewed_at"),
                  str(row.get("review_reason") or "")[:1000]))
            if "id" in row and isinstance(row["id"],int):
                restored_ids[row["id"]]=cursor.lastrowid
        # Rebuild an audit trail from imported records; original row IDs may differ.
        for row in payload.editorial_audit:
            action=str(row.get("action") or "legacy_action")[:100]
            entity_type=str(row.get("object_type") or "legacy")[:100]
            old_id=row.get("object_id")
            new_id=restored_ids.get(old_id,0) if entity_type=="evidence" else 0
            details=str(row.get("details") or "{}")[:8000]
            con.execute("""INSERT INTO editorial_audit(action,object_type,object_id,details,created_at)
                           VALUES(?,?,?,?,?)""",(
                action,entity_type,new_id,details,row.get("created_at") or utcnow()))
        con.execute("""INSERT INTO editorial_audit(action,object_type,object_id,details,created_at)
                       VALUES (?,?,?,?,?)""",(
                         "backup_restored","system",0,
                         json.dumps({"original_exported_at":payload.exported_at,
                                     "operators":len(payload.operators),
                                     "evidence":len(payload.evidence_records)}),utcnow()))
        con.commit()
    return {"restored":True,"operator_records":len(payload.operators),
            "evidence_records":len(payload.evidence_records),
            "warning":"Restored into ephemeral SQLite. Export regularly; use a durable database for production."}
