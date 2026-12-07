# RivetDocket

RivetDocket is a contractor-compliance operations platform being rebuilt as a standalone Next.js application for deployment on Vercel.

## Product scope
- Contractor compliance register and document vault
- Expiry and statutory-deadline tracking
- Source-backed obligations with authority and verification metadata
- Tender requirement tracking and tender-pack generation
- Audit trail, reminders and controlled user access

## Stack
- Next.js 16 / React 19 / TypeScript
- Supabase PostgreSQL, Auth and private Storage
- Vercel hosting and Cron
- Resend email delivery

## Local development
1. Install Node.js 22 or later.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local` and configure Supabase credentials.
4. Run `npm run dev`.

## Release principle
The current repository scaffold is not a production compliance service. Do not enable paid registration until authentication, tenant isolation, document authorization, reminder delivery, Kenyan regulatory source verification, PDF integrity and end-to-end tests pass.

## Data integrity
Regulatory obligations must distinguish statutory deadlines, certificate expiry dates and tender-specific requirements. Each published obligation must retain its issuing authority, source URL, source publication/effective date where available, and last verification date. The product must not represent AI output as legal advice.
