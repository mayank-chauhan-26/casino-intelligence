import os
import tempfile

from fastapi import FastAPI
from fastapi.testclient import TestClient

import intelligence
import recovery


def test_export_restore_safely(monkeypatch):
    with tempfile.TemporaryDirectory() as tmp:
        source_path = os.path.join(tmp, "before.db")
        target_path = os.path.join(tmp, "after.db")
        monkeypatch.setattr(intelligence,"ADMIN_KEY","unit-test-key")
        monkeypatch.setattr(recovery,"ADMIN_KEY","unit-test-key")
        monkeypatch.setattr(intelligence,"DB_PATH",source_path)
        intelligence.initialise_registry()
        app=FastAPI()
        app.include_router(intelligence.router)
        app.include_router(recovery.router)
        client=TestClient(app)
        headers={"X-Admin-Key":"unit-test-key"}
        new_operator={
            "slug":"another-operator","name":"Another Operator",
            "official_url":"https://example.org/","verticals":["Social casino","Sweepstakes"]
        }
        assert client.post("/api/admin/operators",json=new_operator,headers=headers).status_code==201
        claim={
            "operator_slug":"another-operator","field_key":"licence_status",
            "claim":"Information to be verified independently",
            "source_url":"https://example.org/source","source_kind":"other",
            "supporting_notes":"Test fixture"
        }
        created=client.post("/api/admin/evidence",json=claim,headers=headers)
        assert created.status_code==201
        assert client.post(
            "/api/admin/evidence/"+str(created.json()["id"])+"/decision",
            json={"decision":"approved","reason":"Source evidence checked in test"},
            headers=headers).status_code==200
        backup=client.get("/api/admin/export",headers=headers).json()
        assert client.get("/api/admin/research-health",headers=headers).json()["approved_evidence_entries"]==1
        assert client.post("/api/admin/restore",json=backup,headers=headers).status_code==409

        monkeypatch.setattr(intelligence,"DB_PATH",target_path)
        intelligence.initialise_registry()
        assert client.post("/api/admin/restore",json=backup).status_code==403
        restored=client.post("/api/admin/restore",json=backup,headers=headers)
        assert restored.status_code==200, restored.text
        operators=client.get("/api/operators").json()
        assert len(operators)==6
        assert next(x for x in operators if x["slug"]=="another-operator")["approved_evidence_count"]==1
        assert len(client.get("/api/operators/another-operator").json()["approved_evidence"])==1
        assert client.post("/api/admin/restore",json=backup,headers=headers).status_code==409


def test_restore_rejects_invalid_backup(monkeypatch):
    with tempfile.TemporaryDirectory() as tmp:
        monkeypatch.setattr(intelligence,"DB_PATH",os.path.join(tmp,"clean.db"))
        monkeypatch.setattr(intelligence,"ADMIN_KEY","unit-test-key")
        monkeypatch.setattr(recovery,"ADMIN_KEY","unit-test-key")
        intelligence.initialise_registry()
        app=FastAPI()
        app.include_router(recovery.router)
        client=TestClient(app)
        payload={"exported_at":"2026-11-30T00:00:00Z","operators":[
          {"id":1,"slug":"foo","name":"Foo","official_url":"http://localhost/private"}
        ],"operator_verticals":[],"evidence_records":[],"editorial_audit":[]}
        assert client.post("/api/admin/restore",json=payload,headers={"X-Admin-Key":"unit-test-key"}).status_code==422
