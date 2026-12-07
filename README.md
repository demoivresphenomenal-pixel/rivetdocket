# RivetDocket

RivetDocket is a contractor-compliance operations platform being rebuilt as a standalone Next.js application for deployment on Vercel.

## Product scope
- Contractor compliance register and document vault
- Expiry and statutory-deadline tracking
- Source-backed obligations with authority and verification metadata
- Tender requirement tracking and PDF evidence-index generation
- Organisation-level access controls and audit history
- Scheduled expiry/deadline reminders and delivery records

## Stack
- Next.js 16 / React 19 / TypeScript
- Supabase PostgreSQL, Auth and private Storage
- Vercel hosting and Cron
- Resend email delivery
- GitHub Actions, TypeScript checks, ESLint, npm audit and Playwright smoke tests

## Local development
1. Use Node.js 22 or later.
2. Install dependencies with `npm install`.
3. Copy `.env.example` to `.env.local`.
4. Create a Supabase project or start a local instance with the Supabase CLI.
5. Configure the Supabase URL and anon key in `.env.local`.
6. Apply migrations in `supabase/migrations` in ascending order.
7. Run `npm run dev`.

## Supabase Auth configuration
Set the project Site URL to the deployed app URL. Add `/auth/callback` as an allowed redirect path. Enable email confirmation and configure a verified sender for authentication emails.

## Required environment variables
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_SITE_URL`
- `SUPABASE_SERVICE_ROLE_KEY` (server-only; cron only)
- `RESEND_API_KEY` (server-only)
- `REMINDER_FROM_EMAIL` (verified Resend sender)
- `CRON_SECRET` (server-only)

Never expose service-role or provider secrets in browser code, GitHub commits, logs or client-visible environment variables.

## Scheduled reminders
Vercel Cron calls `/api/cron/reminders` daily at 05:00 UTC (08:00 East Africa Time). The endpoint requires `Authorization: Bearer <CRON_SECRET>`. Configure the same secret in Vercel environment variables. Delivery attempts are recorded in `reminder_deliveries`.

## Tender PDF
The current PDF is a compliance evidence index: it lists selected obligations, dates, statuses, source-verification metadata and linked evidence filenames. It does not embed original evidence files or certify compliance. Do not treat it as a final submission bundle until file merging, integrity verification and tender-specific validation are implemented.

## Release gates
The current codebase is an implementation baseline, not a production compliance service. Do not enable paid registration until:
- Supabase migrations are applied and RLS is verified using at least two isolated test organisations.
- Email confirmation, login, logout and password recovery are tested against live Supabase.
- Document upload, download authorisation, tenant isolation and file integrity are tested.
- Tender PDF generation and original evidence-file integrity are verified.
- Cron reminders are delivered and delivery history is checked.
- Kenyan regulatory obligations are reviewed against current authoritative sources.
- End-to-end tests pass and a controlled pilot is completed.

Regulatory obligations must distinguish statutory deadlines, certificate expiry dates and tender-specific requirements. Each published obligation must retain its issuing authority, source URL, source publication/effective date where available, and last verification date. RivetDocket does not provide legal advice.
