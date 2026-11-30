"""Database integration test. CI provides a disposable PostgreSQL service."""
import os
from pathlib import Path

import psycopg
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

import intelligence
import postgres_intelligence

DSN=os.environ.get("CLARITY_TEST_POSTGRES_URL")
pytestmark=pytest.mark.skipif(not DSN,reason="No ephemeral PostgreSQL integration test database supplied")

def test_postgres_end_to_end(monkeypatch):
    monkeypatch.setattr(postgres_intelligence,"DSN",DSN)
    monkeypatch.setattr(intelligence,"ADMIN_KEY","temporary-postgres-test-key")
    sql=(Path(__file__).resolve().parent.parent/"database"/"postgres_schema.sql").read_text()
    with psycopg.connect(DSN) as con:
        con.execute(sql)
    postgres_intelligence.initialize_postgres_registry()
    api=FastAPI()
    api.include_router(postgres_intelligence.router)
    client=TestClient(api)
    headers={"X-Admin-Key":"temporary-postgres-test-key"}

    initial=client.get("/api/operators")
    assert initial.status_code==200,initial.text
    assert len(initial.json())>=5
    assert any(r["slug"]=="stake" and "Crypto casino" in r["verticals"] for r in initial.json())
    assert client.get("/api/admin/research-health").status_code==403

    created=client.post("/api/admin/operators",headers=headers,json={
        "slug":"integration-test-operator",
        "name":"Integration Test Operator",
        "official_url":"https://example.org",
        "verticals":["Social casino","Sweepstakes"]
    })
    assert created.status_code==201,created.text
    again=client.post("/api/admin/operators",headers=headers,json={
        "slug":"integration-test-operator",
        "name":"Integration Test Operator",
        "official_url":"https://example.org",
        "verticals":["Social casino"]
    })
    assert again.status_code==409

    submitted=client.post("/api/admin/evidence",headers=headers,json={
        "operator_slug":"integration-test-operator",
        "field_key":"licence_status",
        "claim":"Fixture claim that is NOT verified",
        "source_url":"https://example.org/research-evidence",
        "source_kind":"other",
        "supporting_notes":"Synthetic source, not a real casino fact"
    })
    assert submitted.status_code==201,submitted.text
    evidence_id=submitted.json()["id"]
    assert client.get("/api/operators/integration-test-operator").json()["approved_evidence"]==[]

    queue=client.get("/api/admin/evidence",headers=headers)
    assert queue.status_code==200,queue.text
    assert len(queue.json())>=1

    approved=client.post(f"/api/admin/evidence/{evidence_id}/decision",headers=headers,json={
        "decision":"approved","reason":"Reviewed synthetic fixture source"
    })
    assert approved.status_code==200,approved.text
    published=client.get("/api/operators/integration-test-operator")
    assert published.status_code==200,published.text
    profile=published.json()
    assert len(profile["approved_evidence"])==1
    assert profile["rating"] is None
    assert profile["licence_independently_verified"] is False

    health=client.get("/api/admin/research-health",headers=headers)
    assert health.status_code==200,health.text
    assert health.json()["storage"]=="postgresql"
    assert health.json()["approved_evidence_entries"]>=1

    audit=client.get("/api/admin/audit",headers=headers)
    assert len(audit.json())>=3
    export=client.get("/api/admin/export",headers=headers)
    assert export.status_code==200
    assert client.post("/api/admin/restore",headers=headers).status_code==409
