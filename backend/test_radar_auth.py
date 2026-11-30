import os
import tempfile

from fastapi.testclient import TestClient
import server


def test_radar_read_endpoints_require_admin_key(monkeypatch):
    with tempfile.TemporaryDirectory() as folder:
        monkeypatch.setattr(server, "DATABASE_PATH", os.path.join(folder,"radar.db"))
        monkeypatch.setattr(server, "ADMIN_KEY", "unit-test-radar-secret")
        server.initialize()
        client = TestClient(server.app)

        for path in ("/api/websites","/api/changes","/api/scans/latest","/api/scans/123"):
            assert client.get(path).status_code == 403
            assert client.get(path,headers={"X-Admin-Key":"incorrect-key"}).status_code == 403

        headers={"X-Admin-Key":"unit-test-radar-secret"}
        sites=client.get("/api/websites",headers=headers)
        assert sites.status_code==200
        assert len(sites.json())>=15
        assert client.get("/api/changes",headers=headers).status_code==200
        latest=client.get("/api/scans/latest",headers=headers)
        assert latest.status_code==200 and latest.json() is None
        assert client.get("/api/scans/123",headers=headers).status_code==404
        assert client.get("/health").status_code==200
