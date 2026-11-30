# Casino Intelligence Radar

Research-first online casino intelligence and monitoring preview.

## Deployment

- frontend: Next.js static export, hosted as a Render Static Site.
- backend: FastAPI, hosted as a Render Free Web Service.
- web service build: cd backend && pip install -r requirements.txt
- web service start: cd backend && uvicorn server:app --host 0.0.0.0 --port $PORT
- static site build: cd frontend && npm install && npm run build
- static site publish path: frontend/out
- static site env: NEXT_PUBLIC_RADAR_API_URL=<actual backend URL>
- backend secret env: RADAR_ADMIN_KEY=<set securely in Render dashboard>

## Limitations

**This is a preview, not a production-ready casino-rating service.** Scan history is stored in SQLite on Render's ephemeral free filesystem. It can disappear after a restart, deployment, or host recycle. Render free services sleep when idle. No real-time push subscription or recurring background worker is running. A manual scan only occurs after the admin provides the configured key. API data is public read-only, scan triggers require the key. The app does not assign fabricated ratings or assert verified licensing/bonus details. Real external crawling can fail for robots restrictions, network errors, access challenges, or regional policies. Sites must not be bypassed or scraped contrary to their access controls.

Future work: durable database on a sustainable free tier, robust queue, admin login, structured change evidence, country controls, and operator review pages.
