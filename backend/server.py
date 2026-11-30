import os
import re
import time
import json
import sqlite3
import hashlib
import hmac
import threading
from datetime import datetime, timezone
from urllib.parse import urlparse, urljoin
from urllib.robotparser import RobotFileParser

import httpx
from bs4 import BeautifulSoup
from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware

APP = FastAPI(title="Casino Intel Radar API", version="0.2.0")
TRUSTED_FRONTENDS = [origin.strip().rstrip("/") for origin in os.environ.get(
    "FRONTEND_ORIGINS",
    "https://casino-intelligence-preview.onrender.com,http://localhost:3000"
).split(",") if origin.strip()]
APP.add_middleware(CORSMiddleware, allow_origins=TRUSTED_FRONTENDS,
                   allow_methods=["GET", "POST"], allow_headers=["Content-Type", "X-Admin-Key"])
app = APP

DATABASE_PATH = os.environ.get("DATABASE_PATH", "/tmp/casino_intel_radar.db")
USER_AGENT = "CasinoIntelRadar/0.2 (research monitoring; obeys robots.txt)"
ADMIN_KEY = os.environ.get("RADAR_ADMIN_KEY", "")
LOCK = threading.RLock()

SITES = [
    ("Stake", "crypto", "https://stake.com/"),
    ("Chumba Casino", "sweepstakes", "https://www.chumbacasino.com/"),
    ("BetMGM", "real_money", "https://www.betmgm.com/"),
    ("bet365", "sportsbook", "https://www.bet365.com/"),
    ("Polymarket", "prediction_market", "https://polymarket.com/"),
    ("888 Casino", "real_money", "https://888casino.ca/"),
    ("Betway", "sportsbook", "https://betway.ca/"),
    ("LeoVegas", "real_money", "https://www.leovegas.com/"),
    ("DraftKings", "sportsbook", "https://casino.draftkings.com/"),
    ("FanDuel", "sportsbook", "https://casino.fanduel.ca/"),
    ("Casino Guru", "benchmark", "https://casino.guru/casino-reviews"),
    ("AskGamblers", "benchmark", "https://www.askgamblers.com/online-casinos/reviews"),
    ("Casino.org", "benchmark", "https://www.casino.org/"),
    ("Casinomeister", "benchmark", "https://www.casinomeister.com/"),
    ("Gambling.com", "benchmark", "https://www.gambling.com/"),
]

def now():
    return datetime.now(timezone.utc).isoformat()

def connect():
    db = sqlite3.connect(DATABASE_PATH, timeout=30, check_same_thread=False)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA busy_timeout=30000")
    return db

def initialize():
    with LOCK, connect() as db:
        db.executescript("""
        CREATE TABLE IF NOT EXISTS websites (
          id INTEGER PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL,
          url TEXT NOT NULL UNIQUE);
        CREATE TABLE IF NOT EXISTS scans (
          id INTEGER PRIMARY KEY, status TEXT NOT NULL,
          created_at TEXT NOT NULL, total_sites INTEGER NOT NULL, completed_sites INTEGER NOT NULL DEFAULT 0);
        CREATE TABLE IF NOT EXISTS scan_items (
          id INTEGER PRIMARY KEY, scan_id INTEGER NOT NULL, site_id INTEGER NOT NULL,
          status TEXT NOT NULL, error TEXT);
        CREATE TABLE IF NOT EXISTS snapshots (
          id INTEGER PRIMARY KEY, site_id INTEGER NOT NULL, content_hash TEXT NOT NULL,
          extracted_text TEXT NOT NULL, captured_at TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS change_events (
          id INTEGER PRIMARY KEY, site_id INTEGER NOT NULL, before_text TEXT NOT NULL,
          after_text TEXT NOT NULL, detected_at TEXT NOT NULL, verification_status TEXT NOT NULL);
        """)
        for name, category, url in SITES:
            db.execute("INSERT OR IGNORE INTO websites (name,category,url) VALUES (?,?,?)", (name,category,url))
        db.commit()

initialize()

def records(sql, args=()):
    with LOCK, connect() as db:
        return [dict(r) for r in db.execute(sql,args).fetchall()]

