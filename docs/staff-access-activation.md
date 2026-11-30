# Staff authentication and editorial access — Phase 7

## What is implemented

- New `/staff` route on the static Next.js site using Supabase Auth's password grant, **without public registration**. Access tokens are held in React memory only, not localStorage, sessionStorage, URL parameters, analytics or cookies.
- Login verifies the Auth user through `/auth/v1/user`, then queries `public.user_roles` with that user's JWT. Role claims from form input or user metadata are ignored.
- Only `admin`, `editor`, `approver` roles can enter the dashboard. Supabase RLS independently limits private queries to authorized roles.
- Admin/editor staff can create research evidence via an atomic, `SECURITY INVOKER` database RPC `public.submit_research_evidence`. It creates a **private**, **unverified** fact with a source, citation link and pending editorial review.
- Admin/approver staff may record a decision via `public.decide_research_evidence`. Database triggers prohibit self-approval, altering review linkage or editing completed decisions.
- Both RPCs explicitly revoke execute permission from anonymous roles. They are executed only as authenticated users and require verified server-side `user_roles`. No service-role secret or PostgreSQL credential is shipped to the browser.
- This workflow persists in Supabase PostgreSQL immediately, without using the legacy Render SQLite API for research writes. Render's crawler/scan state remains separate and temporary.

## Required owner activation — no user account exists yet

At implementation time, `auth.users` and `public.user_roles` both contain **zero rows**. No account has been created or privileged without owner approval.

1. In your Supabase project, open **Authentication → Users** and invite/create your own confirmed user with a secure email and password. Don't share credentials or raw tokens in chat.
2. In **Authentication → URL Configuration**, point the site URL/approved redirect to your intended site, such as `https://casino-intelligence-preview.onrender.com/staff`, if invitations or email confirmations use links.
3. After confirming the user's identity and email, assign their role from Supabase SQL editor **using the specific authenticated UUID**, not a guessed address. Example for an existing verified user:

   ```sql
   INSERT INTO public.user_roles(user_id,role)
   SELECT id, 'admin'::app_role
   FROM auth.users
   WHERE id = '<verified-user-uuid>'::uuid
     AND email_confirmed_at IS NOT NULL
   ON CONFLICT DO NOTHING;
   ```

   The role assignment must be completed by an authorized database administrator. This setup must never be exposed as a public role-claiming endpoint.
4. Sign in at `/staff`. The portal will fetch staff-only research-quality and review records and enable the actions permitted by the database role.

## Security model

- `public.user_roles` already has `self_read` and admin-only management policies. Unassigned Auth users cannot view the staff dashboard.
- `app.has_role` checks the current authenticated user identity from JWT context. RLS restricts the underlying tables even when someone bypasses the frontend.
- Source evidence is initially `is_public=false` and `verification_status='unverified'`. Approval is an **editorial action**, not verification of a casino's licence, safety, payment performance or legal status.
- Never add a service-role key, database password, or secret in `NEXT_PUBLIC_*` environment variables.
- Do not create a fake staff user or auto-grant roles for testing.
- React in-memory access tokens expire and page reloads require a fresh sign-in. This intentionally avoids persistent token storage in the initial static-site preview.

## Remaining migration work

- The legacy `/admin` page still uses a **shared secret key** for Render's temporary SQLite crawler and research endpoints. **It has not yet been disabled**, to avoid locking the owner out before their Supabase Auth identity is created.
- Once the owner's real user is enrolled, test end-to-end evidence submission and approval with two distinct accounts; then remove the shared-key research mutation endpoints, preserving the crawler with role-bound authorization and server-side job scheduling.
- The existing `backend/supabase_existing_intelligence.py` adapter still requires private PostgreSQL credentials if selected for Render. However, the new `/staff` research workflow uses Supabase Auth + RLS directly and does not require backend DB credentials.
- Test role switching, failed logins, authorization policy failures and end-to-end UI interactions in a real browser before considering the auth migration complete.

## Reproducibility

The live database migrations `clarity_role_bound_atomic_editorial_rpcs` and `clarity_enforce_four_eyes_editorial_review` are recorded in Supabase migration history. Review the deployed function definitions using Supabase SQL and use schema migrations (not manual browser scripts) for future upgrades.

Supabase documentation:
- https://supabase.com/docs/guides/auth/passwords
- https://supabase.com/docs/guides/database/postgres/row-level-security
- https://supabase.com/docs/guides/auth/sessions
