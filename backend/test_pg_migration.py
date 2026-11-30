import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory

import psycopg
import pytest
from psycopg.rows import dict_row

from migrate_sqlite_export import migrate_backup

DSN=os.environ.get("CLARITY_TEST_POSTGRES_URL")
pytestmark=pytest.mark.skipif(not DSN,reason="Disposable PostgreSQL CI service not configured")

def test_backup_migration_idempotent():
    with TemporaryDirectory() as folder:
        path=Path(folder)/"legacy.json"
        payload={
            "exported_at":"2026-11-30T10:00:00Z",
            "operators":[
                {"id":1,"slug":"migration-fixture-casino","name":"Migration Fixture",
                 "official_url":"https://example.com","created_at":"2026-11-30T10:00:00Z"}
            ],
            "operator_verticals":[{"operator_id":1,"vertical":"Crypto casino"}],
            "evidence_records":[{
                "id":10,"operator_id":1,"field_key":"licensing_authority",
                "claim":"Synthetic migration test; not a verified claim",
                "source_url":"https://example.com/source",
                "source_kind":"other","status":"approved",
                "supporting_notes":"Fixture","captured_at":"2026-11-30T10:00:00Z",
                "reviewed_at":"2026-11-30T10:00:01Z","review_reason":"Synthetic review test"
            }],
            "editorial_audit":[{"id":11,"action":"editorial_decision","object_type":"evidence",
                "object_id":10,"details":"{}","created_at":"2026-11-30T10:00:02Z"}]
        }
        path.write_text(json.dumps(payload))
        dry=migrate_backup(path,dry_run=True)
        assert dry["operators"]==1 and dry["mode"]=="dry_run"
        applied=migrate_backup(path,dry_run=False,dsn=DSN)
        assert applied["mode"]=="applied"
        duplicate=migrate_backup(path,dry_run=False,dsn=DSN)
        assert duplicate["mode"]=="already_imported"
        with psycopg.connect(DSN,row_factory=dict_row) as con:
            row=con.execute("""SELECT o.slug,count(e.id) AS evidence_count
                    FROM ci_operators o JOIN ci_evidence e ON e.operator_id=o.id
                    WHERE o.slug='migration-fixture-casino' GROUP BY o.slug""").fetchone()
            assert row["evidence_count"]==1