def classify_error(exc):
    if isinstance(exc, httpx.ConnectError):
        return "NETWORK_CONNECT_ERROR: DNS resolution or connection failed"
    if isinstance(exc, httpx.TimeoutException):
        return "NETWORK_TIMEOUT: remote endpoint did not respond in time"
    return str(exc)[:450]

def http_get(url):
    for attempt in range(2):
        try:
            with httpx.Client(timeout=12.0, follow_redirects=False, headers={"User-Agent": USER_AGENT}) as client:
                response = client.get(url)
            if response.status_code in (429, 500, 502, 503, 504) and attempt == 0:
                time.sleep(1.5)
                continue
            if len(response.content) > 1_000_000:
                raise ValueError("SIZE_LIMIT: response exceeds 1MB")
            return response
        except (httpx.TimeoutException, httpx.ConnectError) as exc:
            if attempt == 0:
                time.sleep(1.5)
                continue
            raise RuntimeError(classify_error(exc)) from exc

def crawl(url):
    for _ in range(4):
        p = urlparse(url)
        if p.scheme != "https" or not p.hostname:
            raise ValueError("INVALID_URL")
        robots_url = p.scheme + "://" + p.netloc + "/robots.txt"
        robots = http_get(robots_url)
        if robots.status_code == 404:
            pass
        elif robots.status_code != 200:
            raise ValueError("ROBOTS_HTTP_" + str(robots.status_code))
        else:
            if "html" in robots.headers.get("content-type","").lower() or robots.text.lstrip().startswith("<"):
                raise ValueError("ROBOTS_INVALID")
            parser = RobotFileParser()
            parser.parse(robots.text.splitlines())
            if not parser.can_fetch(USER_AGENT, url):
                raise ValueError("ROBOTS_DISALLOWED")
            delay = parser.crawl_delay(USER_AGENT) or 0
            if delay:
                time.sleep(min(delay, 10))
        response = http_get(url)
        if 300 <= response.status_code < 400:
            target = urljoin(url, response.headers.get("location", ""))
            a, b = urlparse(url), urlparse(target)
            if b.hostname != a.hostname or b.scheme != "https":
                raise ValueError("REDIRECT_REVIEW_REQUIRED")
            url = target
            continue
        if response.status_code != 200:
            raise ValueError("PAGE_HTTP_" + str(response.status_code))
        if "html" not in response.headers.get("content-type","").lower():
            raise ValueError("NON_HTML")
        soup = BeautifulSoup(response.content, "html.parser")
        title = soup.title.get_text(" ", strip=True).lower() if soup.title else ""
        if any(s in title for s in ("just a moment", "captcha", "access denied", "attention required")):
            raise ValueError("ACCESS_CHALLENGE")
        for element in soup(["script","style","noscript","svg","nav","footer","header"]):
            element.decompose()
        text = re.sub(r"\s+", " ", soup.get_text(" ", strip=True))[:150000]
        if len(text) < 100:
            raise ValueError("INSUFFICIENT_CONTENT")
        return text, hashlib.sha256(text.encode()).hexdigest()
    raise ValueError("REDIRECT_LIMIT")

def process(scan_id):
    sites = records("SELECT * FROM websites ORDER BY id")
    completed = 0
    successful = 0
    for site in sites:
        with LOCK, connect() as db:
            db.execute("UPDATE scan_items SET status='running' WHERE scan_id=? AND site_id=?", (scan_id, site["id"]))
            db.commit()
        error = None
        try:
            text, digest = crawl(site["url"])
            with LOCK, connect() as db:
                previous = db.execute("SELECT * FROM snapshots WHERE site_id=? ORDER BY id DESC LIMIT 1",(site["id"],)).fetchone()
                db.execute("INSERT INTO snapshots (site_id,content_hash,extracted_text,captured_at) VALUES (?,?,?,?)",
                           (site["id"],digest,text,now()))
                if previous and previous["content_hash"] != digest:
                    db.execute("INSERT INTO change_events (site_id,before_text,after_text,detected_at,verification_status) VALUES (?,?,?,?,?)",
                               (site["id"],previous["extracted_text"][:3500],text[:3500],now(),"unverified"))
                db.execute("UPDATE scan_items SET status='completed' WHERE scan_id=? AND site_id=?", (scan_id,site["id"]))
                db.commit()
            successful += 1
        except Exception as exc:
            error = classify_error(exc)
            with LOCK, connect() as db:
                db.execute("UPDATE scan_items SET status='failed',error=? WHERE scan_id=? AND site_id=?",
                           (error, scan_id, site["id"]))
                db.commit()
        completed += 1
        with LOCK, connect() as db:
            db.execute("UPDATE scans SET completed_sites=? WHERE id=?",(completed,scan_id))
            db.commit()
    status = "completed" if successful == len(sites) else ("completed_with_errors" if successful else "failed")
    with LOCK, connect() as db:
        db.execute("UPDATE scans SET status=? WHERE id=?",(status,scan_id))
        db.commit()

