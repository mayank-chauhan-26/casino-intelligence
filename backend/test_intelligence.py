import os
import tempfile

from fastapi import FastAPI
from fastapi.testclient import TestClient

import intelligence


def test_editorial_evidence_workflow(monkeypatch):
    with tempfile.TemporaryDirectory() as tmp:
        monkeypatch.setattr(intelligence, "DB_PATH", os.path.join(tmp, "intelligence.db"))
        monkeypatch.setattr(intelligence, "ADMIN_KEY", "test-unique-admin-key")
        intelligence.initialise_registry()
        app = FastAPI()
        app.include_router(intelligence.router)
        client = TestClient(app)
        headers = {"X-Admin-Key": "test-unique-admin-key"}

        initial = client.get("/api/operators")
        assert initial.status_code == 200
        assert len(initial.json()) == 5
        stake = next(x for x in initial.json() if x["slug"] == "stake")
        assert {"Crypto casino", "Sportsbook"} <= set(stake["verticals"])
        assert stake["approved_evidence_count"] == 0

        claim = {
            "operator_slug": "stake",
            "field_key": "licensing_authority",
            "claim": "Test claim awaiting independent verification",
            "source_url": "https://example.org/regulator-record",
            "source_kind": "regulator",
            "supporting_notes": "Test fixture only"
        }
        assert client.post("/api/admin/evidence", json=claim).status_code == 403
        created = client.post("/api/admin/evidence", json=claim, headers=headers)
        assert created.status_code == 201
        evidence_id = created.json()["id"]
        before = client.get("/api/operators/stake").json()
        assert before["rating"] is None
        assert before["approved_evidence"] == []

        pending = client.get("/api/admin/evidence", headers=headers)
        assert len(pending.json()) == 1
        assert pending.json()[0]["status"] == "pending"

        decision = client.post(
            f"/api/admin/evidence/{evidence_id}/decision",
            json={"decision": "approved", "reason": "Evidence manually checked for test fixture"},
            headers=headers
        )
        assert decision.status_code == 200
        after = client.get("/api/operators/stake").json()
        assert len(after["approved_evidence"]) == 1
        assert after["licence_independently_verified"] is False

        again = client.post(
            f"/api/admin/evidence/{evidence_id}/decision",
            json={"decision": "approved", "reason": "Duplicate decision is invalid"},
            headers=headers
        )
        assert again.status_code == 409

        bad = dict(claim, source_url="http://localhost/private")
        assert client.post("/api/admin/evidence", json=bad, headers=headers).status_code == 422

        new = client.post("/api/admin/operators", headers=headers, json={
            "slug": "new-test-operator",
            "name": "Test Operator",
            "official_url": "https://example.org/",
            "verticals": ["Social casino", "Sweepstakes"]
        })
        assert new.status_code == 201
        assert len(client.get("/api/operators").json()) == 6
        assert client.get("/api/admin/export",headers=headers).status_code == 200
        assert len(client.get("/api/admin/audit",headers=headers).json()) >= 3
