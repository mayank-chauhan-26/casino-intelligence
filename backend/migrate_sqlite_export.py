"""Migrate an exported Clarity Intelligence SQLite registry into PostgreSQL.

Usage:
    DATABASE_URL=postgresql://... python backend/migrate_sqlite_export.py backup.json --dry-run
    DATABASE_URL=postgresql://... python backend/migrate_sqlite_export.py backup.json --apply

The target database must already contain the schema in database/postgres_schema.sql.
Never place a backup file, database URL, or password in Git.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
from urllib.parse import urlparse

import psycopg
from psycopg.rows import dict_row

from postgres_intelligence import VERTICAL_CODES, initialize_postgres_registry

ALLOWED_STATUSES={"pending","approved","rejected"}
ALLOWED_SOURCES={"official_operator","regulator","benchmark","industry_publication","other"}

def migrate_backup(source_path:Path,dry_run=True,dsn=None):
    path=source_path.resolve()
    if not path.is_file() or path.stat().st_size > 25_000_000:
        raise ValueError("Backup missing or larger than 25 MB")
    raw=path.read_bytes()
    body=json.loads(raw)
    required={"operators","operator_verticals","evidence_records","editorial_audit","exported_at"}
    if not isinstance(body,dict) or not required.issubset(body):
        raise ValueError("Not a valid Clarity Intelligence research export")
    for key in required - {"exported_at"}:
        if not isinstance(body[key],list):
            raise ValueError(f"{key} must be a list")
    summary={
        "operators":len(body["operators"]),
        "vertical_memberships":len(body["operator_verticals"]),
        "evidence_records":len(body["evidence_records"]),
        "audit_events":len(body["editorial_audit"]),
        "sha256":hashlib.sha256(raw).hexdigest(),
        "mode":"dry_run" if dry_run else "apply",
    }
    old_ids={o["id"] for o in body["operators"]}
    slugs=set()
    for o in body["operators"]:
        if o.get("slug") in slugs or not isinstance(o.get("name"),str) or not str(o.get("official_url","")).startswith("https://"):
            raise ValueError("Invalid or duplicate operator record")
        slugs.add(o["slug"])
    for v in body["operator_verticals"]:
        if v.get("operator_id") not in old_ids or v.get("vertical") not in VERTICAL_CODES:
            raise ValueError("Invalid operator vertical")
    for e in body["evidence_records"]:
        if e.get("operator_id") not in old_ids:
            raise ValueError("Orphan evidence")
        if e.get("status") not in ALLOWED_STATUSES or e.get("source_kind") not in ALLOWED_SOURCES:
            raise ValueError("Invalid evidence state")
        if not str(e.get("source_url","")).startswith("https://"):
            raise ValueError("Invalid evidence source URL")
    if dry_run:
        return summary
    dsn=dsn or os.environ.get("DATABASE_URL","")
    if not dsn.startswith(("postgresql://","postgres://")):
        raise ValueError("DATABASE_URL must specify an explicitly configured PostgreSQL database")

    with psycopg.connect(dsn,row_factory=dict_row) as con:
        # Transaction is atomic: any error rolls back all inserts.
        con.execute("SELECT 1 FROM ci_operators LIMIT 1")
        existing=con.execute("""SELECT id FROM ci_editorial_audit
                         WHERE action='sqlite_backup_import'
                         AND context->>'sha256'=%s LIMIT 1""",(summary["sha256"],)).fetchone()
        if existing:
            summary["mode"]="already_imported"
            return summary
        id_map={}
        for row in body["operators"]:
            con.execute("""INSERT INTO ci_operators(slug,name,official_url)
                VALUES(%s,%s,%s) ON CONFLICT(slug) DO NOTHING""",
                (row["slug"],row["name"],row["official_url"]))
            target=con.execute("SELECT id FROM ci_operators WHERE slug=%s",(row["slug"],)).fetchone()
            id_map[row["id"]]=target["id"]
        for row in body["operator_verticals"]:
            con.execute("""INSERT INTO ci_operator_verticals(operator_id,vertical_code)
                VALUES(%s,%s) ON CONFLICT DO NOTHING""",
                (id_map[row["operator_id"]],VERTICAL_CODES[row["vertical"]]))
        for row in body["evidence_records"]:
            publisher=urlparse(row["source_url"]).hostname or "unknown"
            con.execute("""INSERT INTO ci_sources(url,publisher,source_kind)
                VALUES(%s,%s,%s) ON CONFLICT(url) DO NOTHING""",
                (row["source_url"],publisher,row["source_kind"]))
            source=con.execute("SELECT id,source_kind FROM ci_sources WHERE url=%s",
                             (row["source_url"],)).fetchone()
            if source["source_kind"] != row["source_kind"]:
                raise ValueError("Source type conflict detected; manual review required")
            con.execute("""INSERT INTO ci_evidence(operator_id,field_key,claim,
                source_id,citation_excerpt,submitted_at,review_status,reviewed_at,
                review_rationale)
                VALUES(%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
                (id_map[row["operator_id"]],row["field_key"],row["claim"],
                 source["id"],row.get("supporting_notes"),
                 row.get("captured_at"),row["status"],row.get("reviewed_at"),
                 row.get("review_reason")))
        for row in body["editorial_audit"]:
            con.execute("""INSERT INTO ci_editorial_audit
                (action,entity_type,entity_id,context,created_at)
                VALUES(%s,%s,%s,%s::jsonb,%s)""",
                (row.get("action") or "legacy",row.get("object_type") or "legacy",
                 "sqlite:"+str(row.get("object_id") or "unknown"),
                 json.dumps({"legacy_details":row.get("details"),"migration_sha256":summary["sha256"]}),
                 row.get("created_at")))
        con.execute("""INSERT INTO ci_editorial_audit
           (action,entity_type,entity_id,context) VALUES
           ('sqlite_backup_import','system','migration',%s::jsonb)""",
            (json.dumps(summary),))
    summary["mode"]="applied"
    return summary

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("backup_file",type=Path)
    mode=parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--dry-run",action="store_true")
    mode.add_argument("--apply",action="store_true")
    arguments=parser.parse_args()
    # Never print credentials or raw file contents.
    print(json.dumps(migrate_backup(arguments.backup_file,dry_run=not arguments.apply),indent=2))