@app.get("/health")
def health():
    return {"status":"ok","service":"casino-intel-radar","storage":"ephemeral"}

def verify_radar_admin(x_admin_key: str):
    if not ADMIN_KEY or not hmac.compare_digest(x_admin_key, ADMIN_KEY):
        raise HTTPException(status_code=403, detail="Administrator authentication required")

@app.get("/api/websites")
def websites(x_admin_key: str = Header(default="")):
    verify_radar_admin(x_admin_key)
    return records("SELECT * FROM websites ORDER BY id")

@app.get("/api/changes")
def changes(x_admin_key: str = Header(default="")):
    verify_radar_admin(x_admin_key)
    return records("""SELECT c.id,w.name AS website,w.category,w.url AS page_url,c.before_text,
        c.after_text,c.detected_at,c.verification_status
        FROM change_events c JOIN websites w ON w.id=c.site_id ORDER BY c.id DESC LIMIT 35""")

def scan_payload(scan_id):
    scan = records("SELECT * FROM scans WHERE id=?",(scan_id,))
    if not scan:
        raise HTTPException(status_code=404,detail="Scan not found")
    result = scan[0]
    result["job_id"] = result["id"]
    result["items"] = records("""SELECT w.name AS website,w.url,i.status,i.error
                               FROM scan_items i JOIN websites w ON w.id=i.site_id WHERE i.scan_id=?
                               ORDER BY w.id""",(scan_id,))
    return result

@app.get("/api/scans/latest")
def latest_scan(x_admin_key: str = Header(default="")):
    verify_radar_admin(x_admin_key)
    rows = records("SELECT id FROM scans ORDER BY id DESC LIMIT 1")
    return scan_payload(rows[0]["id"]) if rows else None

@app.get("/api/scans/{scan_id}")
def get_scan(scan_id: int, x_admin_key: str = Header(default="")):
    verify_radar_admin(x_admin_key)
    return scan_payload(scan_id)

@app.post("/api/scans")
def start_scan(x_admin_key: str = Header(default="")):
    verify_radar_admin(x_admin_key)
    with LOCK, connect() as db:
        active = db.execute("SELECT id FROM scans WHERE status IN ('running','queued') LIMIT 1").fetchone()
        if active:
            return scan_payload(active["id"])
        site_count = db.execute("SELECT COUNT(*) FROM websites").fetchone()[0]
        cursor = db.execute("INSERT INTO scans (status,created_at,total_sites,completed_sites) VALUES (?,?,?,0)",
                            ("running", now(),site_count))
        scan_id = cursor.lastrowid
        db.execute("INSERT INTO scan_items (scan_id,site_id,status) SELECT ?,id,'queued' FROM websites",(scan_id,))
        db.commit()
    threading.Thread(target=process,args=(scan_id,),daemon=True).start()
    return scan_payload(scan_id)

# Operator research can use durable PostgreSQL when DATABASE_URL is configured.
# Existing Radar snapshots remain on SQLite until the separate scan migration.
if os.environ.get("DATABASE_URL", "").startswith(("postgresql://", "postgres://")):
    if os.environ.get("DATABASE_PROVIDER") == "supabase_existing":
        from supabase_existing_intelligence import router as intelligence_router, check_schema
        check_schema()
        app.include_router(intelligence_router)
    else:
        from postgres_intelligence import router as intelligence_router, initialize_postgres_registry
        initialize_postgres_registry()
        app.include_router(intelligence_router)
else:
    from intelligence import router as intelligence_router
    from recovery import router as recovery_router
    app.include_router(intelligence_router)
    app.include_router(recovery_router)
