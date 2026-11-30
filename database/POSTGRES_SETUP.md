# Durable PostgreSQL migration — Clarity Intelligence

**Status:** PostgreSQL adapter implemented and tested in GitHub Actions, but **no permanent database connected**. Live Render still uses temporary SQLite.

## Why this is necessary

Render Free web service storage is ephemeral. Research edits, approved evidence, monitor snapshots and audit records can disappear on service restart or redeploy. A managed PostgreSQL database with a sustainable free tier (if eligible) or a user-approved paid plan is required before relying on production data.

## Setup procedure (do not run blindly on an occupied database)

1. Create or connect an eligible PostgreSQL database through a trusted provider. Verify free-tier terms and project limits at signup. Prefer the connected Supabase integration for database management; no paid plans without explicit approval.
2. Securely obtain a **server-side PostgreSQL connection URI**. Do not send or save it in ChatGPT messages, GitHub code, frontend environment variables, or logs. Use TLS as supported by the provider.
3. Apply `database/postgres_schema.sql` to the intended database first, in a **dedicated clean schema**. It creates normalized records, audit logs, source snapshots, complaints tables and enables row-level security without public access policies.
4. **Before changing Render configuration:** visit Clarity admin, download an export of any current research records, and keep the JSON privately off-server. If those data are important and have not been exported, do not redeploy the existing service.
5. Validate the export offline: `cd backend && python migrate_sqlite_export.py /secure/path/backup.json --dry-run`.
6. Run the migration to the target PostgreSQL database **from a trusted environment** with `DATABASE_URL` set via your secret manager: `python migrate_sqlite_export.py /secure/path/backup.json --apply`. It imports operator identities, multi-vertical memberships, editorial evidence and audit events in one transaction. Importing the exact same backup again is rejected as a duplicate.
7. After verifying the imported data, set `DATABASE_URL` in the Render **API** service's secret environment variables. The API switches only the operator and editorial routes to PostgreSQL; the existing Radar scan queue/snapshots remain SQLite and **not durable** until the next migration.
8. Redeploy the API service. Verify `GET /health`, `GET /api/operators`, then authenticate at `GET /api/admin/research-health` and confirm the response says `"storage":"postgresql"`.
9. Verify operator directory, profiles, admin review queue and a test evidence submission. Keep a controlled offsite backup schedule.

## Security cautions

- The platform currently uses **one shared administrator key** for research writes. It is not a substitute for real authentication, analyst identities or RBAC.
- Table-level RLS is enabled, but the direct server database role may have owner privileges and can bypass RLS. Never expose the database URI or server credentials to browser code.
- This deployment's temporary admin JSON restore is intentionally disabled for PostgreSQL. Migrations and backups must be controlled server-side.
- Do not publish allegations or privately submitted evidence until privacy review and moderation exist.
- Ratings, licensing assertions and complaint status are not independently verified solely because a record was imported or editorially approved.
- The migration utility does not yet import Radar website snapshots and scan jobs, which remain ephemeral.
- A second backup exported after changes may duplicate evidence if imported as a distinct file. Do not perform overlapping migrations without a reconciliation plan.

## Current CI coverage

The GitHub Actions workflow runs a local PostgreSQL 16 service (not a hosted paid database) to test schema application, operator registration, evidence submission/approval, research metrics, audit, export, and repeat-safe SQLite backup import.
